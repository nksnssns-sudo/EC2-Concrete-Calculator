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

## Wersja testowa 0.2.0-beta

Samodzielny pakiet do pracy offline: [`release/ec2-concrete-calculator-v0.2.0-beta.zip`](release/ec2-concrete-calculator-v0.2.0-beta.zip). Rozpakuj archiwum i otwórz `index.html`; w archiwum znajduje się `START_HERE.txt` z instrukcją i zakresem wersji testowej. Aplikacja nie używa CDN, backendu ani zewnętrznych usług. ZIP można odtworzyć poleceniem `npm run package:beta` (wymaga systemowego `zip`).

To wydanie służy wyłącznie ocenie i testom. Nie jest zatwierdzonym narzędziem projektowym ani kompletnym sprawdzeniem konstrukcji. Nie weryfikuje automatycznie krajowego załącznika, SGU, pełnej statyki, ścinania, skręcania, stateczności, odporności pożarowej ani kompletnego detalu. Każde założenie i status **DO SPRAWDZENIA** wymagają oceny projektanta.

Wersja 0.2.0-beta dodaje interaktywne wywołki z szablonu v8, rzeczywiste szerokości oparć dla automatycznego `l_eff`, przełączanie trybu ręcznego, jawne założenie `l_s,free = 0,2·l_d` z osobną korektą ręczną oraz informacyjny moduł Chodor. `l_eff,Ch` nie jest używane w obliczeniach EC2. Kliknięcie/aktywacja wywołki w schemacie otwiera odpowiadające pole formularza. Schemat można wyeksportować osobno w SVG/PNG; raport HTML zawiera aktualną wersję schematu.

Zrzuty z testów Chromium: [schemat desktop w całości](review/issue-3/interactive-desktop.png) · [widok mobilny · lewa część](review/issue-3/interactive-mobile.png) · [widok mobilny · prawa część](review/issue-3/interactive-mobile-right.png).

## Uruchamianie testów

Testy jednostkowe wymagają Node.js 20+ i nie mają dodatkowych zależności: `npm test`. Testy porównują kontrolne wartości z [TEST_CASES.json](TEST_CASES.json). Dla testów przeglądarkowych zainstaluj Playwright 1.62.1 (`npm install --no-save playwright@1.62.1`) oraz Chromium (`npx playwright install chromium`), a następnie uruchom `npm run test:browser`. Zmienna `CHROMIUM` pozwala wskazać systemowy plik wykonywalny. Aby odświeżyć zrzuty, uruchom `EC2_SCREENSHOTS=review npm run test:browser`. GitHub Actions automatycznie uruchamia testy jednostkowe i przeglądarkowe.
