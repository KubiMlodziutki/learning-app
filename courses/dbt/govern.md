## Co gwarantuje kontrakt
**Kontrakt** to jawna umowa o kształcie wyniku modelu. Jeśli raport oczekuje `customer_id` typu całkowitego oraz tekstowego `country`, zmiana nazwy na `market` może zepsuć odbiorcę, nawet gdy zaktualizowany SQL się wykonuje. Zdefiniuj oczekiwanie po stronie producenta.
```yaml
version: 2
models:
  - name: dim_customers
    config:
      materialized: table
      contract:
        enforced: true
    columns:
      - name: customer_id
        data_type: integer
        constraints:
          - type: not_null
      - name: country
        data_type: varchar
```
Wybierz typy właściwe dla adaptera. **Preflight** to kontrola przed właściwą budową. dbt porównuje nazwy i typy zwracanych kolumn z deklaracją, zwykle niezależnie od kolejności w `select`. Zwrócenie dodatkowej kolumny, pominięcie jednej lub niezgodny typ może zablokować budowę. Zadeklaruj wszystkie kolumny. Sama lista z opisami bez włączonego kontraktu nie uruchamia tej kontroli.

Domyślnie dbt może rozpoznawać równoważne aliasy typów. Porównanie typu nie jest pełnym dowodem zgodności skali i precyzji liczby. Gdy zależy Ci na dwóch miejscach po przecinku, jawnie rzutuj wynik i testuj wartości. Zmiana kwoty ze złotych na grosze może nie naruszyć żadnego typu.

Kontrakty obsługują m.in. modele SQL jako tabele i widoki. Dla modelu przyrostowego wybierz `on_schema_change: fail` lub `append_new_columns`. W drugim wariancie nowa kolumna nadal musi być spójna z deklaracją. Nie licz na kontrakt dla `ephemeral` ani modelu Python.

> Ćwiczenie. Model zwraca `country, customer_id` w poprawnych typach. Przestawienie kolumn samo nie narusza umowy. Dodaj do SELECT `email` bez aktualizacji YAML i przewiduj błąd. Dodaj do YAML `email` z innym typem niż wynik i ponownie oczekuj błędu.

## Ograniczenia i dostęp
**Constraint** to ograniczenie zapisane w definicji obiektu bazy. Określa m.in., czy kolumna może przyjmować NULL i czy klucz ma być unikalny. W modelach SQL używaj ograniczeń wspieranych przez materializację i platformę, wraz z włączonym kontraktem. Dla pojedynczego pola umieść je pod kolumną. Klucz złożony definiuj na poziomie modelu.
```yaml
constraints:
  - type: primary_key
    columns: [shop_id, order_id]
```
**Klucz główny** identyfikuje wiersz, **klucz obcy** wskazuje wiersz w innej tabeli. Unikalność pary nie oznacza unikalności każdego pola z osobna. W sklepach 1 i 2 może istnieć zamówienie 57. Testując dwie kolumny osobno, otrzymasz fałszywy alarm.

Sprawdź trzy rzeczy. Czy platforma przyjmie deklarację? Czy ją rzeczywiście wyegzekwuje? Czy potrzebujesz raportu o rekordach, które złamały regułę? Niektóre hurtownie przyjmują informacyjną deklarację klucza bez wymuszenia. `warn_unenforced: false` wycisza ostrzeżenie o braku egzekwowania. Nie wzmacnia kontroli. Test danych wykryje problem po zapisaniu wyniku, a wymuszane ograniczenie może zablokować zapis.

### Granice odpowiedzialności
**Grupa** przypisuje modele właścicielowi. Zarejestruj grupę w YAML, np. z nazwą i adresem pocztowym właściciela, a w konfiguracji modelu ustaw `group` i `access`.
```yaml
groups:
  - name: finance
    owner:
      email: finance@example.org
models:
  - name: int_costs
    config:
      group: finance
      access: private
```
- `private` dopuszcza odwołania w obrębie tej samej grupy. Prywatny model potrzebuje grupy.
- `protected` jest domyślny. Pozwala na użycie przez inne grupy tego samego projektu lub pakietu.
- `public` wyznacza stabilny punkt dostępu, także dla poprawnie skonfigurowanych zależności między projektami. Użyj `ref('finance_project','fct_costs')` dla udostępnionego modelu.

Przykład zakłada standardowe reguły zależności projektowych. Instalowanie kodu jako pakiet jest innym mechanizmem i może podlegać dodatkowym ustawieniom dostępu. Przy błędzie kompilacji odwołania najpierw sprawdź grupę i poziom dostępu. Przy odmowie SELECT w bazie sprawdź role i `grants`.

## Wersje i wycofywanie
Zmiana nazwy pola, typu albo ziarna potrafi złamać zapytania konsumentów. Nazywamy to **breaking change**, czyli zmianą niezgodną wstecz. Pozostaw dwie wersje na okres przejściowy. Przykład przedstawia model z plikami `orders_v1.sql` i `orders_v2.sql`. W starszej wersji klient to `buyer_id`, w nowej `customer_id`.
```yaml
version: 2
models:
  - name: orders
    latest_version: 2
    config:
      materialized: table
      contract:
        enforced: true
    columns:
      - name: order_id
        data_type: integer
      - name: customer_id
        data_type: integer
    versions:
      - v: 1
        deprecation_date: '2030-01-15 00:00:00+00:00'
        columns:
          - include: all
            exclude: [customer_id]
          - name: buyer_id
            data_type: integer
      - v: 2
```
`version: 2` na początku określa format pliku właściwości. `v: 2` jest wersją modelu. `latest_version` kieruje odwołania bez przypiętej wersji. Możesz przez pewien czas opublikować v2 do prób, zostawiając `latest_version: 1`. Bez jawnego ustawienia dbt wybiera najwyższą wersję zgodnie z regułami porządkowania wersji.
```sql
select buyer_id from {{ ref('orders', v=1) }}
select customer_id from {{ ref('orders', version=2) }}
```
To oddzielne zapytania. Nie przywiązuj odbiorcy do fizycznej nazwy tabeli. `defined_in` pozwala wskazać niestandardowy plik wersji. **Deprecation** oznacza ogłoszenie wycofania. Termin generuje ostrzeżenia zgodnie z etapem wycofania, nie usuwa tabeli w hurtowni.

### Plan migracji
1. Wypisz konsumentów przez `dbt ls -s orders+`. Sprawdź również raporty i zapytania spoza grafu.
2. Przypnij zależnych od starego schematu do v1. Dodaj v2, kontrakt i testy. Porównaj liczbę zamówień, unikalność i wielkości finansowe.
3. Po akceptacji zmień wersję domyślną, podaj datę wycofania v1 i pomóż odbiorcom przepisać zapytania.
4. Przed usunięciem v1 potwierdź brak użycia. Osobno zaplanuj sprzątanie relacji w bazie.

> Sprawdź się. W projekcie są v1, v2 i v3, ale `latest_version: 2`. Odwołanie bez wersji trafia do v2, a przypięte do v1 wciąż do v1. Samo opublikowanie v3 nie przełącza tych odbiorców.
