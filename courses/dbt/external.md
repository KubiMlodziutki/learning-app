## Źródło i czas dostawy
Dla odbiorcy raportu znaczenie mają dwa końce grafu. Z jednej strony jest zewnętrzne źródło, z drugiej narzędzie korzystające z modeli. **Source freshness** mierzy świeżość dostawy. Ustal, czy obietnica dotyczy czasu zdarzenia biznesowego, czy momentu dotarcia danych do hurtowni. Płatność z piątku dostarczona w poniedziałek ma dwa różne czasy.

```yaml
version: 2
sources:
  - name: billing
    schema: stripe
    config:
      loaded_at_field: ingested_at
      freshness:
        warn_after: {count: 2, period: hour}
        error_after: {count: 6, period: hour}
    tables:
      - name: payments
        identifier: charges
      - name: countries
        config:
          freshness: null
```
`loaded_at_field` wskazuje pole lub wyrażenie czasu załadunku. Konfiguracja na źródle przechodzi na tabele, które mogą ją nadpisać. `countries` jest słownikiem zmienianym sporadycznie, więc wyłączono dla niego odziedziczoną kontrolę. `identifier` nadal kieruje `source('billing','payments')` do fizycznej tabeli `charges`.

W typowej kontroli dbt porównuje najwyższą wartość pola czasu dostawy z chwilą kontroli. Jeżeli jest 15.00, a ostatni załadunek był o 11.30, różnica to 3 godziny i 30 minut. Przy powyższych progach spodziewaj się ostrzeżenia. O 18.00 będzie już błąd. Mierz czasy w tej samej strefie, uwzględnij zmianę czasu i typ pola. Data z przyszłości może sztucznie zaniżyć opóźnienie.

### Alternatywne zegary
Gdy informacja o załadunku leży w tabeli audytu, `loaded_at_query` pozwala wskazać zapytanie zwracające ostatni czas. Nie ustawiaj jednocześnie `loaded_at_field` i `loaded_at_query`. Wybrane adaptery pozwalają wykorzystać metadane bazy. Sprawdź wsparcie i znaczenie czasu modyfikacji, bo przebudowa tabeli może być czym innym niż nowa dostawa. `filter` ogranicza skan przy kontroli opartej na polu, nie zmienia zwykłego odczytu `source()` i nie modyfikuje niestandardowego zapytania `loaded_at_query`.

## Kontrola dostaw w potoku
```bash
dbt source freshness -s source:billing.payments
dbt test -s source:billing.payments
dbt build -s source:billing.payments+
```
Pierwsze wywołanie sprawdza aktualność i domyślnie zapisuje `target/sources.json`. Drugie ocenia reguły danych. Trzecie przetwarza wybrany fragment grafu. Zwykłe `build` nie zastępuje osobnej kontroli świeżości w Core 1.11. Jeśli zbyt stare dane mają zatrzymać raport, uzależnij uruchomienie kolejnego kroku od wyniku pierwszego.

**Próg ostrzegawczy** powinien dać czas na reakcję. **Próg błędu** powinien odpowiadać momentowi, po którym nie można zaufać raportowi. Dla źródła dostarczanego raz dziennie o 6.00 kontrola co godzinę z progiem 30 minut będzie niemal stale alarmować. Dopasuj harmonogram, margines na opóźnienie i weekendy. Nie podnoś progów tylko dlatego, że wystąpił błąd.

### Pułapka pojedynczego wiersza
O 12.00 wpłynął jeden rekord testowy, a 100 tysięcy właściwych transakcji z 11.00 nadal brakuje. Maksymalny czas jest świeży. Dodaj osobny test wolumenu i uzgodnienie sum z systemem źródłowym. Test unikalności na pustym zbiorze też może przejść. Dla obowiązkowej obecności danych użyj np. testu pojedynczego
```sql
select 1 as missing_delivery
where not exists (
  select 1 from {{ source('billing','payments') }}
  where cast(ingested_at as date) = current_date
)
```
Uruchom go dopiero po spodziewanej godzinie dostawy. Na platformie wymagającej tabeli w SELECT dostosuj składnię. Jeżeli pojawi się jeden rekord, test potwierdzi tylko obecność, nadal nie kompletność. Przed ponowieniem sprawdź w narzędziu ładowania, czy partia zakończyła się i czy ma poprawny identyfikator.

## Ekspozycje i analiza wpływu
**Exposure** (ekspozycja) opisuje zewnętrznego odbiorcę, np. pulpit w narzędziu BI (business intelligence, raportowanie biznesowe), aplikację lub analizę. Jest końcem ścieżki zależności w dokumentacji. Nie wykonuje SQL ani nie odświeża raportu.
```yaml
version: 2
exposures:
  - name: weekly_revenue
    label: Weekly Revenue
    type: dashboard
    maturity: high
    url: https://example.org/revenue
    description: Tygodniowy przychód po korektach
    depends_on:
      - ref('fct_orders')
      - ref('dim_customers')
    owner:
      name: Finance
      email: finance@example.org
```
`name` jest identyfikatorem w projekcie. `label` jest czytelną etykietą. `owner` określa odpowiedzialną osobę lub zespół. Wpisz działający kontakt. `maturity` wskazuje deklarowaną dojrzałość, nie gwarantuje aktualności. `depends_on` powinno odzwierciedlać rzeczywiste bezpośrednie zależności i może także wskazywać źródło.

**Lineage** to ścieżka pochodzenia danych. Użyj `dbt ls -s +exposure:weekly_revenue`, aby odszukać ekspozycję i jej przodków. Polecenie `dbt build -s +exposure:weekly_revenue` obejmie wykonywalne zasoby potrzebne do raportu. Sam raport nadal wymaga własnego odświeżenia. W drugą stronę `dbt ls -s fct_orders+ --resource-type exposure` pokaże znanych odbiorców zależnych od modelu.

> Zadanie. Zmieniasz walutę w `fct_orders` bez zmiany typu. Kontrakt może przejść. Znajdź odbiorców, uzgodnij z nimi jednostkę, porównaj sumy w obu walutach i odśwież dokumentację. Gdy raport nie ma deklaracji, brak na liście ekspozycji nie dowodzi braku użytkowników.
