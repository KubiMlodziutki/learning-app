## Odczytywanie awarii
Przy dziesiątkach komunikatów rozpocznij od pierwszego błędu przyczynowego w danej gałęzi grafu. Zapisz polecenie, środowisko, identyfikator węzła, plik, rodzaj błędu i komunikat silnika. **Log** to chronologiczny zapis zdarzeń. W Core pełniejszy zapis znajdziesz zwykle w `logs/dbt.log`. Wątki mogą przeplatać linie z różnych modeli.

| Etap | Przykład | Pierwsza kontrola |
| --- | --- | --- |
| Połączenie | Authentication failed | `dbt debug` i aktywny profil |
| Parsowanie | Niepoprawny YAML | Wcięcia, listy, brakujące klucze |
| Kompilacja | Nieznane makro lub węzeł | `ref`, `source`, pakiety, Jinja |
| Baza | Invalid identifier | Wygenerowany SQL, schemat i kolumny |
| Test | Got 6 results | Wiersze naruszające regułę, próg i ziarno |
| Pominięcie | SKIP | Błąd rodzica lub blokującego testu |

`dbt debug` sprawdza m.in. konfigurację i łączność. Poprawne połączenie nie dowodzi prawa do utworzenia tabeli we wszystkich schematach. `dbt --debug build -s fct_orders` zwiększa szczegółowość logowania rzeczywistego przebiegu. Odróżniaj podpolecenie `debug` od flagi `--debug`.

### Przykład z wdrożenia
```text
Database Error in model int_sales (models/int_sales.sql)
  invalid identifier P.CURRENCY
SKIP relation analytics.fct_sales
SKIP test unique_fct_sales_order_id
```
Wyodrębnij `int_sales`, sprawdź obiekt pod aliasem `p` i odczytaj jego faktyczne kolumny w tym środowisku. Jeśli w dev występuje `currency`, a w produkcji `currency_code`, wyrównaj wejścia lub mapowanie w stagingu. Dwa pominięcia to konsekwencje. Nie zmieniaj testu unikalności bez dowodu jego awarii.

## YAML, Jinja i skompilowany SQL
**Parsowanie** odczytuje definicje i zależności. **Kompilacja** rozwija szablony. **Wykonanie** przekazuje polecenia do hurtowni. Wiele problemów da się namierzyć przed pełną budową.
```bash
dbt deps
dbt parse --no-partial-parse
dbt ls -s +int_sales
dbt compile -s int_sales --target dev
dbt show -s int_sales --limit 10 --target dev
```
`--no-partial-parse` wymusza ponowne parsowanie całości zamiast korzystania z poprzednio rozpoznanych części. Pomaga odróżnić problem pamięci podręcznej od powtarzalnej usterki kodu. `target/compiled/<projekt>/models/...` zawiera rozwinięte zapytanie. Po wykonaniu sprawdź również `target/run/...`, gdzie dla typowych materializacji znajdziesz polecenia opakowujące zapytanie, np. tworzenie tabeli. Dokładne polecenia adaptera mogą wymagać odczytania logów. Numery linii z błędu bazy odnoszą się do wysłanego SQL.

Sprawdź, czy `ref` wskazuje nazwę zasobu zamiast aliasu, czy `source` ma dwa prawidłowe argumenty, a makro z pakietu jest zainstalowane. Jeśli `ref` jest ukryte w warunku `{% if execute %}`, parser może nie zobaczyć zależności. Przenieś odwołanie poza warunek albo jawnie dodaj `-- depends_on: {{ ref('orders') }}`. Komentarz SQL nadal przechodzi przez Jinja. Komentarz `{# ... #}` ukryje treść przed szablonem.

### Naprawa deklaracji
```yaml
models:
  - name: fct_sales
    columns:
      - name: sale_id
        data_tests: [unique, not_null]
```
`models` i `columns` zawierają listy. Zapis `columns: {name: sale_id}` może być poprawnym składniowo YAML, ale ma niewłaściwy typ dla dbt. Dwa wpisy o tym samym kluczu w mapie mogą prowadzić do odrzucenia lub zastąpienia wartości. Scal konfigurację i sprawdź wynik. Gdy wartość zaczyna się od Jinja, ujmij całą ekspresję w cudzysłów, np. `schema: "{{ env_var('RAW_SCHEMA') }}"`.

> Przy poprawnej kompilacji, ale błędnym wyniku rozbij zapytanie na CTE. Zmieniaj końcowy SELECT kolejno na każdy etap. Porównuj liczbę rekordów, liczbę różnych kluczy i sumę kwot. Pierwsza zmiana wskaże filtrowanie lub połączenie odpowiedzialne za błąd.

## Flagi i środowiska
**Flaga** zmienia zachowanie całego wywołania. Dla typowych ustawień, które wolno określać na wszystkich poziomach, jawny argument CLI wygrywa ze zmienną środowiskową, a ta z `flags` w `dbt_project.yml`. Nie każda flaga jest obsługiwana we wszystkich miejscach. Nie myl flagi z konfiguracją konkretnego modelu.
```bash
dbt build --target dev --threads 4 --fail-fast
dbt --warn-error test -s fct_sales
dbt --debug --log-format json run -s int_sales
dbt run -s int_sales --vars '{"days": 7}'
```
- `--threads` określa górny limit współbieżności. Nie przyspieszy zależnego łańcucha.
- `--fail-fast` próbuje zakończyć przebieg po błędzie. Nie cofa automatycznie wcześniej utworzonych tabel.
- `--warn-error` podnosi ostrzeżenia do błędów. Węższy zakres daje `--warn-error-options`. Nie ustawiaj obu równocześnie.
- `--vars` przekazuje wartości do `var('days', 1)`, gdzie 1 to wartość zapasowa. `env_var` pobiera tekst ze środowiska. W razie potrzeby konwertuj liczbę przez filtr `| int`.

Jeśli działa lokalnie i zawodzi we wdrożeniu, porównaj rewizję Git, wersje dbt i adaptera, plik blokady pakietów, profil, schemat, aktywną rolę i parametry. Brak uprawnień i brak obiektu bywają przedstawiane podobnie. Wykonaj odczyt tej samej relacji z rolą wdrożeniową. Nie umieszczaj sekretów w projekcie. Użyj zarządzanych zmiennych i właściwego miejsca na dane uwierzytelniające.

## Poprawka przed scaleniem
**Git** zapisuje historię kodu. **Branch** to gałąź zmian, **commit** jest zapisem wybranego zestawu zmian, a **pull request** to propozycja ich scalenia poddawana przeglądowi. **CI** (continuous integration) oznacza automatyczne sprawdzanie proponowanych zmian w odseparowanym środowisku.

1. Ustal najmniejszy przypadek reprodukujący błąd. Zbuduj test, który pada przed poprawką. Przykład to dwie płatności i jedno zamówienie liczone dwukrotnie.
2. Na własnej gałęzi wykonaj `git status` oraz `git fetch origin`. Fetch pobiera historię i aktualizuje odwołania zdalne, ale nie scala jej z bieżącą gałęzią. `git merge origin/main` integruje zmiany. `git pull origin main` łączy pobranie z integracją zależną od ustawień. `git rebase origin/main` odtwarza lokalne zmiany na nowej podstawie, zmieniając identyfikatory commitów.
3. Zainstaluj tę samą wersję zależności. Wykonaj `dbt build --select +int_sales+ --target dev` po sprawdzeniu wielkości selekcji. Porównaj wynik przed i po na tych samych wejściach. Zbadaj też przypadek bez płatności.
4. Obejrzyj `git diff`, dodaj właściwe pliki przez `git add`, zatwierdź i wypchnij własną gałąź. W opisie przeglądu podaj przyczynę, zakres i wynik kontroli. Nie dodawaj poświadczeń, katalogu `target` ani kopii zainstalowanych zależności.
5. Po przejściu CI zaplanuj ponowne przeliczenie już błędnych wierszy. Sama poprawka filtra przyrostowego może nie dotknąć historii.

> Przypadek kontrolny. Po zmianie wszystkie testy są zielone, ale uruchomiono je z `--empty`. Wykonaj jeszcze test na danych z przykładem wadliwego łączenia. Pusty zbiór nie weryfikuje sumy zamówień.
