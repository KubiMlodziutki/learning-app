## Jak przebiega build
**Potok danych** (pipeline) to ciąg działań od dostawy danych do gotowego raportu. **Orkiestracja** oznacza określenie harmonogramu, kolejności, warunków przejścia i reakcji na błędy. Wewnątrz projektu dbt wykorzystuje graf odwołań. Między osobnymi zadaniami koordynację zapewnia narzędzie uruchamiające.

`dbt run` zbuduje wybrane modele. `dbt build` uwzględni też odpowiednie seedy, migawki i testy. Dla modelu z testem jednostkowym najpierw sprawdzi logikę na kontrolowanych wejściach, potem zbuduje model, a następnie wykona testy danych. Testy blokujące potrafią zatrzymać przejście do potomków. Dwa osobne wywołania `dbt run` i `dbt test` mogą wykryć błąd dopiero po utworzeniu całej warstwy raportowej.

```text
stg_orders → int_orders → fct_orders → weekly_sales
stg_fx     → dim_fx
```
Jeśli `unique` na `int_orders` zwraca błąd, `fct_orders` i `weekly_sales` zostaną pominięte. `int_orders` może już istnieć z wadliwymi danymi. `dim_fx` może powstać przy normalnym przebiegu bez `--fail-fast`. Jeśli ostrzeżenia nie są podnoszone do błędów, `severity: warn` nie blokuje potomków. Ustal, czy stary obiekt raportu po pominięciu nadal jest pokazywany użytkownikom.

### Test z dwojgiem rodziców
Gdy A → B i test relacji łączy A i B, błąd blokuje dzieci dalszego rodzica B. Jeśli A i B są niezależne, przy takim teście dbt blokuje dalsze węzły zależne od obu. Dziecko wyłącznie A nie musi być pominięte. Rozróżnij to od błędu samego modelu A, który w zwykłym przebiegu blokuje wszystkie jego dzieci.

> Narysuj A → C, B → C, B → D. Test relacji A i B kończy się błędem. C zależy od obu, D tylko od B. Jeśli zawiedzie sam B, ucierpią i C, i D.

## Czas wykonania i koszt
**Ścieżka krytyczna** to najdłuższy zależny czasowo ciąg zadań. Wyznacza minimalny czas przebiegu przy wystarczającej równoległości. Dwa niezależne wejścia trwają 9 i 4 minuty. Potem wspólna agregacja trwa 6, test 1. Przy jednym wątku potrzeba 20 minut, przy dwóch co najmniej 16. Ósmy wątek nie skróci tych zależności.

Zacznij od `run_results.json`. Obejrzyj wykonane zasoby, statusy, `execution_time` i rozkład czasu. Połącz identyfikatory z `manifest.json`, by ustalić graf. Suma czasów równoległych modeli może przekroczyć czas rzeczywisty. Po stronie bazy sprawdź profil zapytania, rozmiar skanu, oczekiwanie na zasoby i liczbę wierszy przed i po połączeniach.

| Objaw | Hipoteza i próba |
| --- | --- |
| Po JOIN liczba wierszy rośnie stukrotnie | Sprawdź wielokrotność kluczy i zagreguj przed łączeniem |
| Codziennie skanowana cała historia | Ogranicz wejście po czasie, sprawdź odczyt partycji i spóźnienia |
| Wiele raportów liczy identyczne CTE | Zmierz koszt wspólnej tabeli pośredniej |
| Czas to głównie kolejka | Zbadaj współbieżność i obciążenie hurtowni przed dodaniem wątków |
| Po przerwaniu zadania dane są podwójne | Sprawdź idempotentność i granicę wejściową przed ponowieniem |

**SLA** to uzgodniony poziom usługi, np. gotowy raport do 8.00. Gdy dostawa kończy się o 7.47, a ścieżka krytyczna trwa 16 minut, samo zwiększenie równoległości nie wystarczy. Skróć dłuższą gałąź lub przesuń dostawę. Po zmianie porównaj koszt, czas i poprawność na tej samej porcji danych.

## Klonowanie i bezpieczne wdrożenie
`dbt clone` wykorzystuje stan wcześniejszego środowiska do utworzenia wybranych obiektów w środowisku docelowym. **Zero-copy clone** to klon bez początkowej pełnej kopii danych. Platforma współdzieli istniejące bloki, a późniejsze zmiany mogą generować dodatkowy koszt. Gdy klonowanie tabel nie jest dostępne lub źródłem jest widok, dbt dla obsługiwanej relacji może stworzyć widok wskazujący na obiekt źródłowy.

```bash
dbt clone --state artifacts/prod --target ci --select config.materialized:incremental
dbt build --state artifacts/prod --defer --target ci --select state:modified+
```
Katalog `artifacts/prod` powinien zawierać poprawny manifest, a źródłowe obiekty muszą być dostępne. W pierwszym kroku przygotowujesz istniejące tabele przyrostowe w schemacie CI. Dzięki temu na platformie z prawdziwym klonowaniem tabel drugi krok może sprawdzić ścieżkę przyrostową już w pierwszym przebiegu. Widok zastępczy nie spełnia warunku istniejącej tabeli. Domyślnie `clone` pozostawia istniejące obiekty. Użycie `--full-refresh` wymusza ich zastąpienie. Sprawdź cel przed takim przebiegiem.

**Defer** pozwala odwoływać się do niezbudowanych lokalnie rodziców z innego środowiska. Nie zakłada dla nich lokalnych tabel. Wybierz klonowanie, gdy narzędzie raportowe potrzebuje widocznych relacji w nowym schemacie, a odroczenie, gdy wystarczy właściwe rozwiązywanie odwołań.

### Ćwiczenie z publikacji
**Blue-green** to utrzymywanie dwóch środowisk, aktywnego i przygotowywanego. Utwórz drugie, sprawdź uprawnienia, odtwórz zależności i wykonaj zmiany. Porównaj liczbę kluczy, kwoty oraz opóźnienie raportu. Przełącz konsumentów dopiero po testach, zachowując możliwość powrotu. Jeśli zamiast klonu powstał widok, sprawdź, czy przełączenie lub usunięcie środowiska źródłowego nie zerwie odczytu. Sam sukces polecenia nie potwierdza niezależności obiektów.
