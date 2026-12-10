const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { defaults } = require('../src/core');

async function run() {
  const out = process.env.EC2_SCREENSHOTS || await fs.mkdtemp(path.join(os.tmpdir(), 'ec2-browser-'));
  await fs.mkdir(out,{recursive:true});
  let executablePath=process.env.CHROMIUM;
  if(!executablePath) for(const candidate of ['/usr/bin/chromium','/usr/bin/chromium-browser']) {
    try { await fs.access(candidate); executablePath=candidate; break; } catch {}
  }
  const browser = await chromium.launch({...(executablePath?{executablePath}:{}),args:['--no-sandbox']});
  const files = ['/index.html','/style.css','/src/core.js','/src/reverse-load.js','/src/deflection.js','/src/deflection-adapter.js','/src/drawing.js','/src/report.js','/src/template.js','/src/ui.js'];
  const server = http.createServer(async (req,res) => {
    if (!files.includes(req.url)) { res.writeHead(404).end(); return; }
    const ext = path.extname(req.url);
    const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript'};
    res.writeHead(200,{'Content-Type':types[ext]+'; charset=utf-8'});
    res.end(await fs.readFile('.'+req.url));
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  try {
    const context = await browser.newContext({acceptDownloads:true, viewport:{width:1150,height:850}});
    const allowedOrigins=new Set([origin]);
    await context.route('**/*', route => [...allowedOrigins].some(base=>route.request().url().startsWith(base+'/')) ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)));
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin+'/index.html');
    assert.equal(await page.getByLabel('Tryb główny SGU').inputValue(),'reverse','reverse-load mode is the primary default');
    const geometryNumbers=page.locator('details').filter({hasText:'Geometria i zbrojenie istniejące'}).locator('.numbered-field .field-number');
    assert.equal(await geometryNumbers.count(),33,'geometry and existing reinforcement inputs are numbered');
    assert.deepEqual(await geometryNumbers.allTextContents(),Array.from({length:33},(_,i)=>String(i+1)),'geometry input numbering is sequential');
    const fixture = {...structuredClone(defaults), reverseLoad:{...structuredClone(defaults.reverseLoad),mode:'known'}, edges:['free'], leffMode:'manual', freeModel:true, sameStress:true, simple:true,
      partial:true, spanAreaProxy:true, noShearSteel:true, useBlockZ:true, Mspan:32.55,V:32.55,N:0,
      dTop:210,dMin:211,zBottom:201.62408681331092,leff:4000};
    fixture.ringWidth=250; fixture.ringHeight=300; fixture.wall=300; fixture.wallOffset=-25; fixture.stirrupDiameter=8;
    fixture.ln=3760; fixture.lGeom=3760; fixture.freeLd=4000;
    fixture.Msupport=0; fixture.FsupportBottom=100;
    const down={shape:'bend90',direction:'down',startOffset:40,centerY:80,straight:90,tail:60,mandrel:80,ab:50,forceAtBend:10};
    fixture.geometry.free.bottom.basic={...down};
    fixture.geometry.free.top.basic={shape:'straight',startOffset:40,centerY:40,straight:150};
    fixture.geometry.free.top.added={shape:'straight',startOffset:40,centerY:50,straight:150};
    fixture.geometry.support.bottom.basic={...down,direction:'up',centerY:220};
    fixture.geometry.support.top.basic={shape:'straight',startOffset:40,centerY:40,straight:150};
    async function importData(input) {
      await page.locator('#load').setInputFiles({name:'input.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify({version:1,input}))});
      try { await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('Dane wczytane')); }
      catch { throw new Error('JSON import failed: '+await page.locator('#message').innerText()); }
      await page.getByRole('button',{name:'Oblicz',exact:true}).click();
      try { await page.locator('#results h2').waitFor(); }
      catch { throw new Error('Calculation failed after JSON import: '+await page.locator('#message').innerText()); }
    }
    const downloaded = async id => {
      const promise=page.waitForEvent('download');
      await page.locator('#'+id).click();
      const item=await promise;
      assert.equal(await item.failure(),null);
      return fs.readFile(await item.path());
    };
    const legacy={...structuredClone(fixture)};
    for (const key of ['leffMode','bearing1','bearing2','lx','ly','plateWork','lGeom','freeLd','freeExtension','reverseLoad']) delete legacy[key];
    await importData(legacy);
    assert.equal(await page.getByLabel('Sposób wyznaczenia rozpiętości efektywnej l_eff').inputValue(),'manual','legacy JSON preserves its explicitly saved l_eff as manual');
    assert.equal(await page.getByLabel('Tryb główny SGU').inputValue(),'known','legacy JSON retains the known-load Stage-A path');
    assert.equal(await page.getByLabel('Grubość płyty h [mm]').inputValue(),String(fixture.h));
    await importData({...structuredClone(fixture),dTop:null,dMin:null,zBottom:null});
    assert.equal(await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').inputValue(),'auto','legacy null axis defaults to automatic derivation');
    assert.match(await page.locator('#top-field-2').textContent(),/y_g.*29 mm/);
    assert.match(await page.locator('#top-field-3').textContent(),/d_g.*211 mm/);
    assert.match(await page.locator('#bottom-field-3').textContent(),/d_d.*209 mm/);
    assert.match(await page.locator('#top-field-4').textContent(),/125,664.*mm²\/m/);
    assert.match(await page.locator('#bottom-field-4').textContent(),/565,487.*mm²\/m/);
    await page.getByLabel('Otulina nominalna płyty c_nom [mm]').fill('30');
    await page.getByLabel('Otulina nominalna płyty c_nom [mm]').dispatchEvent('input');
    assert.match(await page.locator('#top-field-2').textContent(),/34 mm/,'auto axis updates on cover edit');
    assert.match(await page.locator('#top-field-3').textContent(),/206 mm/,'effective depth follows the auto axis');
    await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').selectOption('manual');
    const topAxisInput=page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]');
    assert.equal(await topAxisInput.evaluate(el=>el.closest('label').hidden),false);
    await topAxisInput.fill('35'); await topAxisInput.dispatchEvent('input');
    await page.getByLabel('Otulina nominalna płyty c_nom [mm]').fill('31');
    await page.getByLabel('Otulina nominalna płyty c_nom [mm]').dispatchEvent('input');
    assert.match(await page.locator('#top-field-2').textContent(),/35 \(dana ręczna\)/,'manual axis stays fixed when cover changes');
    await page.getByRole('button',{name:'Przywróć oś górną automatyczną'}).click();
    assert.equal(await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').inputValue(),'auto');
    assert.equal(await topAxisInput.evaluate(el=>el.closest('label').hidden),true);
    assert.match(await page.locator('#top-field-2').textContent(),/35 mm/,'reset-to-auto restores current cover-derived axis');
    const directionalFixture={...structuredClone(fixture),direction:'X',ln:4100,bearing1:200,bearing2:200,leff:4300,leffMode:'manual'};
    await importData(directionalFixture);
    const directionSelect=page.locator('#fields > details').first().locator('select').nth(1);
    await directionSelect.selectOption('Y');
    assert.equal(await page.getByLabel('Rozpiętość w świetle między podporami l_n [mm]').inputValue(),'','first visit to Y requires its own span data');
    await page.getByLabel('Rozpiętość w świetle między podporami l_n [mm]').fill('3200');
    await page.getByLabel('Rozpiętość w świetle między podporami l_n [mm]').dispatchEvent('input');
    for (const [label,value] of [['Góra warstwa zbrojenia · średnica pręta [mm]','8'],['Góra warstwa zbrojenia · rozstaw prętów [mm]','400'],['Dół warstwa zbrojenia · średnica pręta [mm]','12'],['Dół warstwa zbrojenia · rozstaw prętów [mm]','200']]) {
      await page.getByLabel(label).fill(value);
      await page.getByLabel(label).dispatchEvent('input');
    }
    await page.getByLabel('Góra warstwa zbrojenia · pręty dochodzą do przekroju zakotwienia').check();
    await page.getByLabel('Dół warstwa zbrojenia · pręty dochodzą do przekroju zakotwienia').check();
    await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').selectOption('manual');
    await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').fill('42');
    await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').dispatchEvent('input');
    const directionalJson=JSON.parse(await downloaded('save'));
    assert.equal(directionalJson.input.directionData.X.ln,4100,'JSON retains X data');
    assert.equal(directionalJson.input.directionData.Y.ln,3200,'JSON retains Y data');
    await importData(directionalJson.input);
    await directionSelect.selectOption('X');
    assert.equal(await page.getByLabel('Rozpiętość w świetle między podporami l_n [mm]').inputValue(),'4100','switching back restores X instead of reusing Y');
    assert.equal(await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').inputValue(),'auto','X keeps its own automatic axis mode');
    await directionSelect.selectOption('Y');
    assert.equal(await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').inputValue(),'manual','Y restores its independent manual axis mode');
    assert.equal(await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').inputValue(),'42','Y restores its actual axis value');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#top-field-3').textContent(),/d_g = h − y_g = 240 − 42 = 198 mm/,'restored Y axis drives the recalculated dependent depth');
    await directionSelect.selectOption('X');
    assert.equal(await page.locator('#results').isHidden(),true,'changing direction hides the previous direction result atomically');
    assert.equal(await page.locator('#stageb-result').textContent(),'','direction change clears Stage B');
    assert.match(await page.locator('#top-field-3').textContent(),/d_g = h − y_g = 240 − 29 = 211 mm/,'X preview returns to its own derived axis/depth');
    await importData(fixture);
    const reactivePopupEvent=page.waitForEvent('popup');
    await page.locator('#details').click();
    const reactivePopup=await reactivePopupEvent;
    await reactivePopup.locator('#r2').waitFor();
    await page.getByLabel('Grubość płyty h [mm]').fill('250');
    await page.getByLabel('Grubość płyty h [mm]').dispatchEvent('input');
    assert.equal(await page.locator('#results').isHidden(),true,'geometry edits invalidate the submitted result instead of retaining a stale PASS');
    assert.equal(await page.locator('#reverse-load-result').textContent(),'','reverse load is cleared with its SGN basis');
    assert.equal(await page.locator('#stageb-result').textContent(),'','Stage B is cleared with its SGU/SGN basis');
    assert.match(await page.locator('#sgu-result').textContent(),/Dane zmienione/,'SGU is marked stale until recomputation');
    assert.match(await reactivePopup.locator('body').innerText(),/Oblicz ponownie po zmianie danych/,'open report is replaced with an invalidation notice');
    assert.match(await page.locator('#top-field-3').textContent(),/250 − 29 = 221 mm/,'SVG preview updates from the new canonical input');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.equal(await page.locator('#results').isHidden(),false);
    assert.match(await reactivePopup.locator('main').innerText(),/250.*29.*221/,'open report refreshes from the same recalculated state');
    await page.getByLabel('Góra warstwa zbrojenia · sposób wyznaczenia osi').selectOption('manual');
    await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').fill('33');
    await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').dispatchEvent('input');
    await page.locator('#top-field-2').click();
    await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').fill('35');
    await page.getByLabel('Góra warstwa zbrojenia · ręczna oś od najbliższego lica [mm]').dispatchEvent('input');
    assert.match(await page.locator('#top-field-2').textContent(),/35 \(dana ręczna\)/,'SVG callout edit is reflected through the canonical manual axis');
    assert.match(await page.locator('#top-field-3').textContent(),/250 − 35 = 215 mm/,'manual axis change updates effective depth in the same preview');
    assert.equal(await page.locator('#results').isHidden(),true,'manual geometry edit invalidates all dependent submitted outputs');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    const reactiveExport=(await downloaded('html')).toString();
    assert.match(reactiveExport,/d_g = h − y_g/);
    assert.match(reactiveExport,/250.*35.*215/,'report export uses the current manual geometry result');
    await reactivePopup.close();
    await importData(fixture);
    await page.locator('#support-anchor-field-1').click();
    assert.equal(await page.locator('#fields details.sub').filter({hasText:'B · pręty górne'}).evaluate(node=>node.open),true,
      'the right SVG anchorage callout opens the B geometry group');
    assert.equal(await page.locator('#upper-extension-dimension').evaluate(node=>getComputedStyle(node).display),'none','inactive B edge has no stale extension dimension');
    assert.notEqual(await page.locator('#reference-section path[stroke="#b9650a"]').evaluate(node=>getComputedStyle(node).display),'none',
      'reference reinforcement remains visible as an illustrative element');
    assert.match(await page.locator('#interactive-diagram').innerText(),/pręty referencyjne są ilustracyjne/);
    assert.equal(await page.locator('#reference-section #wall-geometry').getAttribute('x'),'1010');
    assert.equal(await page.locator('#reference-section #wall-geometry').getAttribute('width'),'120');
    assert.equal(await page.locator('#reference-section #ring-left').getAttribute('height'),'120');
    assert.equal(await page.locator('#reference-section #slab-section').getAttribute('height'),'96');
    for (const [height,offset,x] of [['160','-25','1010'],['300','0','1020'],['400','25','1030']]) {
      await page.getByLabel('Grubość płyty h [mm]').fill(height);
      await page.getByLabel('Grubość płyty h [mm]').dispatchEvent('input');
      await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').fill(offset);
      await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').dispatchEvent('input');
      assert.equal(await page.locator('#reference-section #slab-section').getAttribute('height'),String(Number(height)*.4));
      assert.equal(await page.locator('#reference-section #wall-geometry').getAttribute('x'),x);
    }
    assert.match(await page.locator('#interactive-diagram').innerText(),/nie w skali/);
    const partialGeometry={...structuredClone(fixture),ringHeight:null,wall:null,wallOffset:null,stirrupDiameter:null,lGeom:null};
    await importData(partialGeometry);
    for (const selector of ['#ring-left','#wall-geometry'])
      assert.notEqual(await page.locator('#reference-section '+selector).evaluate(node=>getComputedStyle(node).display),'none',`${selector} remains visible with partial geometry`);
    for (const [selector,expected] of [['#ring-field-2','h_w = brak danych'],['#wall-field-1','b ściany = brak danych'],
      ['#stirrups-field-1','Ø strzemion = brak danych'],['#geometric-length','l_geom = 3760 mm']])
      assert.match(await page.locator(selector).textContent(),new RegExp(expected.replace(/[.*+?^${}()|[\\]\\]/g,'\\$&')));
    assert.notEqual(await page.locator('#reference-section path[stroke="#b9650a"]').evaluate(node=>getComputedStyle(node).display),'none');
    assert.ok(await page.locator('#drawing svg [data-section-reinforcement="top"]').count()>0,'report drawing retains top reinforcement with missing optional geometry');
    assert.ok(await page.locator('#drawing svg [data-section-reinforcement="bottom"]').count()>0,'report drawing retains bottom reinforcement with missing optional geometry');
    assert.match(await page.locator('#drawing svg').evaluate(svg=>svg.textContent),/l_geom = 3760 mm/,'report drawing derives l_geom from l_n without suppressing the section');
    const partialReportEvent=page.waitForEvent('popup');
    await page.locator('#details').click();
    const partialReport=await partialReportEvent;
    assert.ok(await partialReport.locator('#r5 svg [data-section-reinforcement="top"]').count()>0,'exported report uses the same top-reinforcement drawing');
    assert.ok(await partialReport.locator('#r5 svg [data-section-reinforcement="bottom"]').count()>0,'exported report uses the same bottom-reinforcement drawing');
    assert.match(await partialReport.locator('#r5 svg').evaluate(svg=>svg.textContent),/l_geom = 3760 mm/);
    await partialReport.close();
    await importData(fixture);
    await importData(fixture);
    const supportedPreview={...structuredClone(fixture),edges:['support'],leffMode:'manual',leff:5000,extensionMode:'manual',extension:700,lGeom:800,
      simple:true,partial:true,wall:250,wallOffset:200,bearing1:240,bearing2:50};
    await importData(supportedPreview);
      assert.equal(await page.getByLabel('Ręczny zasięg zakotwienia B od lica podpory [mm]').evaluate(el=>el.closest('label').hidden),false,
      'manual adopted extension remains an editable value');
    assert.match(await page.locator('#extension-field-1').textContent(),/0,2 × 5000 = 1000 mm/);
    assert.match(await page.locator('#upper-extension-dimension').textContent(),/lₛ,przyjęte = 700 mm/);
    await page.getByLabel('Ręczny zasięg zakotwienia B od lica podpory [mm]').fill('');
    await page.getByLabel('Ręczny zasięg zakotwienia B od lica podpory [mm]').dispatchEvent('input');
    assert.equal(await page.locator('#upper-extension-dimension').evaluate(node=>getComputedStyle(node).display),'none','empty adopted extension clears the dimension instead of retaining 700 mm');
    assert.equal(await page.locator('#diagram-svg').isDisabled(),false,'valid incomplete data may export a current SVG with its review status');
    const derivedSupport={...structuredClone(fixture),edges:['support'],simple:true,leffMode:'auto',ln:4000,bearing1:250,bearing2:250,
      bearing2Mode:'auto-overlap',secondSupportConfirmed:true,otherSupport:40,h:160,dTop:null,dMin:null,zBottom:null,ringWidth:250,wall:250,wallOffset:200};
    await importData(derivedSupport);
    assert.equal(await page.getByLabel('Sposób wyznaczenia szerokości drugiego oparcia t₂').inputValue(),'auto-overlap');
    const manualT2State=await page.getByLabel('Szerokość drugiego oparcia t₂ (ściana/wieniec) [mm]').evaluate(el=>({hidden:el.hidden,parentHidden:el.closest('label')?.hidden,display:getComputedStyle(el.closest('label')).display}));
    assert.equal(manualT2State.parentHidden,true,'auto mode does not request redundant manual t2 input: '+JSON.stringify(manualT2State));
    assert.equal(await page.getByLabel('Ręczny zasięg zakotwienia B od lica podpory [mm]').evaluate(el=>el.closest('label').hidden),true,
      'proposal mode does not invite a second manual extension entry');
    assert.equal(await page.getByLabel('Legacy: szerokość drugiego oparcia dla pozostałych obliczeń [mm]').inputValue(),'40');
    const legacyRoundTrip=JSON.parse((await downloaded('save')).toString());
    assert.equal(legacyRoundTrip.input.otherSupport,40,'unused legacy geometry is preserved through JSON export');
    assert.match(await page.locator('#span-formula').textContent(),/t₂ = b_overlap.*50 mm/);
    assert.match(await page.locator('#span-formula text:nth-of-type(2)').textContent(),/a₁ = min\(h\/2; t₁\/2\).*80 mm/);
    assert.match(await page.locator('#span-formula text:nth-of-type(3)').textContent(),/a₂ = min\(h\/2; t₂\/2\).*25 mm/);
    assert.match(await page.locator('#span-formula text:nth-of-type(4)').textContent(),/l_eff,auto.*4105 mm/);
    assert.match(await page.locator('text[x="44"][y="1178"]').textContent(),/SPEŁNIA/,'span footnote reflects the current core support status');
    assert.match(await page.locator('#extension-field-2').textContent(),/Propozycja = 830 mm · do potwierdzenia/);
    await importData({...structuredClone(derivedSupport),bearing2Mode:'manual',bearing2:250});
    assert.match(await page.locator('#span-formula text:nth-of-type(3)').textContent(),/sprzeczna; składnik nieprzyjęty/,'conflicting manual t2 is withheld from core span components');
    assert.match(await page.locator('#span-formula text:nth-of-type(4)').textContent(),/brak danych/,'conflicting t2 does not produce a displayed automatic span');
    await importData(derivedSupport);
    await importData({...structuredClone(derivedSupport),wallOffset:250});
    const zeroOverlapLabel=await page.locator('#span-formula text:nth-of-type(1)').textContent();
    assert.match(zeroOverlapLabel,/b_overlap.*0 mm.*NIE SPEŁNIA.*t₂ nieprzyjęte/,'zero auto-overlap is shown as failed geometry, not an adopted t2');
    assert.doesNotMatch(zeroOverlapLabel,/t₂ = b_overlap/,'a checked confirmation cannot adopt zero-width support');
    await importData(derivedSupport);
    await page.getByRole('button',{name:'Potwierdź propozycję zasięgu B'}).click();
    assert.match(await page.locator('#extension-field-2').textContent(),/Propozycja = 830 mm · potwierdzona/);
    assert.match(await page.locator('#span-effective-field-1').textContent(),/l_eff,auto wg §5\.3\.2\.2 = 4105 mm/);
    const manualLeffInput=page.getByLabel('Ręczna rozpiętość efektywna między podporami l_eff [mm]');
    assert.equal(await manualLeffInput.evaluate(el=>el.closest('label').hidden),true,'auto l_eff does not show a blank manual field');
    await page.getByLabel('Sposób wyznaczenia rozpiętości efektywnej l_eff').selectOption('manual');
    assert.equal(await manualLeffInput.evaluate(el=>el.closest('label').hidden),false,'manual l_eff is explicit and editable in manual mode');
    await manualLeffInput.fill('4104'); await manualLeffInput.dispatchEvent('input');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#span-effective-field-2').textContent(),/l_eff ręczne, przyjęte = 4104 mm/);
    await page.getByRole('button',{name:'Przywróć l_eff automatyczne'}).click();
    assert.equal(await page.getByLabel('Sposób wyznaczenia rozpiętości efektywnej l_eff').inputValue(),'auto','reset explicitly restores the auto source');
    assert.equal(await manualLeffInput.evaluate(el=>el.closest('label').hidden),true);
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').fill('0');
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').dispatchEvent('input');
    assert.match(await page.locator('#extension-field-2').textContent(),/Propozycja = 840 mm · do potwierdzenia/,'changed span invalidates stale proposal confirmation');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#span-formula').textContent(),/250 mm/,'derived formula updates when a geometry source changes');
    await importData(fixture);
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').fill('0');
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').dispatchEvent('input');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.equal(await page.locator('#reference-section #wall-geometry').getAttribute('x'),'1020');
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').fill('25');
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').dispatchEvent('input');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.equal(await page.locator('#reference-section #wall-geometry').getAttribute('x'),'1030');
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').fill('-25');
    await page.getByLabel('Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]').dispatchEvent('input');
    const geometricLength=page.getByLabel('Odległość geometryczna l_geom = l_n (wyznaczana automatycznie) [mm]');
    assert.equal(await geometricLength.inputValue(),'3760');
    assert.equal(await geometricLength.isEditable(),false,'l_geom is derived from l_n and is not manually editable');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#interactive-diagram').innerText(),/l_geom = 3760 mm/);
    await page.locator('#free-upper-extension-dimension').click();
    assert.equal(await page.getByLabel('Długość obliczeniowa przy krawędzi swobodnej l_d [mm]').inputValue(),'4000');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#interactive-diagram').innerText(),/lₛ,free,przyj = 800 mm/);
    assert.match(await page.locator('text[x="44"][y="1203"]').textContent(),/0,2 × 4000 = 800 mm/,'SVG footnote renders core-provided free-edge assumption');
    const ec2BeforeChodor=(await page.locator('#summary').innerText()).split('\nSGU —')[0];
    await page.locator('#fields details').filter({hasText:'Plan płyty — Chodor'}).locator('summary').click();
    await page.getByLabel('lₓ — wymiar X dla Chodora [mm]').fill('6000');
    await page.getByLabel('lᵧ — wymiar Y dla Chodora [mm]').fill('4000');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#interactive-diagram').innerText(),/3512 mm/);
    assert.equal((await page.locator('#summary').innerText()).split('\nSGU —')[0],ec2BeforeChodor,'Chodor inputs do not change SGN results');
    await page.getByLabel('Schemat płyty').selectOption('corners');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.equal(await page.locator('#plan-corner-supports circle').count(),4);
    await page.getByLabel('Schemat płyty').selectOption('one-way');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#interactive-diagram').innerText(),/NIE DOTYCZY/);
    await page.getByLabel('Schemat płyty').selectOption('perimeter');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    await page.locator('#plate-plan-chodor text[y="263"]').click();
    assert.equal(await page.getByLabel('Schemat płyty').inputValue(),'corners','the corner option is selectable in the SVG');
    await page.getByLabel('Schemat płyty').selectOption('perimeter');
    assert.ok(await page.locator('#interactive-diagram svg').count());
    assert.ok(await page.locator('#sgu-foreign-object').evaluate(node=>node.compareDocumentPosition(node.ownerSVGElement.querySelector('#previous-section-v6')) & Node.DOCUMENT_POSITION_FOLLOWING),
      'collapsible SGU panel is in the SVG between Chodor plan and edge section');
    await page.locator('#sgu-details summary').click();
    await page.locator('#sgu-pqp').fill('8');
    await page.locator('#sgu-phi').fill('2');
    await page.locator('#sgu-llim').fill('4000');
    await page.locator('#sgu-llim-reason').fill('rzeczywista rozpiętość w kierunku pracy');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#sgu-result').innerText(),/w_I = .*1,331232/);
    assert.match(await page.locator('#sgu-result').innerText(),/w_lim,250 = 16 mm/);
    assert.match(await page.locator('#sgu-result').innerText(),/DO SPRAWDZENIA/);
    assert.match(await page.locator('#sgu-result').innerText(),/Etap B: DO SPRAWDZENIA/);
    await page.locator('#sgu-load-mode').selectOption('combination');
    await page.locator('#sgu-gk').fill('5');
    await page.locator('#sgu-g-includes-sw').selectOption('yes');
    await page.locator('#sgu-q1').fill('4');
    await page.locator('#sgu-psi1').fill('0.5');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#sgu-result').innerText(),/p_qp = g_k \+ Σ\(ψ₂,i q_k,i\) = 7 kN\/m²/);
    await page.locator('#sgu-load-mode').selectOption('direct');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    const sguIso=await page.locator('#summary tbody').innerText();
    assert.ok(sguIso.length>0,'SGN output remains available after SGU calculation');
    await page.locator('#interactive-diagram svg').screenshot({path:path.join(out,'interactive-desktop.png')});
    await page.locator('#sgu-panel').screenshot({path:path.join(out,'sgu-desktop.png')});
    const diagramSvg=await downloaded('diagram-svg');
    assert.match(diagramSvg.toString(),/<svg[^>]+viewBox="0 0 1200 2212"/);
    assert.match(diagramSvg.toString(),/SGU — wstępna ocena ugięcia płyty/);
    const diagramPng=await downloaded('diagram-png');
    assert.equal(diagramPng.subarray(1,4).toString(),'PNG');
    assert.equal(diagramPng.readUInt32BE(16),1200);
    assert.equal(diagramPng.readUInt32BE(20),2212);
    await fs.writeFile(path.join(out,'interactive-export.png'),diagramPng);
    await page.locator('#stirrups-field-1').click();
    assert.match(await page.locator('#message').innerText(),/Otworzono podpisane pole/);
    await page.getByLabel('Średnica strzemion stirrupDiameter [mm]').fill('10');
    await page.getByLabel('Średnica strzemion stirrupDiameter [mm]').dispatchEvent('input');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#interactive-diagram').innerText(),/Ø strzemion = 10 mm/);
    await page.setViewportSize({width:390,height:844});
    await page.locator('#interactive').evaluate(node=>{window.scrollTo(0,node.offsetTop);const diagram=node.querySelector('#interactive-diagram');diagram.scrollTop=0;diagram.scrollLeft=0});
    await page.screenshot({path:path.join(out,'interactive-mobile.png')});
    await page.locator('#sgu-panel').screenshot({path:path.join(out,'sgu-mobile.png')});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    const pan=await page.locator('#interactive-diagram').evaluate(node=>{node.scrollLeft=node.scrollWidth;return node.scrollLeft});
    assert.ok(pan>0,'mobile SVG can pan horizontally without widening the page');
    await page.screenshot({path:path.join(out,'interactive-mobile-right.png')});
    assert.match(await page.locator('#summary').innerText(),/360/);
    const freeLayout=await page.locator('#drawing svg').evaluate(svg=>{
      const box=selector=>svg.querySelector(selector).getBBox();
      const foot=box('[data-label="section-footnote-free"]'),heading=box('[data-label="plan-title-free-top"]');
      return {clearance:heading.y-(foot.y+foot.height),routes:[...svg.querySelectorAll('[data-section-route="free"]')].map(path=>path.getAttribute('data-start-x')),
        basic:[...svg.querySelectorAll('[data-plan-type="basic"][data-edge="free"][data-layer="top"]')].map(bar=>Number(bar.getAttribute('data-position-mm'))),
        added:[...svg.querySelectorAll('[data-plan-type="added"][data-edge="free"][data-layer="top"]')].map(bar=>Number(bar.getAttribute('data-position-mm')))};
    });
    assert.ok(freeLayout.clearance>=10,'section footnote must clear the following plan heading');
    assert.ok(freeLayout.routes.includes('40'),'section draws anchorage at the calculated start coordinate');
    assert.deepEqual(freeLayout.basic,[0,400,800]);
    assert.deepEqual(freeLayout.added,[200,600]);
    await page.locator('#drawing svg').screenshot({path:path.join(out,'free-edge.png')});
    const popupEvent = page.waitForEvent('popup');
    await page.locator('#details').click();
    const popup = await popupEvent;
    await popup.locator('math').first().waitFor();
    assert.match(await popup.locator('main').innerText(),/l_b,rqd/);
    const tocOrder=()=>popup.locator('#r7 > ul > li > a').evaluateAll(anchors=>anchors.map(a=>a.textContent.trim().split(' ')[0]));
    assert.deepEqual(await tocOrder(),['1','2','SGU','3','5','6','7','8']);
    assert.ok(await popup.locator('#r7 a[href="#rsgu.3"]').count()>0,'SGU operations have nested clickable table-of-contents links');
    assert.ok(await popup.locator('#r7 a[href="#r2.1"]').count()>0,'common report operations are linked');
    const toc = popup.getByRole('link',{name:'3 Krawędź swobodna'});
    await toc.click();
    assert.ok(await popup.locator('#r3').isVisible());
    const exportedHtml=(await downloaded('html')).toString();
    assert.match(exportedHtml,/<math/);
    assert.match(exportedHtml,/Schemat wywołań v8/);
    assert.ok(exportedHtml.includes('https://usingeurocodes.com/'));
    assert.match(exportedHtml,/SGU — wstępna ocena ugięcia płyty/);
    assert.match(exportedHtml,/href="https:\/\/www\.romatrestrutture\.eu/);
    const tocHtml=exportedHtml.slice(exportedHtml.indexOf('<section id="r7"'),exportedHtml.indexOf('<section id="r8"'));
    assert.deepEqual([...tocHtml.matchAll(/<li><a href="#r([1-8])">/g)].map(match=>Number(match[1])),[1,2,3,5,6,7,8]);
    const freeSvg=(await downloaded('svg')).toString();
    assert.match(freeSvg,/xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.match(freeSvg,/data-shape="bend90" data-edge="free"/);
    assert.match(freeSvg,/data-sweep="1"/);
    const png=await downloaded('png');
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),1080);
    assert.ok(png.readUInt32BE(20)>2000);
    const json=JSON.parse(await downloaded('save'));
    assert.equal(json.input.sgu.pqp,8);
    assert.equal(json.input.sgu.phi,2);
    assert.equal(json.input.Mspan,32.55);
    assert.equal(json.input.FsupportBottom,100);
    assert.equal(json.input.T,null);
    assert.equal(json.input.N,0);
    await importData({...json.input,edges:['support']});
    assert.match(await page.locator('#summary').innerText(),/120/);
    assert.match(await popup.locator('main').innerText(),/4 Podpora skrajna/);
    assert.deepEqual(await tocOrder(),['1','2','SGU','4','5','6','7','8']);
    const supportLayout=await page.locator('#drawing svg').evaluate(svg=>{
      const foot=svg.querySelector('[data-label="section-footnote-support"]').getBBox();
      const heading=svg.querySelector('[data-label="plan-title-support-top"]').getBBox();
      return heading.y-(foot.y+foot.height);
    });
    assert.ok(supportLayout>=10,'supported section footnote must clear the next heading');
    const supportSvg=(await downloaded('svg')).toString();
    assert.match(supportSvg,/data-shape="bend90" data-edge="support"/);
    assert.match(supportSvg,/data-sweep="1"/);
    assert.match(supportSvg,/zakres \[-25; 275\] mm/);
    assert.match(supportSvg,/EN 1992-1-1:2004/);
    assert.match(supportSvg,/oś automatyczna od góry = 209 mm/);
    assert.ok(supportSvg.includes('l_dost = 222,26 mm'));
    await page.locator('#drawing svg').screenshot({path:path.join(out,'supported-edge.png')});
    const overload={...structuredClone(json.input),edges:['support'],Mspan:60,Msupport:0};
    await importData(overload);
    assert.match(await page.locator('#summary').innerText(),/NIE SPEŁNIA/,'span resistance failure is visible in the browser report');
    assert.match(await popup.locator('main').innerText(),/M_Rd ≥ M_Ed,max/);
    const positiveMoment={...structuredClone(json.input),edges:['support'],Mspan:30,Msupport:10,FsupportBottom:null};
    await importData(positiveMoment);
    assert.match(await popup.locator('main').innerText(),/Podaj F_Ed,całk z uzasadnionego modelu/);
    positiveMoment.FsupportBottom=40;
    await importData(positiveMoment);
    assert.match(await popup.locator('main').innerText(),/40000/,'explicit total force is shown in calculation operations');
    await importData(json.input);
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await page.getByLabel('Grubość płyty h [mm]').fill('30');
    assert.equal(await page.locator('#results').isVisible(),false);
    assert.equal(await page.locator('#diagram-svg').isDisabled(),true,'invalid input blocks diagram export');
    assert.match(await popup.locator('body').innerText(),/Oblicz ponownie/);
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#message').innerText(),/otulin/);
    const incomplete={...structuredClone(json.input),edges:['support']};
    incomplete.geometry.support.bottom.basic.centerY=null;
    await importData(incomplete);
    const incompleteSvg=(await downloaded('svg')).toString();
    assert.match(incompleteSvg,/Brak kompletnych danych trasy — nie narysowano ścieżki/);
    assert.doesNotMatch(incompleteSvg,/<path data-shape="bend90" data-edge="support"/);
    const failed={...structuredClone(json.input),edges:['support']};
    failed.geometry.support.bottom.basic.envelope='fail';
    await importData(failed);
    const failedSvg=(await downloaded('svg')).toString();
    assert.match(failedSvg,/data-shape="bend90" data-edge="support"[^>]+stroke="#b42318"/);
    assert.match(failedSvg,/NIE SPEŁNIA/);

    const reverseFixture={...structuredClone(fixture),edges:['support'],plateWork:'one-way',direction:'X',simple:true,
      leffMode:'auto',ln:3760,bearing1:250,bearing2:250,ringWidth:250,wall:250,wallOffset:0,
      reverseLoad:{mode:'reverse',zone:'span',loadModel:'uniform',category:'obciążenie użytkowe',gk:6.5,
        gkIncludesSelfWeight:true,gsw:null,gammaG:1.35,gammaQ:1.5,psi2:.3,combination:'6.10',nationalAnnex:'jawne założenie testowe'},
      sgu:{loadMode:'direct',pqp:null,ecm:31000,ecmReason:'badania materiałowe',phi:2,fctEff:2.6,
        limitLength:4000,limitReason:'rzeczywista rozpiętość',limitConfirmed:true}};
    await importData(reverseFixture);
    assert.match(await page.locator('#reverse-load-result').innerText(),/p_Ed,lim = 24,786/);
    assert.match(await page.locator('#reverse-load-result').innerText(),/q_k,lim = 10,674/);
    assert.match(await page.locator('#reverse-load-result').innerText(),/p_qp = 9,702/);
    assert.match(await page.locator('#sgu-result').innerText(),/p_qp = .*9[,.]702/,'reverse-load pqp feeds the existing SGU Stage-A calculation');
    await page.locator('#fields details').filter({hasText:'SGU — ugięcie według Stage B'}).locator('summary').click();
    await page.getByLabel('Włącz niezależną ocenę ugięcia EC2 §7.4').check();
    await page.getByLabel('Potwierdzono jednokierunkowy pas, podpory i model obciążenia').check();
    await page.getByLabel('Czas działania obciążenia').selectOption('long-term');
    await page.getByLabel('ε_cs — odkształcenie skurczowe').fill('-0.0003');
    await page.getByLabel('Źródło ε_cs').fill('dane projektu testowego');
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#stageb-result').innerText(),/Stage B/);
    await page.locator('#details').click();
    assert.match(await popup.locator('main').innerText(),/Granica obciążenia od zbrojenia/);
    assert.match(await popup.locator('main').innerText(),/q_k,lim/);
    assert.ok(await popup.locator('#r7 a[href="#r2r.4"]').count()>0,'reverse-load report operations have nested clickable links');
    assert.ok(await popup.locator('#r7 a[href="#rstageb"]').count()>0,'Stage-B section is available from the report contents');
    assert.ok(await popup.locator('#r7 a[href^="#rstageb."]').count()>0,
      'Stage-B calculation operations have nested clickable links: '+await popup.locator('#rstageb').innerText());
    const reverseHtml=(await downloaded('html')).toString();
    assert.match(reverseHtml,/p_Ed,lim = 8 m_Rd \/ l_eff²/);
    assert.match(reverseHtml,/Granica obciążenia od zbrojenia/);
    assert.deepEqual(errors,[]);
    const extracted=await fs.mkdtemp(path.join(os.tmpdir(),'ec2-offline-'));
    let offlineServer;
    try {
      const version=(await fs.readFile('VERSION','utf8')).trim();
      execFileSync('unzip',['-q',path.resolve('release/ec2-concrete-calculator-v'+version+'.zip'),'-d',extracted]);
      const bundle=path.join(extracted,'EC2-Concrete-Calculator-v'+version);
      offlineServer=http.createServer(async(req,res)=>{
        const target=path.resolve(bundle,'.'+decodeURIComponent(req.url.split('?')[0]));
        if(!target.startsWith(bundle+path.sep)){res.writeHead(403).end();return;}
        try { const ext=path.extname(target),types={'.html':'text/html','.css':'text/css','.js':'text/javascript'};res.writeHead(200,{'Content-Type':(types[ext]||'application/octet-stream')+'; charset=utf-8'});res.end(await fs.readFile(target)); }
        catch {res.writeHead(404).end();}
      });
      await new Promise(resolve=>offlineServer.listen(0,'127.0.0.1',resolve));
      const offlineOrigin='http://127.0.0.1:'+offlineServer.address().port; allowedOrigins.add(offlineOrigin);
      const offline=await context.newPage();
      const external=[]; offline.on('request',request=>{if(!request.url().startsWith(offlineOrigin+'/')&&!request.url().startsWith('data:'))external.push(request.url());});
      await offline.goto(offlineOrigin+'/index.html');
      assert.equal(await offline.evaluate(()=>typeof globalThis.EC2Deflection?.calculateDeflection),'function','offline bundle exposes Stage-B engine');
      assert.equal(await offline.locator('#interactive-diagram svg').count(),1,'ZIP launches from its local bundle');
      await offline.getByRole('button',{name:'Oblicz',exact:true}).click();
      assert.equal(await offline.locator('#results').isVisible(),true);
      assert.deepEqual(external,[],'offline package makes no network requests');
    } finally { if(offlineServer) offlineServer.close(); await fs.rm(extracted,{recursive:true,force:true}); }
    console.log('Offline Chromium: formularz, raport, JSON, HTML/SVG/PNG, widok mobilny i walidacja przeszły. Zrzuty: '+out);
  } finally { await browser.close(); server.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
