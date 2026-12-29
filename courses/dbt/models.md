## Od źródła do raportu
**dbt** (data build tool) odpowiada za przekształcenia w hurtowni. W schemacie **ELT** najpierw pobierasz dane (extract), potem je ładujesz (load), na końcu przekształcasz (transform). Załóż, że inny proces wpisał płatności do `raw.stripe.charges`. Samo opisanie ich w dbt niczego tam nie wstawi.

W pliku `models/stripe.yml` deklarujesz **source**, czyli źródło zarządzane poza projektem. **YAML** to zapis ustawień z wcięciami. Myślnik zaczyna element listy, a dwukropek oddziela nazwę pola od wartości. Używaj spacji.
```yaml
version: 2
sources:
  - name: billing
    database: raw
    schema: stripe
    tables:
      - name: payments
        identifier: charges
```
`billing` i `payments` są nazwami logicznymi. `identifier` pozwala wskazać faktyczną nazwę tabeli. Dla czterech tabel w tym samym schemacie zwykle wystarczy jeden wpis źródła z czterema elementami `tables`. Policz odrębne obiekty, także gdy tabela występuje dwa razy pod różnymi aliasami.

### Pierwsza warstwa
**Model SQL** jest plikiem z zapytaniem, z którego dbt utworzy obiekt w bazie. **Staging** oznacza początkowe porządkowanie danych. W `models/staging/stg_payments.sql` ujednolić trzeba typ, nazwę i jednostkę kwoty.
```sql
select id as payment_id, order_id,
       cast(amount as decimal(18,2)) / 100 as amount_pln,
       created_at, updated_at
from {{ source('billing', 'payments') }}
```
Podwójne klamry to **Jinja**, język szablonów, który generuje tekst SQL. `source()` tworzy zależność od deklaracji źródła, a `ref('stg_payments')` od modelu, migawki lub pliku seed. Obie funkcje zwracają odniesienie do relacji, czyli obiektu takiego jak tabela lub widok. Wpisanie `raw.stripe.charges` bezpośrednio w SQL odbiera dbt informację o powiązaniu.

**DAG** to skierowany graf bez cykli. Strzałka A → B mówi, że B czyta A. A jest rodzicem B (upstream), B jest jego potomkiem (downstream). Jeśli A zacznie czytać B, kolejność wykonania stanie się niemożliwa. Wydziel część wspólną do wcześniejszego modelu.

> Sprawdź się. W drugim środowisku tabela nazywa się `charges_archive`. Jeśli zmienisz tylko `identifier` w deklaracji używanej w tym środowisku, co zmienisz w modelach? Nic, ich wywołania wciąż wskazują `billing` i `payments`.

## Ziarno, warstwy i makra
**Ziarno** (grain) określa, co oznacza jeden wiersz. Zanim połączysz tabele, dokończ zdanie „jeden wiersz reprezentuje…”. W płatnościach to operacja, w zamówieniach to zamówienie. Zamówienie o wartości 90 zł i dwóch płatnościach po połączeniu da dwa wiersze z kwotą 90 zł. Suma wzrośnie do 180 zł, choć SQL jest poprawny.

**CTE** (common table expression) to nazwany fragment zapytania umieszczony po `with`. Najpierw sprowadź płatności do poziomu zamówienia.
```sql
with paid as (
  select order_id, sum(amount_pln) as paid_pln
  from {{ ref('stg_payments') }}
  group by order_id
)
select o.order_id, o.total_pln, coalesce(p.paid_pln, 0) as paid_pln
from {{ ref('stg_orders') }} o
left join paid p on o.order_id = p.order_id
```
`left join` zachowa też nieopłacone zamówienia, a `coalesce` podstawi zero przy braku płatności. Samo `sum(distinct total_pln)` usunęłoby także poprawne zamówienia o identycznej wartości. Sprawdź liczbę wierszy i unikalność `order_id` po obu stronach.

**Intermediate** to modele pośrednie, np. agregacja płatności. **Mart** to warstwa gotowa dla odbiorcy. Model faktów `fct_orders` opisuje zdarzenia, wymiar `dim_customers` atrybuty klientów. Staraj się, aby staging odpowiadał jednej tabeli. Wspólne reguły biznesowe umieszczaj przed rozgałęzieniem grafu.

### Jak stosować DRY
**DRY** (Don't Repeat Yourself) oznacza jedno miejsce utrzymania danej reguły. Dwa raporty używające tego samego zestawu wierszy powinny czytać wspólny model. Jeśli powtarza się tylko sposób przeliczenia dowolnej kolumny, użyj **makra**, czyli funkcji generującej fragment kodu. W `macros/money.sql` umieść
```sql
{% macro money(field, scale=2) %}
  round({{ field }} / 100.0, {{ scale }})
{% endmacro %}
```
Wywołanie `{{ money('amount', 3) }}` rozwinie się do `round(amount / 100.0, 3)`. Apostrofy przekazują nazwę kolumny jako tekst do Jinja. Bez nich Jinja szuka zmiennej. `{% ... %}` steruje przebiegiem, `{{ ... }}` wypisuje wynik, `{# ... #}` oznacza komentarz szablonu. Makro nie tworzy własnej tabeli.

## Widok, tabela czy CTE
**Materializacja** to sposób utrwalenia wyniku modelu. Najpierw oszacuj, jak często zmieniają się wejścia, ile kosztuje obliczenie i ilu odbiorców zapyta o wynik.

| Wybór | Co powstaje | Kiedy wybrać |
| --- | --- | --- |
| `view` | Widok z zapisanym zapytaniem | Lekki staging, odczyt bieżących danych |
| `table` | Tabela przebudowywana przy uruchomieniu | Kosztowne obliczenia czytane wielokrotnie |
| `ephemeral` | CTE w kodzie konsumenta | Krótki, prywatny etap bez oddzielnej relacji |
| `incremental` | Tabela aktualizowana partiami | Duża historia, niewielka zmiana na przebieg |
| `materialized_view` | Widok materializowany zarządzany przez silnik | Gdy adapter i platforma wspierają oczekiwane odświeżanie |

**Adapter** to komponent łączący dbt z konkretnym silnikiem, np. Snowflake. Od niego zależą dostępne strategie, składnia DDL (poleceń tworzących obiekty) i część ograniczeń. Domyślną materializacją zwykłego modelu SQL bez nadpisań jest widok.

Trzy widoki jeden nad drugim tworzy się szybko, ale odczyt końcowego raportu może uruchomić całą pracę. Tabelę trzeba odświeżyć po zmianie źródła. Odświeżenie rodzica nie przebudowuje automatycznie jego zapisanych dzieci. Model `ephemeral` w pięciu konsumentach może wykonać te same obliczenia pięć razy. Nie możesz przyznać roli dostępu do takiego CTE jako oddzielnego obiektu, odpytać go z narzędzia raportowego ani nałożyć na niego kontraktu modelu.

> Zadanie. Nocna agregacja trwa 8 minut. Zarząd sprawdza ją 100 razy dziennie i akceptuje wynik z północy. Zapisz tabelę raz po zakończeniu dostaw. Jeśli ta sama agregacja musi uwzględniać każdą właśnie zaksięgowaną płatność, wróć do wymaganego opóźnienia i rozważ widok lub częstsze przebiegi przyrostowe.

## Konfiguracja i uprawnienia
`dbt_project.yml` opisuje projekt i domyślne konfiguracje grup zasobów. `profiles.yml` w dbt Core zawiera sposób łączenia się z platformą i **target**, czyli wybrany zestaw ustawień środowiska. Oddziel własny schemat roboczy od produkcji.
```yaml
name: shop
version: '1.0'
config-version: 2
profile: shop
models:
  shop:
    staging:
      +materialized: view
    marts:
      +materialized: table
      +schema: reporting
      +grants:
        select: ['analyst']
```
`shop` pod `models` odpowiada nazwie projektu. `marts` jest ścieżką w katalogu modeli. Plus sygnalizuje konfigurację. Bardziej szczegółowe ustawienie zwykle wygrywa. Dla materializacji kolejność od najniższego priorytetu to ogólne ustawienie projektu, podfolder, `config` w YAML modelu, a na końcu `{{ config(materialized='incremental') }}` w samym pliku SQL. Nie wszystkie ustawienia są zastępowane. Tagi potrafią się sumować.

W domyślnym makrze `generate_schema_name` schemat docelowy `dev_kuba` i własny `reporting` dadzą `dev_kuba_reporting`. Dzięki temu dwie osoby nie nadpisują sobie obiektów. `alias` zmienia fizyczną nazwę relacji. Odwołanie `ref()` nadal używa logicznej nazwy modelu.

**Grants** to przywileje w bazie. Po zbudowaniu relacji dbt dąży do zadanej listy ról. Bardziej szczegółowa lista `select` zastępuje wcześniejszą dla tego uprawnienia. Klucz `+select` wewnątrz słownika grantów pozwala odziedziczoną listę rozszerzyć. Rola wykonująca wdrożenie musi móc nadawać uprawnienia. W zależności od hurtowni potrzebny jest jeszcze dostęp do bazy i schematu.

> Rozróżnij dwie kontrole. `access` określa, kto w projekcie może użyć `ref`. `grants` steruje tym, kto może wykonać np. `SELECT` w hurtowni. Publiczny model wciąż może być niedostępny dla analityka.

## Polecenia i selektory
**CLI** oznacza interfejs wiersza poleceń. W pytaniu najpierw ustal, czy trzeba coś zapisać, tylko obejrzeć, czy także przetestować.

| Polecenie | Skutek |
| --- | --- |
| `dbt parse` | Wczytuje projekt i konstruuje graf bez budowy modeli |
| `dbt compile` | Generuje SQL z szablonów, może odpytać metadane |
| `dbt show -s stg_orders --limit 8` | Wykonuje zapytanie definicji, pokazuje próbkę bez utrwalania modelu |
| `dbt run` | Buduje wybrane modele |
| `dbt seed` | Ładuje wersjonowane pliki CSV, np. słownik krajów |
| `dbt snapshot` | Rejestruje zmiany obserwowanych rekordów |
| `dbt test` | Uruchamia wybrane testy |
| `dbt build` | Łączy budowę i testowanie zasobów według grafu |
| `dbt docs generate` | Generuje dokumentację i domyślnie pobiera katalog bazy |
| `dbt docs serve` | Udostępnia lokalnie wygenerowaną dokumentację |
| `dbt ls` | Wyświetla wybrane zasoby bez ich budowy |

**Selektor** to wyrażenie wyznaczające zasoby. `-s` jest skrótem `--select`. Dla A → B → C → D i X → C przeczytaj operatory od punktu startowego.
```bash
dbt ls --resource-type model -s 1+C
dbt run -s +C
dbt build -s B+
dbt run -s "tag:nightly,path:models/marts" --exclude D
dbt ls -s "B X"
```
Pierwsze wylicza B, X i C. Drugie buduje A, B, X i C. Trzecie obejmuje B, C i D oraz właściwe testy, lecz nie buduje X. Upewnij się, że X istnieje. Przecinek bez spacji oznacza część wspólną, spacja sumę zbiorów, `--exclude` odejmuje zasoby. `@B` obejmuje B, potomków i przodków potrzebnych do zbudowania potomków, więc dotrze też do X. `B+1` kończy się na bezpośrednich dzieciach.

Aby wybrać złożoną regułę po nazwie, zdefiniuj ją w `selectors.yml` i użyj `--selector nazwa`. Przed drogim przebiegiem wypisz listę przez `dbt ls`. Ta sama selekcja w `run` i `build` może prowadzić do różnych zadań, bo polecenia obsługują różne typy zasobów.

## Przyrosty i spóźnione dane
Model **przyrostowy** (incremental) po pierwszej budowie przetwarza zmianę. Dwa osobne pytania decydują o poprawności. Które wiersze wejdą do zapytania? Co stanie się z nimi w tabeli docelowej?
```sql
{{ config(materialized='incremental',
          incremental_strategy='merge',
          unique_key='payment_id') }}

select payment_id, amount_pln, updated_at
from {{ ref('stg_payments') }}
{% if is_incremental() %}
where updated_at >= (
  select coalesce(max(updated_at), cast('1900-01-01' as timestamp))
  from {{ this }}
)
{% endif %}
```
`this` wskazuje bieżącą relację docelową. `is_incremental()` jest prawdziwe, kiedy model jest przyrostowy, cel istnieje jako tabela i nie trwa efektywna pełna przebudowa. Na pierwszym uruchomieniu filtr znika. Istniejąca pusta tabela nadal spełnia warunek, więc `coalesce` chroni przed porównaniem z NULL. Pełny SQL musi działać w obu ścieżkach. `--full-refresh` wymusza przebudowę przy standardowych ustawieniach, a konfiguracja `full_refresh` może nadpisać flagę.

**Watermark**, czyli granica ostatnio przetworzonych danych, wynosi 12.00. Nowa płatność z czasem 12.00 przejdzie przez `>=`, ale nie przez `>`. Korekta z 11.57 nie przejdzie przez żaden. Jeśli źródło się spóźnia, cofnij granicę np. o dobę, usuń duplikaty wejścia i połącz wyniki po kluczu. Przy kilku wersjach tego samego klucza zastosuj `row_number() over (partition by payment_id order by updated_at desc, ingest_id desc)` i pozostaw pierwszą. Druga kolumna kolejności rozstrzyga remisy.

**Idempotentność** oznacza, że ponowne przetworzenie tej samej porcji nie zmienia wyniku. `unique_key` opisuje dopasowanie, sam nie sprawdza unikalności. Zbadaj klucz przez `unique` i `not_null`. Dla klucza złożonego użyj listy, np. `['shop_id','order_id']`. NULL w części klucza może uniemożliwić dopasowanie.

## Strategie i mikropartie
| Strategia | Zasada | Ryzyko |
| --- | --- | --- |
| `append` | Dopisz cały wynik | Powtórzenie porcji doda kopie |
| `merge` | Dopasuj klucz, popraw istniejące i dodaj nowe | Koszt szukania dopasowań, niejednoznaczne źródło |
| `delete+insert` | Usuń z celu klucze z porcji i wstaw ją | Konieczna pełna zawartość dla zastępowanych kluczy |
| `insert_overwrite` | Na wspieranej platformie zastąp wybrane partycje | Niekompletna partycja może stracić dane |
| `microbatch` | Rozdziel duże szeregi czasowe na odrębne przedziały | Zły czas zdarzenia obetnie historię |

**Partycja** jest wydzieloną częścią tabeli, np. jednym dniem. Wymiana dnia z 500 poprawnymi rekordami na plik zawierający tylko 2 korekty może pozostawić właśnie 2 wiersze. Zwykłe scalanie nie usuwa automatycznie z celu kluczy, które zniknęły z wejścia. **Backfill** oznacza ponowne przeliczenie danych historycznych. Przy zmianie logiki marży zaplanuj backfill albo pełną przebudowę.

`on_schema_change` opisuje reakcję na różnicę kolumn. `ignore` pomija nowe kolumny, `fail` zatrzymuje przebieg, `append_new_columns` dodaje nowe, `sync_all_columns` może też usuwać i zmieniać typy. Samo dodanie kolumny nie wylicza jej wartości za ubiegły rok. `incremental_predicates` może ograniczyć skan istniejącego celu. Gdy ukryje potrzebny stary klucz, scalanie potraktuje korektę jak nowy wiersz.

### Microbatch w praktyce
```sql
{{ config(materialized='incremental',
          incremental_strategy='microbatch',
          event_time='created_at',
          begin='2025-01-01',
          batch_size='day', lookback=2) }}
select * from {{ ref('stg_events') }}
```
`event_time` jest kolumną czasu zdarzenia. `begin` to punkt startowy, `batch_size` określa rozmiar partii, a `lookback` liczbę dodatkowych partii do ponownego przeliczenia. Określ `event_time` także u odpowiednich rodziców, aby dbt mógł automatycznie ograniczać wejścia. Mały wymiar bez czasu może być celowo czytany w całości. Przedział od 1 do 4 marca z wyłącznym końcem daje trzy dzienne porcje. Przy poprawianiu historii użyj `--event-time-start` i `--event-time-end`. Sprawdź wsparcie adaptera.

## Migawki i historia zmian
**Snapshot** to regularny zapis obserwowanych zmian. Wzorzec **SCD typu 2** (slowly changing dimension) zachowuje kolejne wersje rekordu wraz z przedziałami ważności. Model przyrostowy ze zwykłym scalaniem po kluczu przechowuje zazwyczaj ostatni stan. Aby odpowiedzieć, jaki plan klient miał w dniu transakcji, potrzebujesz historii.

W pliku YAML w katalogu `snapshots` zapisz
```yaml
snapshots:
  - name: customers_history
    relation: source('crm', 'customers')
    config:
      schema: history
      unique_key: customer_id
      strategy: timestamp
      updated_at: updated_at
      hard_deletes: invalidate
```
Wybierz stabilny identyfikator encji. Strategia `timestamp` opiera się na wiarygodnym czasie modyfikacji i dobrze znosi dodawanie kolumn. Bez takiego czasu zastosuj `strategy: check` i `check_cols: [plan, country]`. Zmiana samego telefonu nie utworzy wtedy wersji. `check_cols: all` poszerza porównanie i może powodować niepotrzebne wersje.

Uruchom `dbt snapshot` przed zmianą i po niej. Zmiana planu 10 maja zamyka starą wersję i otwiera nową. `dbt_valid_from` włącza początek, `dbt_valid_to` wyłącza koniec. Domyślnie NULL oznacza wersję bieżącą, chyba że skonfigurowano `dbt_valid_to_current` z datą zastępczą.
```sql
select o.order_id, h.plan
from {{ ref('fct_orders') }} o
join {{ ref('customers_history') }} h
  on o.customer_id = h.customer_id
 and o.created_at >= h.dbt_valid_from
 and (o.created_at < h.dbt_valid_to or h.dbt_valid_to is null)
```
Przy fizycznym usunięciu `ignore` nic nie zamyka, `invalidate` zamyka poprzednią wersję, `new_record` dodaje także zapis usunięcia z `dbt_is_deleted`. W ostatnim wariancie filtr bieżących aktywnych klientów powinien uwzględniać znacznik usunięcia. Migawka co noc nie odtworzy wszystkich trzech zmian przeprowadzonych w ciągu dnia, jeśli źródło pokazuje wyłącznie stan bieżący.

## Szybka walidacja i Python
```bash
dbt build -s +fct_orders --empty --target dev
dbt build -s +fct_orders --sample="3 days" --target dev
dbt show -s fct_orders --limit 5
```
`--empty` ogranicza wejścia z `ref` i `source` do zera wierszy. SQL trafia do hurtowni, a obiekty mogą zostać utworzone lub zastąpione. Używaj osobnego schematu. To dobry sposób wykrycia nieistniejącej kolumny. Test unikalności na pustym wyniku przejdzie mimo duplikatów w produkcji. Zapytanie `select count(*)` może zwrócić jeden wiersz z zerem nawet przy pustym wejściu.

`--sample` ogranicza czas, a nie procent losowych wierszy. Działa z `run` i `build` dla SQL. Na wejściu skonfiguruj `event_time`. Wycięcie starszych klientów może pozbawić zamówienia dopasowań. Zwykłe `limit 5` jedynie ogranicza wyświetlany wynik, nie daje gwarancji odczytania pięciu rekordów wejścia.

### Model w Pythonie
```python
def model(dbt, session):
    dbt.config(materialized="table")
    payments = dbt.ref("stg_payments")
    return payments.filter(payments.amount_pln > 0)
```
**DataFrame** jest obiektem reprezentującym dane w kolumnach i wierszach. Model zwraca jedną ramkę. `session` udostępnia połączenie z wykonawczym środowiskiem platformy. `dbt.source("billing", "payments")` czyta źródło, `dbt.ref` zachowuje graf. Obliczenia wykonuje wspierana platforma. W pliku `.py` nie używaj Jinja. Podstawowe materializacje to `table` i `incremental`. Warunek `if dbt.is_incremental:` odczytuje właściwość bez nawiasów. Flaga próbkowania nie ograniczy automatycznie takiego modelu.

## Pakiety i warsztat
**Pakiet dbt** to zależność zawierająca np. modele, testy i makra. Zapisz ją w `packages.yml`. Poniższy zakres to przykład składni, przed instalacją sprawdź zgodność wydania z projektem.
```yaml
packages:
  - package: dbt-labs/dbt_utils
    version: [">=1.3.0", "<2.0.0"]
```
`dbt deps` rozwiązuje zależności i instaluje je zazwyczaj w `dbt_packages`. Dodaj do Git deklarację oraz `package-lock.yml`, który zapisuje rozwiązane wydania. Nie modyfikuj lokalnej kopii pakietu, bo kolejne pobranie może nadpisać poprawkę. `dbt deps --upgrade` pozwala ponownie dobrać wersje w dopuszczonym zakresie. Przejrzyj różnicę w pliku blokady, informacje o wydaniu od opiekuna i wyniki testów. Makro wywołuj przez przestrzeń nazw, np. `{{ dbt_utils.generate_surrogate_key(['shop_id','order_id']) }}`. Pakiet dbt i biblioteka importowana w Pythonie mają oddzielne mechanizmy instalacji.

### Warsztat końcowy
W schemacie ćwiczeniowym przygotuj ziarno zamówienia. `orders` zawiera (10, 90), (11, 40). `payments` zawiera dla 10 dwie raty, 30 i 60. Dla 11 nie ma żadnej.

1. Zapisz wejścia jako dwa pliki CSV z nagłówkami i użyj `dbt seed`. W stagingu odwołaj się do nich przez `ref`, ponieważ teraz są zarządzane przez dbt.
2. Zbuduj agregat z lekcji o ziarnie. Wypisz graf przez `dbt ls -s +fct_orders` i wykonaj `dbt build -s +fct_orders --target dev`.
3. Oczekuj dwóch wierszy, 130 zł wartości, 90 zł wpłat i 40 zł do zapłaty. Gdy pojawi się 220 zł wartości, znajdź połączenie mnożące zamówienie 10.
4. Dopisz 40 zł do 11. Przeładuj wejście i przebuduj potomków. Powtórz przebieg bez kolejnych zmian. Saldo ma dwa razy wynieść zero. Sprawdź również unikalność i liczbę kluczy, bo sam poprawny wynik sumy może być przypadkiem.
