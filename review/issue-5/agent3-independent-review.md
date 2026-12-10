# Niezależny audyt SGU — Agent 3

## Zakres i identyfikacja snapshotu

- Audytowany commit: `738a8ef6df6db87385cc965a1d879337a626d506`.
- Gałąź audytu: `review/agent3-sgu-independent-audit`, utworzona bezpośrednio z powyższego commitu.
- Zakres: wyłącznie Issue #5 / SGU. Audyt nie modyfikuje kodu, testów, UI/SVG ani artefaktów innych agentów.
- Stan audytu dotyczy wyłącznie tego snapshotu. Po integracji jakichkolwiek poprawek wymagany jest ponowny niezależny przegląd.

## 1. Baza, zakres i macierz wymagań

Przeczytano w całości Issue #5 (w tym sekcję 7), `src/core.js`, `FORMULAS.md`, `TEST_CASES.json`, odpowiednie testy SGU w `test/core.test.js`, a także reguły repozytorium i pliki kontekstowe `AGENTS.md`, `SPECIFICATION.md`, `REVIEW.md` oraz `package.json`.

Kontrakt zaobserwowany w snapshotcie: `EC2.calculateSgu(shared, data = {})` zwraca obiekt oceny wstępnej. `shared` dostarcza geometrię i schemat (`plateWork`, `leff`, `lx`, `ly`, `h`), a `data` obciążenia, materiał i limity. Kontrakt nie jest opisany jako publiczne API; brak jawnego trybu odwrotnego i wyniku SGN → SGU.

| Wymaganie Issue #5 | Stan w snapshotcie | Dowód / ograniczenie |
|---|---|---|
| Etap A: pas 1 m, `I_g`, `E_c,eff`, `w_I` | zrealizowane | `src/core.js:813-823`; wartości referencyjne są w testach. |
| L_eq: one-way / obwód / naroża | zrealizowane w ograniczonym zakresie | `src/core.js:764-774`, tablice i interpolacja `469-485`; Chodor wyłącznie informacyjnie. |
| Kombinacja quasi-stała, jawne `psi2`, ciężar własny | częściowo zrealizowane | logika `776-811`; szczegóły audytu w §4. |
| L_lim oraz ostrzeżenie o przekroczeniu | zrealizowane jako ocena wstępna | `src/core.js:817-828`; bez ogólnego PASS. |
| M_cr tylko dla pasa one-way | zrealizowane | `src/core.js:824-827`, `844`. |
| Etap B / L/500 / smukłość | świadomie niezaimplementowane | status REVIEW i notatki `835`, `848-853`. |
| Izolacja SGU od SGN | częściowo pokryte testem | test `test/core.test.js:50-64`; pełna ocena w §6. |
| Główny tryb odwrotny z §7 | brak | nie ma funkcji ani danych `M_Rd → p_Ed,lim → q_k,lim → p_qp → SGU`; szczegóły w §5. |

## Dziennik checkpointów

- Checkpoint 1: zadanie 1 ukończone; gałąź i SHA zweryfikowane, macierz utworzona. Następny etap: niezależna weryfikacja źródeł.

## 2. Niezależna kontrola źródeł normowych

### Dostępność i granice dowodowe

| Źródło wymagane przez Issue #6 | Co faktycznie zweryfikowano | Wniosek dla audytu |
|---|---|---|
| EN 1990:2002+A1:2005, §6.5.3 (6.16b) | Dostępny był tekst EN 1990:2002, potwierdzający quasi-stałą kombinację oraz jej przeznaczenie dla efektów długotrwałych i wyglądu. | Zgodne z zapisem programu `g_k + Σ ψ₂q_k`; wyboru `ψ₂` i NA nie da się potwierdzić bez załącznika krajowego oraz kategorii oddziaływania. |
| EN 1992-1-1:2004 §3.1.3, tab. 3.1; §5.3.2.2; §7.4.1–7.4.3 | Dostępna była nieoficjalna, oznaczona jako „Uncontrolled Copy”, kopia BS EN 1992-1-1:2004. Potwierdza ona: `l_eff=l_n+a_1+a_2` w §5.3.2.2; limit typowy `L/250`; `L/500` dla ugięcia po wykonaniu elementów; potrzebę modelu odzwierciedlającego zachowanie rzeczywiste oraz całkowania krzywizn (§7.4.3(7)). Oficjalny tekst PN/NA nie był dostępny. | Numeracja i ogólny sens odwołań w kodzie/formułach są zgodne z edycją 2004. Nie jest to potwierdzenie wartości NDP ani pełnej zgodności z polskim NA. Nie mieszano z tekstem 2023. |
| Chodor, „Płyty żelbetowe”, §1.3, (2)–(5), tab. 1–2 | Pierwotna strona autora była dostępna. Podaje `f=αl⁴`, `l_ef=s·l_min`, dla płyty podpartej na obwodzie `s=0,712` dla kwadratu i około 1 dla stosunku boków >3; wskazuje tab. 1. | Jest to dostępne źródło metody równoważności ugięć, nie norma SGN. Wymaga pozostawienia ograniczenia do regularnych płyt i nie może być użyte do nośności/zginania SGN. |

Nie ogłasza się normowego zatwierdzenia: nie udostępniono wskazanego kraju projektu, właściwego National Annex ani licencjonowanych aktualnych tekstów PN-EN. Do zastosowania projektowego należy wskazać NA i zweryfikować NDP, kombinacje, limity i przyjęty model z projektantem. Kopie internetowe służyły jedynie do audytu odnośników, nie zastępują źródła licencjonowanego.

Zweryfikowane adresy: [Chodor](https://chodor-projekt.net/encyclopedia/plyty-zelbetowe/), [JRC — zakres EN 1992](https://eurocodes.jrc.ec.europa.eu/EN-Eurocodes/eurocode-2-design-concrete-structures), [EN 1990:2002 — §6.5.3](https://ndl.ethernet.edu.et/server/api/core/bitstreams/62e7126d-dc6f-4a16-a84f-d01db07fbc42/content), [nieoficjalna kopia BS EN 1992-1-1:2004](https://regbar.com.tr/wp-content/uploads/2019/09/bs_en_1992-1-1-2004_eurocode_2.pdf). Ostatni URL ma wyraźne ograniczenie prawne/status „Uncontrolled Copy”.

- Checkpoint 2: zadanie 2 ukończone. Źródła, wersje oraz ograniczenie NA zapisano; następny etap to ręczny przelicznik i porównanie z kodem.

## 3. Niezależne przeliczenie etapu A i jednostek

**Cel.** Odtworzyć referencyjne obliczenie wyłącznie z danych wejściowych Issue #6 i porównać je z `calculateSgu`, nie uznając wyniku pasa za pełne obliczenie płyty.

**Symbole i wspólne założenia.** `b=1000 mm` — pas, `h=240 mm` — grubość, `p_qp=8 kN/m²`, `E_cm=31000 MPa=N/mm²`, `φ=2`; obciążenie jest równomierne, pas jest swobodnie podparty, przekrój jest brutto i niezarysowany, pomija się skurcz. `L_eq` dla obwodu/naroży jest wyłącznie równoważnością Chodora; nie jest `l_eff` EC2 ani `L_lim`.

| Cel i źródło | Wzór = podstawienie = wynik | Porównanie z kodem |
|---|---|---|
| Długość Chodor, obwód, tab. 1 | `L_eq=s·l_min=0,878·4000=3512 mm`. | `calculateSgu` zwraca 3512 mm. |
| Długość Chodor, cztery naroża, tab. 2 | `L_eq=s·l_min=1,503·4000=6012 mm`. | Zwraca 6012 mm. |
| Bezwładność pasa, geometria prostokąta | `I_g=b·h³/12=1000·240³/12=1 152 000 000 mm⁴ = 1,152·10⁹ mm⁴`. | Zwraca `1152000000 mm⁴`. |
| Obciążenie liniowe pasa, EN 1990 kombinacja jako dane wejściowe | `q=p_qp·b/1000=8·1000/1000=8 N/mm`; ponieważ `1 kN/m²=0,001 N/mm²`. | Zwraca `8 N/mm`. |
| Moduł efektywny, EC2 7.4.3 (7.20) | `E_c,eff=E_cm/(1+φ)=31000/(1+2)=10333,333333 MPa`. | Zwraca `10333,333333 MPa`. |
| Ugięcie pasa, model belkowy | `w_I=5qL_eq⁴/(384E_c,effI_g)`. Dla `3512 mm`: `5·8·3512⁴/(384·10333,333333·1,152·10⁹)=1,331232396 mm`. | Zwraca `1,3312323957 mm`. |
| Ugięcie pasa, model belkowy | Dla `6012 mm`: `5·8·6012⁴/(384·10333,333333·1,152·10⁹)=11,431724153 mm`. | Zwraca `11,4317241534 mm`. |
| One-way: `l_eff` EC2 jest wejściem modelu | Dla `L_eq=l_eff=4000 mm`: `5·8·4000⁴/(384·10333,333333·1,152·10⁹)=2,240143369 mm`. | Zwraca `2,2401433692 mm`. |
| Granica ugięcia, EC2 7.4.1 jako typowy limit | Dla jawnie proponowanych `L_lim=4000/6000 mm`: `w_lim=L_lim/250=16/24 mm`. | Zwraca `16/24 mm`; dla płyt wymaga potwierdzenia. |

Weryfikacja granic/interpolacji: dokładne węzły tablicowe kodu dały obwód `s=0,712` przy `r=1`, `0,878` przy `r=1,5`, `0,985` przy `r=3`; naroża `1,137` przy `r=1`, `1,503` przy `r=1,5`, `1,948` przy `r=2`. Dla naroży `r=2,1` kod stosuje `s=r`, zgodnie z dostępnym tekstem Chodora. Użyta interpolacja jest liniowa między węzłami i została oznaczona informacyjnie. Dla płyty na obwodzie ponad `r>3` źródło mówi „praktycznie 1,0”, więc wynik nadal wymaga inżynierskiej oceny, a nie ekstrapolacji do modeli ciągłych/wsporników.

Kontrola rysowania jest celowo tylko one-way: przy `f_ct,eff=2,6 MPa`, `W_I=b·h²/6=9,6·10⁶ mm³`, zatem `M_cr=24,96 kNm/m`; dla `q=8 N/mm`, `L=4000 mm`, `M_pas=qL²/8=16,00 kNm/m`. Kod nie wyznacza tego fikcyjnego momentu dla obwodu/naroży. To jest zgodne z zakresem zadania, nie dowód stanu niezarysowanego płyty.

- Checkpoint 3: zadanie 3 ukończone. Wszystkie wymagane wyniki liczbowe i jednostki odtworzono; wynik kodu odpowiada referencji w pełnej precyzji. Następny etap: dane, obciążenia i statusy.

## 4. Dane, obciążenia i statusy

### Wynik audytu

- Brak `g_k`, `ψ₂`, `g_sw` przy `g_kIncludesSelfWeight=false`, `E_cm`, `φ`, długości albo schematu zatrzymuje wyznaczenie odpowiedniej wartości i pozostawia `DO SPRAWDZENIA`; brak danych nie jest zamieniany na zero (`src/core.js:776-814`). `p_qp=0`, `q_k=0`, `ψ₂=0` i `φ=0` są jawnie obsługiwane jako zera.
- `ψ₂` jest wejściem jawnym i jest ograniczane do przedziału `[0,1]`. Ręczne `E_cm` i `L_lim` wymagają uzasadnienia. `L_lim` jest rozdzielone od `L_eq`; dla obwodu/naroży propozycja nie staje się ogólnym PASS.
- `M_cr` i `M_pas=qL²/8` są wyliczane tylko dla `plateWork='one-way'`; dla obwodu/naroży nie tworzy się fikcyjny moment płyty. Przekroczenie `L/250` jest widoczne, zaś nieprzekroczenie zawsze pozostaje `DO SPRAWDZENIA`. `L/500` nie jest podszywane pod ugięcie całkowite; etap B jest jawnie nieobliczany.
- Próby z brakującym `g_k`/`ψ₂`, ręczną korektą bez uzasadnienia, wartościami zerowymi i ujemnymi potwierdziły powyższe statusy. Wartość `valid` oznacza tylko brak błędów walidatora; nie oznacza kompletnej ani normowej weryfikacji, dlatego odbiorca musi odczytywać `loadReview` i `status`.

### Znalezione zagadnienie

**P2 — konflikt ciężaru własnego nadal zwraca obciążenie i ugięcie.** W `src/core.js:789` wykrywa się błąd podwójnego ujęcia, ale ścieżka `803-814` mimo tego buduje `p_qp`, `q` i `w`. Przykład: `plateWork=one-way`, `leff=4000`, `h=240`; `loadMode=combination`, `gk=5`, `gkIncludesSelfWeight=true`, `gsw=6`, `actions=[{qk:4,psi2:0.3}]`, `ecm=31000`, `phi=0` zwraca `errors` i `valid=false`, lecz także `pqp=6.2 kN/m²` oraz `w=0.578704 mm`. Konsekwencja: klient ignorujący `valid` może wyświetlić obliczenie z błędnie określonym scenariuszem; wymóg „prevent double self-weight” nie jest hermetyczny w samym wyniku. Rekomendacja: po wykryciu konfliktu unieważnić `p_qp` i wszystkie pochodne albo zagwarantować niezwłoczne blokowanie ich przez kontrakt/renderer; dodać regresję sprawdzającą `pqp===null` i `w===null`.

- Checkpoint 4: zadanie 4 ukończone. Walidacja i ograniczenia modeli są w większości jawne; odnotowano jedno zagadnienie P2 dotyczące błędnego scenariusza ciężaru własnego. Następny etap: wymagany tryb odwrotny §7.

## 5. Główny tryb odwrotny „Od zbrojenia (odwrotnie)”

**P1 — wymagany główny tryb §7 nie jest zaimplementowany.** `src/core.js:754-856` przyjmuje wyłącznie `loadMode='direct'` albo `'combination'` i nie przyjmuje/nie zwraca `M_Rd`, `p_Ed,lim`, `q_k,lim`, `gamma_G`, `gamma_Q`, `psi_0`, scenariusza skalowania ani wyniku ograniczającego z SGU. W repozytorium nie ma przełącznika „Od zbrojenia (odwrotnie)” ani testu referencyjnego §7. Funkcja `bending(..., inverse=true)` (`src/core.js:135-163`) jest odwrotnym doborem *pola stali z podanego momentu* w dotychczasowym SGN; nie jest żądaną ścieżką `M_Rd → obciążenie → SGU` i nie może być za nią zaliczona.

**Niezależny etalon, wyłącznie potwierdzony schemat jednoprzęsłowego pasa 1 m.** Cel: odtworzyć liczby wymagane w Issue #5, nie używając Chodora do SGN. Symbole: `M_Rd=49,572 kNm/m`, `l_eff=4 m`, `g_k=6,5 kN/m²`, `γ_G=1,35`, `γ_Q=1,5`, `ψ₂=0,3`; warunek: UDL, proste podparcie, jedna grupa G i jedna Q.

1. `p_Ed,lim=8M_Rd/l_eff²=8·49,572/4²=24,786 kN/m²`.
2. `q_k,lim=(p_Ed,lim−γ_Gg_k)/γ_Q=(24,786−1,35·6,5)/1,5=10,674 kN/m²`.
3. `p_qp=g_k+ψ₂q_k,lim=6,5+0,3·10,674=9,7022 kN/m²`.

W snapshotcie nie ma implementacji, więc tych wartości, ani wymaganych отказов при brak `γ`/`ψ`/`G`, `ψ₂=0`, przekroczeniu granicy samym `G`, rozdzieleniu X/Y i stref oraz ograniczenia do poprawnego modelu nie da się wykonać. Również nie ma ścieżki oznaczającej niezależne kontrole ścinania, przebicia i zakotwienia jako nieprzeprowadzone. Chodor nie został użyty jako metoda nośności SGN.

Konsekwencja: kryterium priorytetowego scenariusza Issue #5 §7 nie jest spełnione; brak należy usunąć osobną implementacją i testami po zakończeniu tego audytu. Audyt niczego nie implementuje.

- Checkpoint 5: zadanie 5 ukończone. Ustalono defekt P1 — brak całego wymaganego trybu odwrotnego; etalon liczbowy i wymagane barierki danych zapisano do przyszłej regresji. Następny etap: izolacja SGU/SGN i test suite.

## 6. Izolacja SGU/SGN i regresja

`calculateSgu` jest funkcją czystą względem przekazanych `shared` i `data`: porównanie głębokich kopii przed/po wywołaniu potwierdziło brak mutacji. `calculate` tworzy lokalne `p` (`src/core.js:488-503`) i nie odczytuje pola `sgu`; zmiana kompletu reprezentatywnych parametrów SGU (tryb obciążeń, `pqp`, `gk`, `g_sw`, działania/`ψ₂`, `φ`, `E_cm`, `f_ct,eff`, `L_lim`) nie zmieniła `span.result`, `common`, `edges` ani końcowego statusu SGN w ręcznej kontroli. To potwierdza izolację dla snapshotu, lecz oznacza też, że integracja SGU z głównym wynikiem/UI jeszcze nie zachodzi.

**Wykonany test:** `node --test` w katalogu repozytorium, na SHA `738a8ef6df6db87385cc965a1d879337a626d506` i gałęzi audytu. Wynik: **36 tests, 36 pass, 0 fail, 0 skipped/cancelled**, czas `1087.281211 ms`. Nie uruchamiano build/package ani nie edytowano plików testowych.

Pokrycie SGU obejmuje referencyjne ugięcia, kombinację quasi-stałą, błędy danych, zero/znaki, tablicę `E_cm`, część izolacji, monotoniczność `φ`/`h` oraz limity. Nie pokrywa: niemutowalności wejść; pełnego zestawu wariantów SGU względem wszystkich wyjść SGN; unieważnienia wyników przy konflikcie ciężaru własnego (P2); trybu odwrotnego §7 i jego błędów; `ψ₂=0` w trybie §7; wielu G/Q, X/Y/stref, `G` ponad SGN, ścinania/przebicia/zakotwienia; etapu B i przyrostu po montażu. Te braki należy uzupełnić dopiero wraz z odpowiednią implementacją.

- Checkpoint 6: zadanie 6 ukończone. Czystość i izolacja snapshotu potwierdzone, test suite zielony 36/36; niewystarczające pokrycie niezaimplementowanego §7 oraz P2 zapisane. Następny etap: granice przyszłego etapu B.

## 7. Plan danych i niezależnych etalonów dla etapu B (bez implementacji)

Przyszły etap B nie może otrzymać statusu normowego jedynie przez wymianę `I_g` na jedną stałą wartość. Dla każdego rozpatrywanego przekroju i kierunku potrzebne są co najmniej: rzeczywiste `b, h, d, d_2`, `A_s` rozciągane i ściskane, położenia warstw, `E_s`, `E_cm`/`E_c,eff`, `f_ct,eff`, rzeczywisty rozkład `M_qp(x)` i `M_max(x)`, warunki podparcia, granice obciążeń i czasów, `φ(t,t0)`, `ε_cs`, historia przyrostów G/Q i moment wykonania elementów wrażliwych. Potrzebne są także wskazany NA/NDP i potwierdzony zakres elementu.

Należy niezależnie zweryfikować następujące kroki EC2 2004 §7.4.3: przekrój I i II (`I_cr`), naprężenia/krzywizny w obu stanach, `ζ=1−β(σ_sr/σ_s)²` ograniczone do `[0,1]` (z właściwym `β`), interpolację **krzywizn** wg (7.18)–(7.19), wkład skurczu wg (7.21), pełzanie przez właściwy `E_c,eff` oraz numeryczne całkowanie krzywizny po długości. Osobny przypadek referencyjny powinien wykazać: brak zarysowania (`ζ=0`), przekrój zarysowany, przejście graniczne przy `M_cr`, skurcz o dodatniej/zerowej wartości, pełzanie, historię po montażu oraz rozdzielenie `w_total` od przyrostu po montażu do kontroli `L/500`.

Niezależna kontrola smukłości wg §7.4.2 wymaga rzeczywistego `l_eff` EC2, modelu podpór, `K`, `f_ck`, `A_s,req/A_s,prov`, naprężeń oraz korekt i NDP. `L_eq` Chodora można prezentować tylko pomocniczo, nigdy jako automatyczne `l` do `l/d`.

Jednowymiarowy pas może być walidowany wyłącznie dla potwierdzonego one-way. Dla płyty dwukierunkowej lub narożnej długość równoważna nie określa pola momentów, krzywizn ani wpływu zbrojenia X/Y; potrzebna jest zwalidowana analiza płyty (lub oddzielnie uzasadniony model pasm), rzeczywiste zbrojenie w obu kierunkach oraz lokalne kontrole podpór/przebicia. Bez tego wynik musi pozostać REVIEW. W tym audycie nic z etapu B nie zaimplementowano.

- Checkpoint 7: zadanie 7 ukończone. Zakres danych, etalonów i ograniczeń etapu B jest określony; brak implementacji jest celowy. Następny etap: finalny raport, kontrola diff, commit/push oraz publikacja.

## 8. Wynik końcowy, priorytety i rekomendacje

### Otwarte uwagi

| Priorytet | Lokalizacja | Problem, skutek i zalecenie |
|---|---|---|
| P1 | `src/core.js:754-856` | Nie ma wymaganego przez Issue #5 §7 głównego trybu „Od zbrojenia (odwrotnie)”: brak łańcucha `M_Rd → p_Ed,lim → q_k,lim → p_qp → SGU`, jego danych, ograniczeń i regresji. Produkt nie spełnia priorytetowego scenariusza. Dodać go wyłącznie dla potwierdzonego one-way wraz z etalonem §5, blokadami danych oraz jawnym REVIEW pozostałych kontroli. |
| P2 | `src/core.js:789-814` | Po wykryciu podwójnego ciężaru własnego kod nadal produkuje `p_qp/q/w`; klient, który pominie `valid`, może wykorzystać wynik z wadliwego scenariusza. Unieważnić pochodne albo kontraktowo zablokować ich użycie, a następnie dodać regresję. |

Nie wykryto dodatkowego defektu liczbowego w wymaganych referencyjnych obliczeniach etapu A. P1/P2 nie są poprawione w tej gałęzi zgodnie z zakresem audytu.

### Ograniczenia i warunki odbioru

Ten raport nie jest certyfikatem projektu ani sprawdzeniem kompletnej nośności konstrukcji. Dotyczy wyłącznie snapshotu `738a8ef6df6db87385cc965a1d879337a626d506`; po integracji poprawek, zwłaszcza P1/P2, należy ponownie wykonać niezależne review i całą regresję. Nie wykonywano merge ani deploymentu. Nie badano build/package ani wizualnego UI, ponieważ Issue #6 nakazuje uruchomić tylko istniejący `node --test` i nie zmieniać źródeł/testów. Oficjalny National Annex nie był dostarczony, więc dobór NDP pozostaje poza potwierdzonym zakresem.

### Kontrola artefaktu audytu

Przed commitem należy potwierdzić `git diff --check`, listę zmienionych plików oraz SHA. Jedynym dopuszczonym artefaktem jest niniejszy Markdown.
