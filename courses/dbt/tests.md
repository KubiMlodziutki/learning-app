## Testy danych i kluczy
**Test danych** sprawdza istniejące wiersze. Zapytanie testowe zwraca naruszenia. Przy domyślnych progach zero oznacza sukces. **Test ogólny** (generic) jest parametryzowany i może być stosowany w wielu miejscach. Zadeklaruj go w YAML. W dbt Core 1.11 argumenty testu umieszczaj pod `arguments`, a ustawienia wykonania pod `config`.
```yaml
models:
  - name: fct_orders
    columns:
      - name: order_id
        data_tests: [not_null, unique]
      - name: status
        data_tests:
          - not_null
          - accepted_values:
              arguments:
                values: ['new', 'paid', 'cancelled']
      - name: customer_id
        data_tests:
          - relationships:
              arguments:
                to: ref('dim_customers')
                field: id
```
- `not_null` zwraca brakujące wartości. Pusty tekst i zero to odrębne przypadki.
- `unique` sprawdza powtórzenia niepustych wartości. Standardowy test zwraca grupy z duplikatami. Trzy wiersze z jednym powtórzonym kluczem mogą dać jeden wynik testu.
- `accepted_values` wykrywa wartości spoza słownika. Dla liczbowego słownika ustaw `quote: false` w argumentach, gdy potrzebujesz literałów liczbowych. Osobno sprawdzaj braki.
- `relationships` sprawdza, czy niepuste klucze dziecka istnieją w kolumnie rodzica. Nie gwarantuje unikalności rodzica, obowiązkowego wypełnienia ani tego, że każdy rodzic ma dzieci.

W przykładzie zamówienie gościa z NULL przejdzie test relacji. Jeśli zamówienie zawsze wymaga klienta, dodaj `not_null`. Po stronie `dim_customers.id` zastosuj `unique` i `not_null`. Te same podstawowe kontrole można przypiąć do kolumn tabel w `sources`. Pozwala to odróżnić błąd dostawy od błędu transformacji.

## Test pojedynczy i własny szablon
**Singular test** to pojedyncze zapytanie SQL w katalogu testów. Użyj go dla reguły dotyczącej konkretnego procesu, np. suma refundacji nie może przekroczyć wpłat dla tego samego zamówienia. W `tests/refunds_within_payment.sql` zapisz
```sql
select order_id, sum(refunded) as refunds, sum(paid) as paid
from {{ ref('payment_movements') }}
group by order_id
having sum(refunded) > sum(paid)
```
Każdy wynik to wadliwe zamówienie. `select count(*) from ...` bez grupowania zwykle zwróci wiersz także przy zerze i spowoduje porażkę. Gdy braki oznaczają zero, jawnie zastosuj `coalesce`. Jeśli świadczą o uszkodzeniu wejścia, najpierw osobno je przetestuj.

Regułę obowiązującą na wielu polach zapisz jako **własny test ogólny** w `tests/generic/non_negative.sql` lub w katalogu makr.
```sql
{% test non_negative(model, column_name) %}
select *
from {{ model }}
where {{ column_name }} < 0
{% endtest %}
```
W `columns` dopisz przy odpowiedniej nazwie `data_tests: [non_negative, not_null]`. dbt podstawia relację jako `model`, a przy teście kolumny również `column_name`. Warunek `< 0` nie złapie NULL. Test na zestawie kolumn może używać samego modelu i dodatkowych argumentów.

> Warsztat. Przychody wynoszą 5, 0, −1 i NULL. Własny test zwróci −1. `not_null` zwróci NULL. Jeśli biznes zakazuje zera, zmień warunek naruszenia na `<= 0` i nazwij nową regułę tak, by odróżniała wartość dodatnią od nieujemnej.

## Progi i koszt testów
Domyślnie dbt liczy wiersze zwrócone przez zapytanie testowe. `fail_calc` pozwala zmienić miarę, np. na sumę wielkości grup. Przy pustym wejściu zapewnij liczbę zamiast NULL. `where` ogranicza badane dane, `limit` ogranicza wynik naruszeń, a `store_failures` zapisuje problematyczne wiersze do analizy.
```yaml
data_tests:
  - not_null:
      config:
        where: "order_date >= current_date - 7"
        severity: error
        error_if: "> 20"
        warn_if: "> 0"
        store_failures: true
```
Składnię odejmowania dni dostosuj do silnika. Filtr na siedmiu ostatnich dniach nie wykryje historycznej usterki sprzed miesiąca. Zaplanuj okresową pełną kontrolę. Tabela błędów może zawierać dane klientów, więc ogranicz dostęp.

Przy `severity: error` sprawdzany jest najpierw `error_if`, potem `warn_if`. Dla 0 wyników masz sukces, dla 1–20 ostrzeżenie, a od 21 błąd. Przy `severity: warn` warunek błędu jest pomijany. Nawet przy 30 wynikach dostaniesz ostrzeżenie, o ile nie ma globalnej eskalacji. `--warn-error` może podnieść ostrzeżenie do błędu. Domyślnie oba warunki to `!= 0`.

Jeśli ustawisz `limit: 5` i warunek `> 20`, liczba wierszy po ograniczeniu może nie osiągnąć progu. Nie używaj limitu jako zamiennika filtrowania wejścia. Przy standardowym `unique` liczba grup nie jest liczbą wszystkich powtórzonych wierszy.

## Testy jednostkowe
**Unit test** sprawdza logikę modelu SQL na małych, z góry ustalonych wejściach. **Fixture** to taki zestaw danych próbnych. Przyjmij, że `stg_tiers` mapuje kwotę co najmniej 100 na `gold`, a pozostałe na `basic`. W YAML pod katalogiem modeli zadeklaruj
```yaml
unit_tests:
  - name: tier_boundary
    model: stg_tiers
    given:
      - input: ref('payments')
        rows:
          - {id: 1, amount: 99}
          - {id: 2, amount: 100}
    expect:
      rows:
        - {id: 1, tier: basic}
        - {id: 2, tier: gold}
```
`given` podstawia wejścia, `expect` określa oczekiwane wyjście. Dodaj wszystkie bezpośrednio używane `ref` i `source`, a w złączeniach nadaj relacjom aliasy. Zapewnij istnienie relacji wymaganych do określenia schematów. Pomocny bywa wcześniejszy `dbt run --empty` w odseparowanym środowisku. Przypadek 100 rozróżnia `>` od `>=`, którego nie sprawdzą same wartości 10 i 200. Warto osobno uwzględnić NULL.

### Model przyrostowy
Aby sprawdzić wariant przyrostowy, przygotuj istniejącą relację i nadpisz makro. Poniżej pokazano fragment pojedynczego testu.
```yaml
overrides:
  macros:
    is_incremental: true
given:
  - input: this
    rows: [{id: 1, seq: 10}]
  - input: ref('events')
    rows: [{id: 2, seq: 9}, {id: 3, seq: 11}]
expect:
  rows: [{id: 3, seq: 11}]
```
Dla filtra `seq > max(seq)` z celu model zwróci jedynie 11. Oceniasz porcję przed fizycznym scaleniem. Nie wpisuj starego wiersza 10 do `expect`. Drugi test z `is_incremental: false` powinien oczekiwać obu wierszy z wejścia. Rzeczywiste zachowanie operacji scalania wymaga próby integracyjnej. W Core 1.11 testy jednostkowe dotyczą modeli SQL, mają też ograniczenia np. przy rekurencyjnych CTE.

## Selekcja i kolejność
```bash
dbt test -s test_type:unit
dbt test -s test_type:singular
dbt test -s test_name:unique
dbt test -s "source:billing.*"
dbt build -s fct_orders --indirect-selection=cautious
```
**Selekcja pośrednia** określa, które testy dołączyć, gdy wybierasz ich rodziców. Bezpośrednie wskazanie testu jest inną operacją. Załóż A → B i niezależne X. Wybierasz wyłącznie B. Istnieją testy samego B, pary B–A i pary B–X.

| Tryb | Zasada | Testy dołączone pośrednio |
| --- | --- | --- |
| `eager` | Wystarczy jeden wybrany rodzic | B, B–A, B–X |
| `cautious` | Każdy rodzic musi być wybrany | B |
| `buildable` | Dopuszcza również przodków wyboru | B, B–A |
| `empty` | Bez pośredniego dołączania | Żaden |

`eager` to standardowy tryb, w którym brak tabeli X w środowisku deweloperskim może skończyć się błędem wykonania. `--indirect-selection=empty` nie ma tego samego znaczenia co `--empty`. Pierwsze ustawienie usuwa wybór pośredni, drugie ogranicza dane wejściowe.

> Zaplanuj wdrożenie. Na gałęzi odpal test granicy 100, potem zbuduj zależne modele i sprawdź jakość danych. W produkcji uruchamiaj testy danych po dostawie, okresowo badaj też całą historię. Jeśli naruszenie ma blokować publikację, użyj odpowiedniego progu i `build`.
