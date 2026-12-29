# Certdeck

Uruchom `Certdeck.lnk` albo `Certdeck\Certdeck.exe` w katalogu learning-app. Nie przenoś samego pliku EXE. Kursy są w sąsiednim katalogu `courses`. Aplikacja działa lokalnie i nie wymaga logowania. Łącza do dokumentacji otwierają się w przeglądarce.

## Jak korzystać

1. Na pulpicie zacznij od pierwszej lekcji. Przycisk Dalej zaznacza lekcję jako przeczytaną. W zakładce Moduły możesz wejść bezpośrednio do quizu.
2. W trybie nauki wybierz A–D myszą albo klawiaturą. Przy dwóch prawidłowych odpowiedziach wynik pojawia się po drugiej zaznaczonej opcji. Strzałki zmieniają pytanie. Wynik pokazuje również polskie wyjaśnienie i łącze do właściwej lekcji.
3. Bank pytań pozwala filtrować pytania według modułu, statusu, typu i tekstu. Kliknięcie statusu przełącza opanowanie, a zakładka zapisuje pytanie. Nieopanowane obejmują pytania bez odpowiedzi oraz ostatnio rozwiązane błędnie. W treningu dobry wynik oznacza opanowanie, kolejny błąd przywraca pytanie do powtórki.
4. Najpierw rozwiąż 210 pytań autorskich. 790 wariantów ćwiczeń opiera się na 56 schematach z różnymi danymi. W całym banku jest 29 pytań z dwiema poprawnymi opcjami. W treningu 100 pytań i symulacji 65 pytań przy domyślnych wagach każde zadanie w zestawie pochodzi z odrębnego schematu.
5. Egzamin próbny oferuje trening 100 pytań bez limitu oraz symulację 65 pytań w 120 minut z oceną na końcu. W sesji na czas można zmieniać odpowiedzi przed zakończeniem. Czas biegnie również po zamknięciu programu. Powrót do pulpitu pozwala wznowić sesję. Tylko jedna otwarta sesja przypada na kurs.
6. Wyniki pozwalają powtórzyć błędy. W Ustawieniach znajdziesz dwa osobne resety, zmianę wag i dokładną ścieżkę pliku postępu. Kopię pliku progress.json można zachować przy zamkniętej aplikacji.

## Zakres i źródła

Punktem odniesienia są [strona egzaminu](https://www.getdbt.com/certifications/analytics-engineer-certification-exam), [przewodnik 1-11](https://www.getdbt.com/dbt-assets/certifications/dbt-certificate-study-guide-version-1-11) i [nowsze wydanie przewodnika](https://www.getdbt.com/dbt-assets/certifications/dbt-certificate-study-guide-version-1-12). Oba wskazują Core 1.11 w tabeli parametrów. Oficjalne przykłady zaczynają się na stronie 8. Pytania w aplikacji są autorskie. Egzamin może zawierać dodatkowe formaty poza ABCD i pozycje niepunktowane. Wynik treningu mierzy poprawność w tym zestawie.

dbt Labs nie podaje procentowego podziału pytań na domeny. Wagi 32, 10, 14, 10, 16, 9 i 9 procent są przybliżeniem na podstawie zakresu oraz [rozkładu zestawów Exametics](https://exametics.com/product/dbt-analytics-engineering-certification-practice-tests/), wyrównanym do 100%. Przy 65 pozycjach zaokrąglenie uwzględnia największe reszty. Remisy rozstrzygane są losowo.

Dokumentacja techniczna jest podlinkowana w każdym module. Sprawdzając materiały społecznościowe, zwróć uwagę na [zasady pośredniego dołączania testów](https://docs.getdbt.com/reference/node-selection/test-selection-examples). W szczególności cautious zachowuje testy z kompletem wybranych rodziców, a empty wyłącza pośrednie dołączanie. Publiczny klucz [FreeCram](https://www.freecram.com/dbt-Labs-certification/dbt-Analytics-Engineering-exam-questions.html) nie jest w tym zakresie wiarygodny.

## Rozbudowa

Dla nowego kursu utwórz `courses/<id>/course.json` według przykładu dbt z własnymi parametrami egzaminu, nazwami modułów, dodatnimi wagami sumującymi się do 100, opisem i odnośnikami HTTPS. Pole sample jest opcjonalną listą identyfikatorów. Usuń je dla kursu bez zestawu przykładów. Kursy są wczytywane przy starcie z lokalnych, zaufanych plików. Wybór kursu jest w prawym górnym rogu.

- `<moduł>.md` zawiera polskie lekcje rozpoczynające się od `## `. Używaj `### ` w podsekcjach. Nie zmieniaj kolejności istniejących lekcji bez migracji indeksów.
- `<moduł>.txt` zawiera po jednym pytaniu w wierszu w formacie `kod.lekcja.liczba|pytanie|opcja1|opcja2|opcja3|opcja4|wyjaśnienie`. Numer lekcji licz od 1. Liczba prawidłowych opcji domyślnie wynosi 1. Poprawne wpisuj jako pierwsze, aplikacja losuje kolejność na ekranie. Znak tyldy daje nową linię w treści pytania. Zachowuj trwałe kody pytań i kolejność opcji w pliku dla zgodności z historią.
- Opcjonalny `practice.json` przechowuje warianty. Dla dbt buduje go `practice.cjs`, który zawiera reguły obliczania odpowiedzi. Nowe rodziny dodawaj na końcu, aby zachować identyfikatory. Przebudowa silnika nie jest potrzebna przy zmianie samych materiałów.
- Po instalacji Node.js 26 i `npm ci` wykonaj `npm run build`. Na Windows możesz użyć `npm.cmd`. Zamknij poprzednią instancję przed przebudową. `npm test` sprawdza gotowe dane. `npm run smoke` uruchamia test interfejsu w osobnym profilu. `node handbook.cjs` generuje podręcznik w work.
