## Artefakty i punkt odniesienia
**Stan projektu** to zapis informacji o zasobach z danego przebiegu, wykorzystywany m.in. do porównania wersji kodu. **Artefakt** to plik będący wynikiem działania narzędzia. Pytanie egzaminacyjne często wymaga wybrania właściwego pliku.
 
| Plik | O co można zapytać |
| --- | --- |
| `manifest.json` | Jakie były definicje, konfiguracje, zależności i identyfikatory? |
| `run_results.json` | Co wykonano w danym przebiegu, z jakim statusem i czasem? |
| `sources.json` | Jak wyglądał ostatni pomiar świeżości źródeł? |
| `catalog.json` | Jakie kolumny, typy i metadane odczytano z bazy przy generowaniu dokumentacji? |

`unique_id` pozwala powiązać węzeł między artefaktami. Manifest obejmuje też definicje, których nie wybrałeś do wykonania. Wyniki dotyczą konkretnych operacji. Po wykonaniu tylko jednego modelu nie wnioskuj z braku innego wpisu, że tamten model nie istnieje w projekcie.

### Bezpieczna baza do porównania
Zachowaj artefakty zweryfikowanego wdrożenia w osobnym katalogu, np. `artifacts/prod`. `--state` wskazuje katalog, nie ścieżkę do pojedynczego pliku. Domyślne `target` może być nadpisane na początku kolejnego przebiegu. Użycie tego samego katalogu dla zapisu i porównania potrafi dać pustą listę zmian. Sprawdź także zgodność wersji schematu artefaktów z dbt.

```bash
dbt ls --state artifacts/prod --select state:new
dbt ls --state artifacts/prod --select state:modified+
dbt build --state artifacts/prod --select state:modified+ --target ci
```
`state:new` wybiera nowe identyfikatory. `state:modified` obejmuje też nowe zasoby i wykryte zmiany istniejących. `state:old` dotyczy zasobów już istniejących w stanie odniesienia, również jeśli się zmieniły. `state:unmodified` zawęża do niezmienionych. Węzła usuniętego z obecnego projektu nie można już w nim zbudować. Usuwanie starych tabel jest oddzielnym procesem.

## Selekcja zmian
Gdy zmieniono tylko SQL modelu B w grafie A → B → C, `state:modified` może zwrócić sam B, a `state:modified+` również C. Początkowy plus rozszerza wybór o przodków. Aktualizacja danych w tabeli źródłowej sama nie jest zmianą kodu modelu.

| Selektor | Rodzaj różnicy |
| --- | --- |
| `state:modified.body` | Treść modelu SQL lub wykrywalna zmiana treści seed |
| `state:modified.configs` | Konfiguracja, np. materializacja, z wyjątkami dla nazw relacji, tagów i meta |
| `state:modified.relation` | Jawna zmiana database, schema lub alias w definicji |
| `state:modified.macros` | Zmiana wykorzystywanego makra, również pośrednio |
| `state:modified.persisted_descriptions` | Opis utrwalany w bazie przy odpowiednim `persist_docs` |
| `state:modified.contract` | Różnica w kontrakcie, np. nazwie lub typie kolumny |

**Seed** to wersjonowany plik CSV. Przy małym pliku dbt może porównać zawartość. Dla pliku ponad 1 MiB zazwyczaj opiera się na ścieżce. Edycja 4 MiB pod tą samą nazwą może nie zostać wykryta. Wybierz wtedy zasób jawnie. Podobnie zbadaj zmiany wartości środowiskowych i zmiennych, które mogą wpływać na wynik bez prostej zmiany pliku.

### Status poprzedniego wykonania
```bash
dbt ls --state artifacts/last -s result:error+
dbt ls --state artifacts/last -s 1+result:fail
dbt build --state artifacts/last -s source_status:fresher+
```
`result:error` dotyczy błędów wykonania, `result:fail` np. testów wykrywających naruszenia. W drugim poleceniu jeden poziom w górę odnajduje bezpośrednich rodziców testu. Potrzebujesz poprzedniego `run_results.json`. `source_status:fresher` porównuje aktualny i poprzedni pomiar z `sources.json`. „Świeższe” oznacza przesunięcie ostatniego załadunku do przodu. Źródło może być świeższe niż wczoraj i nadal przekraczać dopuszczalne opóźnienie.

## Defer i niewielkie przebiegi CI
**Slim CI** oznacza ograniczenie automatycznego sprawdzania do potrzebnego fragmentu grafu. Oddziel wybór zasobów do wykonania od rozstrzygania, skąd mają być odczytani ich rodzice.
```bash
dbt build -s state:modified+ --state artifacts/prod --defer --target ci
```
Przykład A → B → C. Zmieniono B, więc uruchamiasz B i C. A nie wybrano. W zwykłym przypadku `--defer` użyje wskazania do A z manifestu stanu, jeśli lokalny obiekt A nie istnieje. Gdy lokalne A istnieje, dbt domyślnie może użyć tej wersji, nawet jeśli jest przestarzała. `--favor-state` preferuje relację stanu dla niewybranych węzłów także wtedy, gdy lokalny odpowiednik istnieje.

Wybrany do zbudowania rodzic pozostaje lokalny. Modele `ephemeral` są rozwijane w SQL i nie podlegają odroczeniu. `source()` nadal używa konfiguracji źródła. Manifest nie daje uprawnień do produkcji i nie zawiera danych. Upewnij się, że obiekty rzeczywiście istnieją, a rola środowiska CI może je czytać.

`--defer-state` pozwala użyć innego katalogu do rozwiązywania relacji niż `--state` do porównania kodu. To przydatne, jeśli względem gałęzi głównej porównujesz logikę, ale wykonane obiekty znajdują się w ostatnim stabilnym wydaniu.

> Diagnoza. Lokalny model klientów zawiera 100 osób, produkcyjna tabela faktów miliony. Test relacji miesza oba środowiska i zwraca osierocone klucze. Sprawdź pełne nazwy relacji w skompilowanym SQL i zgodność zakresów. Zbuduj obie strony na porównywalnych wejściach, zanim uznasz błąd za skutek zmiany kodu.

## Ponowienie po awarii
`dbt retry` odczytuje wyniki poprzedniego obsługiwanego wywołania, aby wznowić pracę od problematycznych węzłów wraz z odpowiednimi pominiętymi zależnościami. Wymaga dostępnego `run_results.json`. Nie zastępuje regularnego harmonogramu ani kontroli przyczyny.

1. W przebiegu A → B → C model A zakończył się sukcesem, B utracił połączenie, C został pominięty. Sprawdź, czy problem ustąpił i jaki jest faktyczny stan tabeli B.
2. Jeśli stan wejść jest właściwy i ponowienie B jest bezpieczne, zachowaj wyniki ostatniego przebiegu i wywołaj `dbt retry`. Oczekuj ponowienia B oraz dojścia do C bez potrzeby przebudowania A.
3. Jeżeli przyczyną był błąd logiki w A, samo ponowienie B wczyta stary wynik. Wykonaj jawnie `dbt build -s A+` po naprawie, rozważ backfill i sprawdź rezultaty.
4. Jeśli w międzyczasie inna komenda nadpisała wyniki, nie zgaduj miejsca wznowienia. Odtwórz zakres z zapisanych artefaktów i uruchom kontrolowaną selekcję. Po przerwaniu procesu sprawdź, czy plik jest kompletny.

**Próba końcowa.** Zmieniło się makro używane przez 20 modeli, jedna tabela źródłowa jest spóźniona, a wczorajszy test zakończył się naruszeniem. Jakie ślady zbierzesz? Porównaj manifesty przez `state:modified.macros`, odczytaj `sources.json` po świeżym pomiarze i poprzedni `run_results.json` dla `result:fail`. To trzy różne sygnały, więc żadna pojedyncza metoda selekcji nie odpowie na wszystkie pytania.
