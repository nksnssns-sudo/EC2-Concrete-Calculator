# Kalkulator krawędzi płyty · EC2

Kalkulator dobiera zbrojenie dodatkowe i oblicza długości zakotwienia pasma płyty o szerokości 1 m. Obsługuje krawędź swobodną z wieńcem oraz podporę skrajną na ścianie. Interfejs, raport i rysunki działają lokalnie, bez CDN i bez zależności wykonawczych.

## Uruchomienie

Otwórz `index.html`. Gdy przeglądarka zarządzana blokuje adresy plikowe, w katalogu repozytorium uruchom `python3 -m http.server 3000 --bind 127.0.0.1` i otwórz `http://127.0.0.1:3000`. Zdefiniuj własne oddziaływania, parametry załącznika krajowego oraz założenia, a następnie wybierz **Oblicz**. Pusta wartość oznacza brak danych, zero jest wartością jawną. W raporcie szczegółowym można przejrzeć dane, skopiować wzory lub wydrukować raport. Dostępne są również eksporty HTML, SVG i pionowy PNG oraz zapis i wczytanie danych JSON.

`src/core.js` zawiera walidację, funkcje obliczeniowe i zapis operacji. `src/report.js` i `src/drawing.js` generują raport i schemat z wyniku silnika. `src/ui.js` obsługuje formularz oraz pliki.

## Testy i zrzuty

```sh
node --test
EC2_SCREENSHOTS=review node scripts/browser.cjs
```

Pierwsze polecenie wymaga Node.js i porównuje scenariusze z [TEST_CASES.json](TEST_CASES.json). Drugie wymaga dostępnych dla Node.js pakietu Playwright i Chromium. Zmienna `CHROMIUM` pozwala wskazać plik wykonywalny. Test przeglądarkowy serwuje zasoby przez pętlę lokalną, blokuje pozostałe żądania i sprawdza aktualizację raportu, eksporty oraz widok mobilny. Zrzuty przedstawiają [krawędź swobodną](review/free-edge.png) i [podporę skrajną](review/supported-edge.png).

## Podstawa i zakres niezależnej weryfikacji

- Wzory bazują na EN 1992-1-1:2004, w zakresie udokumentowanym w [FORMULAS.md](FORMULAS.md). Właściwe wydanie załącznika krajowego i wartości współczynników wprowadza użytkownik. Brak automatycznej bazy postanowień krajowych. Dwie kopie PDF wymienione w repozytorium zwróciły HTTP 403 w środowisku testowym. Zgodność podstawy normowej i zastosowanie załącznika podlegają niezależnej weryfikacji przed wydaniem.
- Interpretacja Chodor rys. 5 jest opcjonalnym modelem warunkowym przy wolnej krawędzi. Wartość odniesienia z `M_Rd` wymaga jawnego wyboru. Wnioskowanie `V_ref` wymaga osobnego wyboru modelu statycznego.
- Na podporze współczynnik częściowego zamocowania dotyczy momentu. Uwzględnia się obwiednię z podanym momentem, a 50% dolnego zbrojenia odnosi się do wymaganego pola w przęśle. Zastąpienie go polem dostarczonym wymaga jawnego założenia.
- Przy znanym M_Ed,max raport porównuje M_Rd istniejącego zbrojenia przęsłowego z oddziaływaniem. Dodatni albo nieznany M_Ed,podp wymaga podania całkowitej siły rozciągającej w dolnych prętach na początku zakotwienia; nie wyznacza się jej z samego składnika ścinającego. Siła przy łuku do sprawdzenia docisku betonu jest osobnym wejściem i nie jest zastępowana siłą z początku zakotwienia.
- Kontrole tras geometrycznych są niezależne od obliczenia l_bd. Jeżeli siła lub zgodność odkształceń jest nieznana, geometria może nadal wykazać kolizję; długość zakotwienia pozostaje wtedy nieobliczona. Nieważny model M_Rd powoduje status **NIE SPEŁNIA**, także w trybie obliczeń opartym na nośności.
- W porównaniu z [EXAMPLE.svg](EXAMPLE.svg), w scenariuszu znanego momentu przyjęto dolne ramię sił z [TEST_CASES.json](TEST_CASES.json), dlatego naprężenie wynosi około 59,67 MPa; minimalne zakotwienie w tym scenariuszu pozostaje 120 mm. Górne ramię z wymaganego bloku ULS jest przybliżeniem wybieranym jawnie. Długości wyznacza się oddzielnie dla rodzin prętów przed ewentualnym ujednoliceniem.
- Implementacja obejmuje prostą trasę i pojedynczy łuk 90°, na podstawie podanych odcinków osi i parametrów gięcia. Zgodność całej obwiedni, przejść między strzemionami, warunków przyczepności i redukcji α wymaga weryfikacji detalu projektowego. Rysunki są schematami i pokazują oddzielnie zdefiniowaną trasę osi. Założenie wspólnego naprężenia w różnych rodzinach wymaga uzasadnienia zgodności odkształceń.
- Statusy odnoszą się do lokalnych warunków. Pełny projekt wymaga osobnych sprawdzeń przekrojów, SGU, ścinania, skręcania, zbrojenia podłużnego i poprzecznego przy krawędzi, obrywania, redystrybucji oraz klasy ekspozycji i otuliny. Brak danych lub warunkowe modele są widoczne w raporcie. Lista przed wydaniem znajduje się w [REVIEW.md](REVIEW.md).

## Kandydat testowy 0.3.1-beta

- **Wersja online do praktycznej weryfikacji:** [Otwórz EC2 Concrete Calculator v0.3.1-beta](https://nksnssns-sudo.github.io/EC2-Concrete-Calculator/v0.3.1-beta/).
- **Samodzielny pakiet offline:** [`release/ec2-concrete-calculator-v0.3.1-beta.zip`](release/ec2-concrete-calculator-v0.3.1-beta.zip). Rozpakuj archiwum i otwórz `index.html`; w archiwum znajduje się `START_HERE.txt` z instrukcją i zakresem wersji testowej.
- Poprzedni [`v0.3.0-beta ZIP`](release/ec2-concrete-calculator-v0.3.0-beta.zip) pozostaje zachowany.

Wersja 0.3.1-beta bazuje na przyjętej rewizji `649d8d687f8c0a485bf5a3522f93b15fe13f63fd`. Zmieniono wyłącznie numer wersji oraz materiały i skrypty pakowania/publikacji kandydata; wzory obliczeniowe i zachowanie programu pozostały bez zmian. Aplikacja nie używa CDN, backendu ani usług zewnętrznych. ZIP można odtworzyć poleceniem `npm run package:beta` (wymaga systemowego `zip`).

To wydanie służy wyłącznie ocenie i testom. Nie jest zatwierdzonym narzędziem projektowym ani kompletnym sprawdzeniem konstrukcji. Moduł SGU podaje tylko wstępne, niepęknięte ugięcie sprężyste; pełzanie jest uwzględniane przez jawne φ. Zarysowany przekrój, skurcz, historia obciążeń, przyrost po zabudowie, smukłość, pełna analiza płyt dwukierunkowych i lokalne podpory pozostają **DO SPRAWDZENIA**. Program nie weryfikuje automatycznie krajowego załącznika, pełnej statyki, ścinania, skręcania, stateczności, odporności pożarowej ani kompletnego detalu. Każde założenie i status **DO SPRAWDZENIA** wymagają oceny projektanta.

Wersja 0.3.0-beta dodaje rozwijany moduł SGU w SVG pod planem Chodora i przed przekrojem krawędzi. Moduł pobiera wspólne `h`, `f_ck`, geometrię i Chodorowy `L_eq`, przyjmuje `p_qp` albo jawne `g_k`, `q_k,i`, `ψ₂,i`, flagę ciężaru własnego, φ oraz opcjonalne `f_ct,eff`. Dla C25/30 przyjmuje `E_cm=31000 MPa` z tab. 3.1; ręczna korekta wymaga uzasadnienia. `L_lim/250` używa rzeczywistej rozpiętości lub jawnie potwierdzanej propozycji. Każde SGU pozostaje informacyjne i odseparowane od SGN. `l_eff,Ch` nie jest używane w obliczeniach EC2. Schemat eksportuje się w SVG/PNG; HTML/JSON zachowują nowy moduł i jego wejścia.

Podstawowym źródłem scenariusza SGU jest teraz tryb **Od zbrojenia (odwrotnie)**. Działa tylko dla jawnie potwierdzonego, jednokierunkowego, swobodnie podpartego przęsła z równomiernym obciążeniem. Korzysta z istniejącego obliczenia `M_Rd` i rzeczywistego `l_eff` EC2; wymaga podania kierunku i zbrojenia przęsłowego, ciężaru stałego z flagą jego własnego ciężaru, kategorii Q, `γ_G`, `γ_Q`, `ψ₂`, kombinacji oraz przyjętego załącznika krajowego. Oblicza granicę `p_Ed,lim`, następnie `q_k,lim` i `p_qp`, które przekazuje do wstępnej oceny SGU. Nie dobiera współczynników ani NA samodzielnie. Wiele zmiennych oddziaływań, podpory i schematy spoza zadeklarowanego zakresu pozostają **DO SPRAWDZENIA**. Tryb **Znane obciążenia** zachowuje dotychczasowe bezpośrednie i quasi-stałe dane SGU. Wynik odwrotny jest granicą zginania, nie pełną nośnością ani ogólnym potwierdzeniem bezpieczeństwa; ścinanie, przebicie, zakotwienie i pozostałe kryteria wymagają odrębnej kontroli.

Zrzuty z testów Chromium: [schemat desktop w całości](review/issue-5/interactive-desktop.png) · [SGU desktop](review/issue-5/sgu-desktop.png) · [SGU mobile](review/issue-5/sgu-mobile.png) · [widok mobilny · lewa część](review/issue-5/interactive-mobile.png) · [widok mobilny · prawa część](review/issue-5/interactive-mobile-right.png).

## Uruchamianie testów

Testy jednostkowe wymagają Node.js 20+ i nie mają dodatkowych zależności: `npm test`. Testy porównują kontrolne wartości z [TEST_CASES.json](TEST_CASES.json). Dla testów przeglądarkowych zainstaluj Playwright 1.62.1 (`npm install --no-save playwright@1.62.1`) oraz Chromium (`npx playwright install chromium`), a następnie uruchom `npm run test:browser`. Zmienna `CHROMIUM` pozwala wskazać systemowy plik wykonywalny. Aby odświeżyć zrzuty, uruchom `EC2_SCREENSHOTS=review npm run test:browser`. GitHub Actions automatycznie uruchamia testy jednostkowe i przeglądarkowe.
