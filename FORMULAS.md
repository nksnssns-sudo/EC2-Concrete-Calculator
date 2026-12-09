# Formuły i źródła — EN 1992-1-1:2004

Wewnętrzne jednostki N, mm, MPa; dla pasa 1 m pole w mm²/m, siła N/m, moment N·mm/m. Jeżeli b≠1000 mm, przeliczyć wszystkie wielkości na tę samą szerokość albo ograniczyć pierwszą wersję do pasa 1 m. Nie mieszać kN z N ani kNm z Nmm.

- Aφ=πφ²/4, n=1000/s, As=n*Aφ. n jest gęstością prętów, nie całkowitą liczbą na skończonym odcinku.
- fcd=αcc*fck/γc; fctd=αct*fctk,0.05/γc; fyd=fyk/γs (§3.1, §3.2); dobór parametrów z wybranego załącznika krajowego.
- d=h−cnom−φ/2 tylko dla skrajnej warstwy; w pozostałych przypadkach rzeczywista oś. Zginanie §6.1 i §3.1.7: prostokątny blok η,λ, x=As*fyd/(η*λ*b*fcd), z=d−λ*x/2, MRd=As*fyd*z, przy spełnieniu warunku uplastycznienia stali i założeń przekroju pojedynczo zbrojonego. Sprawdzić odkształcenia, ograniczenia x, klasę betonu, uwzględnić zbrojenie ściskane jeśli wymagane. MRd≠MEd.
- Z momentu M: μ=abs(M)/(b*d²*fcd), ξ=(1−sqrt(1−2μ/η))/λ, x=ξ*d, z=d−λ*x/2, As,M=abs(M)/(z*fyd). Dla dodatniego momentu rozciąganie dołem, ujemnego górą. W przypadku dwóch średnic sprawdzić rzeczywiste położenie osi; jawnie podać przyjęte uproszczenie d. Sprawdzić dziedzinę pierwiastka i odkształcenia; nie zwracać wyników dla modelu nieważnego. Do naprężeń przy obciążeniu mniejszym od MRd stosować uzasadniony model/ramię sił; z wyznaczonego bloku dla wymaganego As nie udawać dokładnej analizy sprężystej istniejącego przekroju.
- As,min=max(0.26*fctm/fyk*bt*d,0.0013*bt*d) §9.2.1.1(1), z zastosowaniem §9.3.1.1. Ustalić zakres stosowania (główne zbrojenie rozciągane, wyjątki) i nie stosować bez uzasadnienia do każdego pręta. Dla przykładu B przyjęto konserwatywnie d_max=211 mm dla As,min oraz d=210 mm dla As,M.
- §9.3.1.2(1): na podporę płyty swobodnie podpartej doprowadzić i zakotwić co najmniej połowę obliczeniowego zbrojenia przęsłowego. Zastąpienie As,req przez As,prov jest założeniem przy wystarczającej nośności. §9.3.1.2(2): nieuwzględnione częściowe zamocowanie, co najmniej 25% maksymalnego momentu przęsłowego (na podporze skrajnej można zmniejszyć do 15%); zasięg co najmniej 0.2 długości sąsiedniego przęsła. §9.3.1.4: detal swobodnej krawędzi — zbrojenie podłużne i poprzeczne; Chodor rys.5 nie jest normą.
- ΔAs=max(0,As,req−As,istn), s,dod,max=1000*Aφ,dod/ΔAs; s,dod=s,podst, s,wyn=s,podst/2 dla pojedynczego pręta w środku każdego rozstawu. Sprawdzić As,prov>=As,req, prześwit (§8.2) oraz maksymalny rozstaw (§9.3.1.1).
- A: Fref=As,req*fyd (umowna siła, nie wynik statyki). B góra: F=M/z przy przyjętym modelu, sprawdzić wpływ N/V i właściwe przekroje. B dół: F=|VEd|*al/z+NEd, §9.2.1.4(2), (9.3), z §9.3.1.1(4) i §9.2.1.3 dla przesunięcia; przy braku zbrojenia na ścinanie al=d w zakresie stosowania. Przyjąć dodatni N jako rozciąganie, zweryfikować przypadki ściskania i znaków. Vref=4*Mref/leff wyłącznie dla jawnie przyjętego schematu swobodnie podpartego jednoprzęsłowego przy równomiernym obciążeniu.
- Jeden typ pręta: F1=F/n, σ=F1/Aφ. Różne średnice: σ=F/As,prov oraz F1,i=σ*Aφ,i przy zgodnym założeniu jednakowych naprężeń, inaczej analiza zgodności odkształceń. Wyświetlić sumę n_i*F1,i=F. σ<=fyd, bez obcinania wartości.
- fbd=2.25*η1*η2*fctd (§8.4.2, (8.2)); η1 zależy od warunków przyczepności, η2 od średnicy. lb,rqd=φ/4*σ/fbd (§8.4.3(2), (8.3)); dla prętów rozciąganych lb,min=max(0.3*lb,rqd,10φ,100 mm) (§8.4.4, (8.6)); lb,obl=α1*α2*α3*α4*α5*lb,rqd, lbd=max(lb,obl,lb,min) (§8.4.4, (8.4)). Zweryfikować tab. 8.2, ograniczenie iloczynu współczynników i przypadki zagięć/ściskania. Zaokrąglić w górę, potem opcjonalnie max długości dla wspólnego detalu; większa średnica decyduje tylko przy jednakowych pozostałych warunkach.
- §8.3: średnice gięcia, sprawdzenie zniszczenia betonu w miejscu zagięcia. §8.4: rzeczywisty początek i długość zakotwienia wzdłuż osi, przekazanie sił. Nie utożsamiać długości prostej i długości z hakiem. Brak danych => DO SPRAWDZENIA.

## Źródła do weryfikacji
- https://www.phd.eng.br/wp-content/uploads/2015/12/en.1992.1.1.2004.pdf
- https://www.romatrestrutture.eu/wp-content/uploads/2018/02/EN1992-1-1_2004.pdf
- https://usingeurocodes.com/en/eurocode-2-1-1/Detailing/basic-anchorage-length
- https://chodor-projekt.net/encyclopedia/plyty-zelbetowe/ (rys.5, interpretacja projektowa, nie wymóg normowy)
- EXAMPLE.svg (wcześniejszy przykład edukacyjny, nie wzorzec nieomylny).
