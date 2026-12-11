(function () {
  'use strict';
  const { defaults, calculate, number: n } = EC2;
  const $ = id => document.getElementById(id);
  const numberField = (key, label) => [key,label,'number'];
  const check = (key,label) => [key,label,'checkbox'];
  const string = (key,label) => [key,label,'text'];
  const select = (key,label,options) => [key,label,'select',options];
  const nums = fields => fields.map(([key,label]) => numberField(key,label));
  const controls = [];
  const autoDisplays = new Map();
  const manualToggles = new Map();
  let lGeomManualToggle = null;
  let result = null, reportWindow = null, previousDirection = defaults.direction;
  let extensionConfirmationFor = null;
  let directionData = { X: null, Y: null };
  const directionScoped = new Set([
    'ln','bearing1','bearing2','bearing2Mode','secondSupportConfirmed','otherSupport','leff','leffMode','extension','extensionMode','extensionConfirmationFor','Mspan','Msupport','V','N','T','spanArea',
    'FfreeTop','FfreeBottom','FsupportTop','FsupportBottom','dTop','dMin','zTop','zBottom','shift',
    'top.phi','top.spacing','top.axis','top.axisMode','top.present','bottom.phi','bottom.spacing','bottom.axis','bottom.axisMode','bottom.present'
  ]);
  const get = (obj,key) => key.split('.').reduce((value,part) => value?.[part],obj);
  function put(obj,key,value) {
    const parts = key.split('.');
    const end = parts.pop();
    for (const part of parts) obj = obj[part] ??= {};
    obj[end] = value;
  }
  function snapshotDirection(input) {
    const snapshot = {};
    for (const key of directionScoped) put(snapshot,key,get(input,key));
    return snapshot;
  }
  function setControlValue(item,value) {
    if (item.type === 'checkbox') item.control.checked = value === true;
    else item.control.value = Array.isArray(value) ? value.join(' ') : value ?? '';
  }
  function syncBearing2Mode() {
    const automatic = controls.find(item => item.key === 'bearing2Mode')?.control.value === 'auto-overlap';
    const manual = controls.find(item => item.key === 'bearing2');
    if (manual) manual.control.closest('label').hidden = automatic;
    if (autoDisplays.has('bearing2')) autoDisplays.get('bearing2').row.hidden = !automatic;
    const confirmation = controls.find(item => item.key === 'secondSupportConfirmed');
    if (confirmation) confirmation.control.closest('label').hidden = !automatic;
  }
  function syncLegacyOtherSupport() {
    const legacy = controls.find(item => item.key === 'otherSupport');
    const bearing = controls.find(item => item.key === 'bearing2');
    if (legacy) {
      if (bearing?.control.value.trim()) legacy.control.value = bearing.control.value;
      legacy.control.closest('label').hidden = false;
    }
  }
  function syncGeometricLength() {
    const span = controls.find(item => item.key === 'ln')?.control;
    const geometric = controls.find(item => item.key === 'lGeom')?.control;
    if (span && geometric && !lGeomManualToggle?.checked) {
      geometric.value = span.value;
      geometric.placeholder = span.value.trim() ? '' : 'Brak danych — uzupełnij pole 12';
    }
  }
  function addManualToggle(modeKey, manualValue, automaticValue, label) {
    const source = controls.find(item => item.key === modeKey);
    if (!source) return;
    const row = document.createElement('label');
    row.className = 'manual-override';
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.id = modeKey.replace(/[^a-zA-Z0-9]+/g,'-')+'-manual';
    toggle.checked = source.control.value === manualValue;
    row.append(toggle, document.createTextNode(label));
    source.control.closest('label').hidden = true;
    source.control.closest('label').after(row);
    manualToggles.set(modeKey,{toggle,source,manualValue,automaticValue});
    toggle.addEventListener('change',()=>{
      source.control.value = toggle.checked ? manualValue : automaticValue;
      source.control.dispatchEvent(new Event('input',{bubbles:true}));
    });
  }
  function syncManualToggles() {
    for (const {toggle,source,manualValue} of manualToggles.values()) toggle.checked = source.control.value === manualValue;
    const geometric = controls.find(item => item.key === 'lGeom')?.control;
    if (geometric) {
      geometric.readOnly = !lGeomManualToggle?.checked;
      geometric.classList.toggle('auto-calculated',!lGeomManualToggle?.checked);
    }
  }
  function syncLeffMode(calculated=null) {
    const automatic = controls.find(item => item.key === 'leffMode')?.control.value === 'auto';
    const manual = controls.find(item => item.key === 'leff');
    const override = manualToggles.get('leffMode')?.toggle.checked === true;
    if (manual) {
      manual.control.closest('label').hidden = false;
      manual.control.readOnly = automatic && !override;
      manual.control.classList.toggle('auto-calculated',automatic && !override);
      if (automatic && !override) {
        const fallback=uiAutomaticLeff();
        const computed = calculated?.supportGeometry?.automaticSpan ?? calculated?.autoSpan ?? fallback;
        manual.control.value = Number.isFinite(computed) ? computed : '';
        manual.control.placeholder = Number.isFinite(computed) ? '' : 'Brak danych — uzupełnij pola: '+missingGeometryFields(['h','bearing1','bearing2','ln']).join(', ');
      }
    }
    if (autoDisplays.has('leff')) autoDisplays.get('leff').row.hidden = !automatic;
    const field = $('span-effective-field-2');
    if (field) field.style.display = automatic ? 'none' : '';
  }
  function syncAxisModes() {
    for (const key of ['top','bottom']) {
      const mode=controls.find(item=>item.key===key+'.axisMode')?.control.value;
      const axis=controls.find(item=>item.key===key+'.axis');
      if(axis) {
        axis.control.closest('label').hidden=mode!=='manual';
        if (autoDisplays.has(key+'.axis')) autoDisplays.get(key+'.axis').row.hidden = mode!=='auto';
        if(mode==='auto') axis.control.value='';
      }
    }
  }
  function fields(items,numbered=false) {
    const grid = document.createElement('div');
    grid.className = 'grid';
    let fieldNumber=0;
    for (const [key,label,type,opts] of items) {
      const row = document.createElement('label');
      const control = document.createElement(type === 'select' ? 'select' : 'input');
      if (type === 'select') for (const [value,name] of opts) control.add(new Option(name,value));
      else control.type = type === 'list' ? 'text' : type;
      if (type === 'number') control.step = 'any';
      if (key === 'b' || key === 'otherSupport' || key === 'lGeom') {
        control.readOnly = true;
        control.setAttribute('aria-readonly','true');
        control.classList.add('auto-calculated');
      }
      row.className = [type === 'checkbox' ? 'check' : '',numbered?'numbered-field':''].filter(Boolean).join(' ');
      let caption=label;
      if(numbered) {
        caption=document.createElement('span'); caption.className='field-caption';
        const number=document.createElement('span'); number.className='field-number'; number.setAttribute('aria-hidden','true');
        number.textContent=String(++fieldNumber);
        caption.append(number,document.createTextNode(label));
      }
      row.append(...(type === 'checkbox' ? [control,caption] : [caption,control]));
      grid.append(row);
      controls.push({key,type,control});
    }
    return grid;
  }
  function group(title,items,open = false,parent = $('fields'),numbered=false) {
    const detail = document.createElement('details');
    detail.open = open;
    const caption = document.createElement('summary');
    caption.textContent = title;
    detail.append(caption,fields(items,numbered));
    parent.append(detail);
    return detail;
  }
  group('Tryb obliczeń i rodzaj krawędzi',[
    select('mode','Tryb obliczeń',[['actions','Oddziaływania z modelu'],['resistance','Nośność przyjętego zbrojenia']]),
    check('edges.free','A · Krawędź swobodna bez podpory'),check('edges.support','B · Podpora skrajna na ścianie'),
    select('direction','Kierunek',[['X','X'],['Y','Y']]),string('annex','Załącznik krajowy (oznaczenie i wydanie)')
  ],true);
  group('Źródło obciążenia SGU',[
    select('reverseLoad.mode','Tryb główny SGU',[
      ['reverse','Od zbrojenia (odwrotnie)'],['known','Znane obciążenia (wstępny SGU)']
    ]),
    select('reverseLoad.zone','Strefa zbrojenia do MRd / SGU',[
      ['','Wybierz strefę'],['span','Przęsło'],['support','Podpora']
    ]),
    select('reverseLoad.loadModel','Model obciążenia',[
      ['','Wybierz model'],['uniform','Równomierne powierzchniowe'],['other','Inny / niepotwierdzony']
    ])
  ],true);
  group('SGU — ugięcie według Stage B',[
    check('stageB.enabled','Włącz niezależną ocenę ugięcia EC2 §7.4'),
    check('stageB.confirmed','Potwierdzono jednokierunkowy pas, podpory i model obciążenia'),
    select('stageB.duration','Czas działania obciążenia',[['','Wybierz'],['short-term','Krótkotrwałe'],['long-term','Długotrwałe']]),
    ...nums([['stageB.shrinkage.epsilonCs','ε_cs — odkształcenie skurczowe'],['stageB.history.incrementalPqp','Przyrost p_qp po montażu [kN/m²]'],
      ['stageB.history.phi','φ dla przyrostu po montażu'],['stageB.history.epsilonCs','ε_cs dla przyrostu po montażu'],
      ['stageB.slenderness.limitLoverD','Graniczne l_eff/d'],['stageB.slenderness.asRequired','A_s,req do kontroli smukłości [mm²/m]']]),
    string('stageB.shrinkage.source','Źródło ε_cs'),
    check('stageB.history.confirmed','Potwierdzono historię obciążenia po montażu'),
    string('stageB.history.source','Źródło historii obciążenia'),
    select('stageB.history.duration','Czas działania przyrostu',[['','Wybierz'],['short-term','Krótkotrwałe'],['long-term','Długotrwałe']]),
    string('stageB.slenderness.annex','Załącznik / reguła smukłości'),
    string('stageB.slenderness.source','Źródło granicy smukłości')
  ]);
  group('Odwrócona kombinacja EN 1990 · wymagane jawne dane',[
    ...nums([['reverseLoad.gk','g_k [kN/m²]'],['reverseLoad.gsw','g_sw — ciężar własny [kN/m²]'],
      ['reverseLoad.gammaG','γ_G'],['reverseLoad.gammaQ','γ_Q'],['reverseLoad.psi2','ψ₂ dla oddziaływania wiodącego']]),
    select('reverseLoad.gkIncludesSelfWeight','Ciężar własny w g_k',[
      ['','Wybierz'],['yes','Tak, zawarty w g_k'],['no','Nie, podaj g_sw osobno']
    ]),
    string('reverseLoad.category','Kategoria / opis oddziaływania Q'),
    string('reverseLoad.combination','Przyjęta kombinacja EN 1990'),
    string('reverseLoad.nationalAnnex','Załącznik krajowy / podstawa współczynników')
  ]);
  const planGroup=group('Plan płyty — Chodor, wyłącznie informacyjnie',[
    select('plateWork','Schemat płyty',[['one-way','Jednokierunkowa — dwie przeciwległe krawędzie'],['perimeter','Dwukierunkowa — podparcie na obwodzie'],['corners','Podparcie punktowe w czterech narożach']]),
    ...nums([['lx','lₓ — wymiar X dla Chodora [mm]'],['ly','lᵧ — wymiar Y dla Chodora [mm]']])
  ]);
  const planHint=document.createElement('p'); planHint.className='hint';
  planHint.textContent='lₓ i lᵧ: wymiary planu między liniami podpór (dla układu narożnego — między skrajnymi punktami podpór) w osiach X/Y. Są niezależne od l_n i l_eff EC2.';
  planGroup.append(planHint);
  const geometryInputs=group('Geometria i zbrojenie istniejące',[
    ...nums([['h','Grubość płyty h [mm]'],['b','Szerokość obliczeniowa płyty b [mm]'],['cover','Otulina nominalna płyty c_nom [mm]'],
      ['ringWidth','Szerokość wieńca ringWidth [mm]'],['ringHeight','Wysokość wieńca ringHeight [mm]'],['wall','Szerokość ściany wall [mm]'],['wallOffset','Przesunięcie ściany względem wieńca wallOffset (+ na zewnątrz, − do wnętrza) [mm]'],['stirrupDiameter','Średnica strzemion stirrupDiameter [mm]'],
      ['bearing1','Szerokość pierwszego oparcia t₁ (ściana/wieniec) [mm]'],['bearing2','Szerokość drugiego oparcia t₂ (ściana/wieniec) [mm]'],['otherSupport','Legacy: szerokość drugiego oparcia dla pozostałych obliczeń [mm]'],['ln','Rozpiętość w świetle między podporami l_n [mm]'],['lGeom','Odległość geometryczna l_geom = l_n (wyznaczana automatycznie) [mm]'],['leff','Ręczna rozpiętość efektywna między podporami l_eff [mm]'],['extension','Ręczny zasięg zakotwienia B od lica podpory [mm]'],['freeLd','Długość obliczeniowa przy krawędzi swobodnej l_d [mm]'],['freeExtension','Korekta długości zakotwienia przy krawędzi swobodnej l_s,free [mm]']]),
    select('bearing2Mode','Sposób wyznaczenia szerokości drugiego oparcia t₂',[['manual','Wartość ręczna'],['auto-overlap','Automatycznie z nakładania ściany i wieńca']]),
    check('secondSupportConfirmed','Potwierdzam, że nakładanie ściany i wieńca jest rzeczywistym drugim oparciem B w tym kierunku'),
    select('leffMode','Sposób wyznaczenia rozpiętości efektywnej l_eff',[['auto','Automatycznie wg EC2'],['manual','Wartość ręczna']]),
    select('extensionMode','Sposób wyznaczenia przyjętego zasięgu zakotwienia B',[['proposal','Propozycja z l_s,req (wymaga potwierdzenia)'],['manual','Wartość ręczna']]),
    ...['top','bottom'].flatMap(key => {
      const side = key === 'top' ? 'Góra' : 'Dół';
      return [select(key+'.axisMode',side+' warstwa zbrojenia · sposób wyznaczenia osi',[['auto','Automatycznie z otuliny i średnicy'],['manual','Ręczna rzeczywista oś']]),
        ...nums([[key+'.phi',side+' warstwa zbrojenia · średnica pręta [mm]'],[key+'.spacing',side+' warstwa zbrojenia · rozstaw prętów [mm]'],[key+'.axis',side+' warstwa zbrojenia · ręczna oś od najbliższego lica [mm]']]),
        check(key+'.present',side+' warstwa zbrojenia · pręty dochodzą do przekroju zakotwienia')];
    }),
    string('transverse','Opis zbrojenia poprzecznego i strzemion'),['diameters','Dostępne średnice strzemion [mm], rozdziel spacjami','list']
  ],true,$('fields'),true);
  function addAutoDisplay(key,label) {
    const source=controls.find(item=>item.key===key);
    const row=document.createElement('label');
    row.className='auto-result-row';
    row.hidden=true;
    const caption=document.createElement('span'); caption.textContent=label;
    const value=document.createElement('output'); value.className='auto-calculated'; value.textContent='brak danych';
    row.append(caption,value);
    source.control.closest('label').after(row);
    autoDisplays.set(key,{row,value});
  }
  addAutoDisplay('bearing2','Szerokość drugiego oparcia t₂ wyznaczona automatycznie [mm]');
  addAutoDisplay('leff','Rozpiętość efektywna między podporami l_eff wyznaczona automatycznie [mm]');
  addAutoDisplay('extension','Zasięg zakotwienia B wyznaczony automatycznie (0,2·l_eff) [mm]');
  addAutoDisplay('top.axis','Górna warstwa zbrojenia · automatyczna oś od najbliższego lica [mm]');
  addAutoDisplay('bottom.axis','Dolna warstwa zbrojenia · automatyczna oś od najbliższego lica [mm]');
  addManualToggle('bearing2Mode','manual','auto-overlap','Wprowadź szerokość drugiego oparcia t₂ ręcznie');
  addManualToggle('leffMode','manual','auto','Wprowadź rozpiętość efektywną l_eff ręcznie');
  addManualToggle('extensionMode','manual','proposal','Wprowadź zasięg zakotwienia B ręcznie');
  addManualToggle('top.axisMode','manual','auto','Wprowadź oś górnej warstwy zbrojenia ręcznie');
  addManualToggle('bottom.axisMode','manual','auto','Wprowadź oś dolnej warstwy zbrojenia ręcznie');
  {
    const geometric = controls.find(item => item.key === 'lGeom');
    if (geometric) {
      const row=document.createElement('label'); row.className='manual-override';
      const toggle=document.createElement('input'); toggle.type='checkbox'; toggle.id='lGeom-manual';
      row.append(toggle,document.createTextNode('Wprowadź l_geom ręcznie'));
      geometric.control.closest('label').after(row); lGeomManualToggle=toggle;
      toggle.addEventListener('change',()=>{ geometric.control.readOnly=!toggle.checked; geometric.control.classList.toggle('auto-calculated',!toggle.checked); syncInteractive(); });
    }
  }
  const autoFieldLegend=document.createElement('p');
  autoFieldLegend.className='auto-field-legend';
  autoFieldLegend.textContent='Zielone pola pokazują wartości wyznaczane automatycznie lub stałe programu; brak danych wymaga uzupełnienia wejść.';
  geometryInputs.append(autoFieldLegend);
  const resetLeff=document.createElement('button');
  resetLeff.type='button'; resetLeff.textContent='Przywróć l_eff automatyczne'; resetLeff.className='secondary';
  resetLeff.setAttribute('aria-label','Przywróć l_eff automatyczne');
  resetLeff.addEventListener('click',()=>{
    const mode=controls.find(item=>item.key==='leffMode');
    mode.control.value='auto'; mode.control.dispatchEvent(new Event('input',{bubbles:true}));
  });
  geometryInputs.append(resetLeff);
  const useExtensionProposal=document.createElement('button');
  useExtensionProposal.type='button'; useExtensionProposal.textContent='Użyj propozycji zasięgu B'; useExtensionProposal.className='secondary';
  useExtensionProposal.addEventListener('click',()=>{
    extensionConfirmationFor=null;
    const mode=controls.find(item=>item.key==='extensionMode');
    mode.control.value='proposal'; mode.control.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const confirmExtensionProposal=document.createElement('button');
  confirmExtensionProposal.type='button'; confirmExtensionProposal.textContent='Potwierdź propozycję zasięgu B'; confirmExtensionProposal.className='secondary';
  confirmExtensionProposal.addEventListener('click',()=>{
    const input=read(false), computed=calculate(input);
    if(computed.errors || computed.supportExtension?.proposal===null) { $('message').textContent='Uzupełnij dane podpór, l_eff oraz dostępne zasięgi przed potwierdzeniem propozycji.'; return; }
    extensionConfirmationFor=EC2.extensionConfirmationKey(computed.input);
    invalidate();
    $('message').textContent='Potwierdzono propozycję zasięgu B dla bieżącej geometrii. Zmiana założeń unieważni to potwierdzenie.';
  });
  geometryInputs.append(useExtensionProposal,confirmExtensionProposal);
  for(const [key,side] of [['top','górną'],['bottom','dolną']]) {
    const resetAxis=document.createElement('button'); resetAxis.type='button'; resetAxis.className='secondary';
    resetAxis.textContent='Przywróć oś '+side+' automatyczną';
    resetAxis.addEventListener('click',()=>{
      controls.find(item=>item.key===key+'.axis').control.value='';
      const mode=controls.find(item=>item.key===key+'.axisMode');
      mode.control.value='auto'; mode.control.dispatchEvent(new Event('input',{bubbles:true}));
    });
    geometryInputs.append(resetAxis);
  }
  group('Materiały, przyczepność i współczynniki',[
    string('concrete','Klasa betonu (opis)'),string('steel','Klasa stali (opis)'),
    ...nums([['fck','f_ck [MPa]'],['fctm','f_ctm [MPa]'],['fctk','f_ctk,0.05 [MPa]'],['fyk','f_yk [MPa]'],
      ['Es','E_s [MPa]'],['gc','γ_c'],['gs','γ_s'],['acc','α_cc'],['act','α_ct'],['aggregate','Największe ziarno [mm]']]),
    select('eta1','Warunki przyczepności η₁',[['1','Dobre (1,0)'],['0.7','Pozostałe (0,7)']]),
    ...['Kształt','Otulina','Zbrojenie poprzeczne','Pręty spawane','Docisk'].map((name,i)=>numberField('alphas.'+i,'α'+(i+1)+' · '+name))
  ]);
  group('Oddziaływania w przekroju i ramiona sił',nums([
    ['Mspan','M_Ed,max przęsła [kN·m/m]'],['Msupport','M_Ed,podp ze znakiem [kN·m/m]'],
    ['V','V_Ed przy zakotwieniu [kN/m]'],['N','N_Ed przy zakotwieniu [kN/m]'],['T','T_Ed [kN·m/m]'],
    ['spanArea','A_s,req dolne przęsła [mm²/m]'],['FfreeTop','A · F_Ed górne [kN/m]'],['FfreeBottom','A · F_Ed dolne [kN/m]'],
    ['FsupportTop','B · F_Ed całkowite górne przy zakotwieniu [kN/m]'],['FsupportBottom','B · F_Ed całkowite dolne przy zakotwieniu [kN/m]'],
    ['dTop','B · d do zginania górą [mm]'],['dMin','B · d do A_s,min [mm]'],
    ['zTop','B · z górne przy zakotwieniu [mm]'],['zBottom','B · z dolne przy zakotwieniu [mm]'],['shift','B · przesunięcie a_l [mm]']
  ]),true);
  group('Założenia obliczeniowe',[
    check('freeModel','A · interpretacja Chodor rys. 5'),numberField('kA','A · k_A'),
    check('partial','B · zamocowanie nieuwzględnione w modelu'),
    select('kM','B · k_M',[['0.25','0,25'],['0.15','0,15']]),check('reduction','Potwierdzono dopuszczalność k_M = 0,15'),
    check('reference','Użyj M_Rd jako warunkowego M_ref'),check('simple','B · płyta swobodnie podparta'),
    check('udl','Jedno przęsło i obciążenie równomierne do V_ref'),check('spanAreaProxy','B · zastąp wymagane pole przęsła przyjętym przy wystarczającej nośności'),
    check('noShearSteel','B · zastosuj a_l = d (bez zbrojenia na ścinanie)'),check('useBlockZ','B · przybliż ramię górne blokiem ULS'),
    check('fullSteel','B · przy znanym M_Ed,podp ≤ 0 przyjmij warunkowo pełne wykorzystanie dolnej stali'),
    check('sameStress','Uzasadniono wspólne naprężenie prętów w warstwie'),check('peak','Strefa największego momentu lub obciążenia skupionego'),
    numberField('round','Krok zaokrąglenia w górę [mm]'),check('unify','Ujednolić długości w obrębie warstwy')
  ],true);
  const details = group('Geometria tras zakotwienia',[]);
  for (const [edge,side] of [['free','A'],['support','B']]) for (const [layer,name] of [['top','górne'],['bottom','dolne']]) {
    const family = group(side+' · pręty '+name,[],false,details);
    family.className = 'sub';
    for (const [kind,label] of [['basic','Podstawowe'],['added','Dodatkowe']]) {
      const prefix = 'geometry.'+edge+'.'+layer+'.'+kind+'.';
      group(label,[
        select(prefix+'shape','Trasa osi',[['','Brak danych'],['straight','Prosta'],['bend90','Zagięcie 90°']]),
        select(prefix+'direction','Kierunek zagięcia',[['','Brak danych'],['up','W górę'],['down','W dół']]),
        ...nums([['startOffset','Położenie początku względem wewnętrznego lica [mm]'],['centerY','Współrzędna osi pręta od góry wieńca [mm]'],['straight','L₁ od początku [mm]'],['tail','L₂ od końca łuku [mm]'],['mandrel','Trzpień D [mm]'],
          ['coverRequired','Wymagana otulina [mm]'],['coverActual','Najmniejsza otulina po trasie [mm]'],
          ['ab','a_b wg 8.3(3) [mm]'],['forceAtBend','F_bt przy łuku [kN/pręt]']].map(([key,title])=>[prefix+key,title])),
        check(prefix+'stirrupEnvelopeConfirmed','Potwierdzono przyjętą obwiednię położenia strzemion'),
        select(prefix+'envelope','Weryfikacja obwiedni, odstępów i przejść',[
          ['','Brak weryfikacji'],['pass','Sprawdzono detal'],['fail','Wykryto kolizję']
        ])
      ],false,family);
    }
  }

  function apply(input) {
    directionData = structuredClone(input.directionData && typeof input.directionData === 'object' ? input.directionData : { X: null, Y: null });
    for (const {key,type,control} of controls) {
      const imported = get(input,key);
      let value = key.startsWith('edges.') ? input.edges.includes(key.slice(6)) : imported === undefined ? get(defaults,key) : imported;
      if (key === 'reverseLoad.mode' && input.reverseLoad === undefined) value = 'known';
      if (key === 'freeExtension' && (value === null || value === undefined || value === '')) value = 0;
      if (key === 'reverseLoad.gkIncludesSelfWeight') value = imported === true ? 'yes' : imported === false ? 'no' : '';
      if (key === 'otherSupport') control.dataset.legacyValue = value ?? '';
      if(key==='extensionMode'&&imported===undefined&&input.extension!==null&&input.extension!==undefined) value='manual';
      if(['top.axisMode','bottom.axisMode'].includes(key)&&imported===undefined) {
        const side=key.split('.')[0]; value=input[side]?.axis!==null&&input[side]?.axis!==undefined?'manual':'auto';
      }
      setControlValue({type,control},value);
    }
    extensionConfirmationFor=input.extensionConfirmationFor ?? null;
    previousDirection=input.direction ?? defaults.direction;
    if (!directionData[previousDirection]) directionData[previousDirection] = snapshotDirection(input);
    const s = input.sgu || {};
    const set = (id,value) => { const node=$(id); if(node) node.value=value ?? ''; };
    set('sgu-load-mode',s.loadMode ?? 'direct'); set('sgu-pqp',s.pqp); set('sgu-gk',s.gk);
    set('sgu-g-includes-sw',s.gkIncludesSelfWeight === true ? 'yes' : s.gkIncludesSelfWeight === false ? 'no' : '');
    set('sgu-gsw',s.gsw); set('sgu-phi',s.phi); set('sgu-ecm',s.ecm); set('sgu-ecm-reason',s.ecmReason);
    set('sgu-fct',s.fctEff); set('sgu-llim',s.limitLength); set('sgu-llim-reason',s.limitReason);
    const limitConfirm=$('sgu-llim-confirm'); if(limitConfirm) limitConfirm.checked=s.limitConfirmed===true;
    for(let i=0;i<3;i++){set('sgu-q'+(i+1),s.actions?.[i]?.qk);set('sgu-psi'+(i+1),s.actions?.[i]?.psi2);}
    syncBearing2Mode();
    syncLegacyOtherSupport();
    syncGeometricLength();
    syncManualToggles();
    syncLeffMode();
    syncExtensionMode();
    syncAxisModes();
  }
  const optionalNumber = id => { const value=$(id)?.value?.trim(); return value ? Number(value) : null; };
  function readSgu() {
    const includes=$('sgu-g-includes-sw')?.value;
    const actions=[];
    for(let i=1;i<=3;i++) {
      const qk=optionalNumber('sgu-q'+i), psi2=optionalNumber('sgu-psi'+i);
      if(qk!==null||psi2!==null) actions.push({qk,psi2});
    }
    return {loadMode:$('sgu-load-mode')?.value||'direct',pqp:optionalNumber('sgu-pqp'),gk:optionalNumber('sgu-gk'),
      gkIncludesSelfWeight:includes==='yes'?true:includes==='no'?false:null,gsw:optionalNumber('sgu-gsw'),actions,
      phi:optionalNumber('sgu-phi'),ecm:optionalNumber('sgu-ecm'),ecmReason:$('sgu-ecm-reason')?.value||'',
      fctEff:optionalNumber('sgu-fct'),limitLength:optionalNumber('sgu-llim'),limitReason:$('sgu-llim-reason')?.value||'',limitConfirmed:$('sgu-llim-confirm')?.checked===true};
  }
  function read(persistDirection = true) {
    const data = structuredClone(defaults);
    data.edges = [];
    for (const {key,type,control} of controls) {
      const raw = key === 'otherSupport' && control.dataset.legacyValue !== undefined
        ? control.dataset.legacyValue.trim() : control.value.trim();
      if (key.startsWith('edges.')) {
        if (control.checked) data.edges.push(key.slice(6));
        continue;
      }
      const value = type === 'checkbox' ? control.checked :
        type === 'list' ? raw.split(/[ ,;]+/).filter(Boolean).map(Number) :
        (type === 'number' || key === 'eta1' || key === 'kM') ? raw === '' ? null : Number(raw) : raw;
      put(data,key,value);
    }
    data.extensionConfirmationFor=extensionConfirmationFor;
    if (persistDirection) directionData[data.direction] = snapshotDirection(data);
    data.directionData = structuredClone(directionData);
    data.reverseLoad.gkIncludesSelfWeight = data.reverseLoad.gkIncludesSelfWeight === 'yes' ? true :
      data.reverseLoad.gkIncludesSelfWeight === 'no' ? false : null;
    data.sgu=readSgu();
    return data;
  }

  function valueText(value) { return value === null || value === undefined || value === '' ? 'brak danych' : String(value).replace('.', ','); }
  function uiAutomaticLeff() {
    const number = key => Number(controls.find(item=>item.key===key)?.control.value);
    const ln=number('ln'), h=number('h'), t1=number('bearing1'), t2=number('bearing2');
    return Number.isFinite(ln)&&Number.isFinite(h)&&Number.isFinite(t1)&&Number.isFinite(t2)
      ? ln+Math.min(h/2,t1/2)+Math.min(h/2,t2/2) : null;
  }
  const geometryFieldNumbers={h:1,b:2,cover:3,ringWidth:4,ringHeight:5,wall:6,wallOffset:7,stirrupDiameter:8,bearing1:9,bearing2:10,otherSupport:11,ln:12,lGeom:13,leff:14,extension:15,freeLd:16,freeExtension:17};
  function missingGeometryFields(keys) {
    return keys.filter(key=>{
      const control=controls.find(item=>item.key===key)?.control;
      return !control || !control.value.trim();
    }).map(key=>geometryFieldNumbers[key]).filter(Boolean);
  }
  function calculationMessage(input, errors=[]) {
    const missing=new Set();
    const add=keys=>keys.forEach(key=>missing.add(geometryFieldNumbers[key]));
    const keyErrors=['h','cover','ringWidth','ringHeight','wall','wallOffset','stirrupDiameter','bearing1','bearing2','otherSupport','ln','lGeom','leff','extension','freeLd','freeExtension'];
    for(const key of keyErrors) if(errors.some(error=>error.startsWith(key+' ')||error.includes('('+key+')'))) add([key]);
    if(input.leffMode==='auto'&&uiAutomaticLeff()===null) {
      add(['h','bearing1','ln']);
      if(input.bearing2Mode!=='auto-overlap'||!input.wall||!input.ringWidth||input.wallOffset===null||input.wallOffset===undefined) add(['bearing2']);
    }
    if(input.edges?.includes('support')&&input.extensionMode==='proposal'&&uiAutomaticLeff()===null) add(['leff']);
    if(input.edges?.includes('free')&&input.freeLd===null) add(['freeLd']);
    const fieldText=[...missing].sort((a,b)=>a-b).map(number=>'pole '+number).join(', ');
    if(!fieldText) return errors.length?'Nie można wykonać obliczeń:\n'+errors.join('\n'):'Obliczenia zaktualizowane.';
    return 'Brakuje danych do obliczeń. Uzupełnij: '+fieldText+'.\n'+(errors.length?errors.join('\n'):'');
  }
  function syncAutoDisplays(calculated) {
    const values={
      bearing2:calculated?.supportGeometry?.overlap,
      leff:calculated?.supportGeometry?.automaticSpan ?? uiAutomaticLeff(),
      extension:calculated?.supportExtension?.proposal,
      'top.axis':calculated?.axes?.top,
      'bottom.axis':calculated?.axes?.bottom
    };
    for(const [key,{value}] of autoDisplays) {
      const item=values[key];
      const missing=key==='leff' ? missingGeometryFields(['h','bearing1','bearing2','ln']) : key==='extension' ? missingGeometryFields(['leff']) : [];
      if(item&&typeof item==='object'&&'formula' in item&&!missing.length) value.textContent=item.formula+'; '+item.substitution+' = '+valueText(item.value)+' mm';
      else if(key==='extension') value.textContent=missing.length?'Brak danych — uzupełnij pola: '+missing.join(', '):'lₛ,req = 0,2 × l_eff = '+valueText(item)+' mm';
      else if(key==='leff'&&missing.length) value.textContent='Brak danych — uzupełnij pola: '+missing.join(', ');
      else value.textContent=valueText(item)+' mm';
    }
  }
  function syncExtensionMode(calculated=null) {
    const mode=controls.find(item=>item.key==='extensionMode')?.control.value;
    const manual=controls.find(item=>item.key==='extension');
    if(manual) manual.control.closest('label').hidden=mode!=='manual';
    if(autoDisplays.has('extension')) autoDisplays.get('extension').row.hidden=mode!=='proposal';
    const proposal=calculated?.supportExtension?.proposal;
    confirmExtensionProposal.disabled=mode!=='proposal'||!Number.isFinite(proposal);
    useExtensionProposal.hidden=mode==='proposal';
  }
  function renderSgu(sgu) {
    const node=$('sgu-result'); if(!node||!sgu)return;
    node.style.whiteSpace='pre-wrap'; node.style.overflowWrap='anywhere'; node.style.fontSize='12px'; node.style.lineHeight='1.35';
    const lines=[sgu.scope+' · '+sgu.status,
      'L_eq = '+valueText(sgu.length)+' mm ('+sgu.lengthSource+'). '+sgu.loadFormula+'.',
      'I_g = b·h³/12 = 1000·'+valueText(sgu.h)+'³/12 = '+valueText(sgu.ig)+' mm⁴; q = p_qp·b/1000 = '+valueText(sgu.q)+' N/mm.',
      'E_c,eff = E_cm/(1+φ) = '+valueText(sgu.ecm)+'/(1+'+valueText(sgu.phi)+') = '+valueText(sgu.eeff)+' MPa.',
      'w_I = 5qL_eq⁴/(384 E_c,eff I_g) = '+valueText(sgu.w)+' mm. L_lim = '+valueText(sgu.limitLength)+' mm; w_lim,250 = '+valueText(sgu.w250)+' mm; wykorzystanie = '+valueText(sgu.utilization)+'; różnica = '+valueText(sgu.difference)+' mm.',
      'M_cr = f_ct,eff·W_I = '+valueText(sgu.fctEff)+' × '+valueText(sgu.wI)+' = '+valueText(sgu.mcr===null?null:sgu.mcr/1e6)+' kN·m/m; M_pas = '+valueText(sgu.oneWayMoment===null?null:sgu.oneWayMoment/1e6)+' kN·m/m. '+sgu.crackCheck+'.',
      'Etap B: '+sgu.stageB+'. L/500 po montażu: wymaga historii i przyrostu po instalacji; nie wyznaczono.'];
    if(sgu.errors?.length) lines.push('Błędy danych SGU: '+sgu.errors.join(' '));
    lines.push(...sgu.notes);
    node.textContent=lines.join('\n');
  }
  function renderReverseLoad(reverse) {
    const node=$('reverse-load-result'); if(!node)return;
    if(!reverse) { node.textContent=''; return; }
    const lines=[
      'Od zbrojenia (odwrotnie) · '+reverse.status,
      'M_Rd = '+valueText(reverse.mRd)+' kN·m/m; l_eff,EC2 = '+valueText(reverse.leff)+' mm; p_Ed,lim = '+valueText(reverse.pEdLim)+' kN/m².',
      'g_k,total = '+valueText(reverse.permanentLoad?.gTotal)+' kN/m²; q_k,lim = '+valueText(reverse.qkLim)+' kN/m²; p_qp = '+valueText(reverse.pqp)+' kN/m².'
    ];
    if(reverse.errors?.length) lines.push('Kontrole / błędy: '+reverse.errors.join(' '));
    lines.push(...(reverse.limitations||[]));
    node.textContent=lines.join('\n');
  }
  function renderStageB(stage) {
    const node=$('stageb-result'); if(!node)return;
    if(!stage) { node.textContent=''; return; }
    const d=stage.deflection||{};
    const lines=['Stage B · '+stage.status,
      'w_mech = '+valueText(d.mechanical)+' mm; w_sk = '+valueText(d.shrinkage)+' mm; w_total = '+valueText(d.total)+' mm.',
      'L/250: '+valueText(stage.limits?.l250?.status)+'; L/500 po montażu: '+valueText(stage.limits?.l500Increment?.status)+'; smukłość: '+valueText(stage.slenderness?.status)+'.'];
    lines.push(...(stage.errors||[]),...(stage.limitations||[]));
    node.textContent=lines.join('\n');
  }
  function renderInteractive(input = read(), calculated = null) {
    const host = $('interactive-diagram');
    if (!host) return;
    if (!host.querySelector('svg')) host.innerHTML = EC2Template;
    const svg = host.querySelector('svg');
    const putText = (id, value) => { const node = svg.querySelector('#'+id+' text'); if (node) node.textContent = value; };
    const resultNumber = value => Number.isFinite(value) ? new Intl.NumberFormat('pl-PL',{maximumFractionDigits:3,useGrouping:false}).format(value) : 'brak danych';
    const mmText=value=>Number.isFinite(value)?valueText(value)+' mm':'brak danych';
    putText('ring-field-1', 'b_w = '+mmText(input.ringWidth));
    putText('ring-field-2', 'h_w = '+mmText(input.ringHeight));
    putText('top-field-1', 'Ø'+valueText(input.top.phi)+' / '+valueText(input.top.spacing)+' mm');
    putText('top-field-2', calculated?.axes?.top ? calculated.axes.top.formula+' = '+calculated.axes.top.substitution+' mm' : 'y_g = brak danych');
    putText('top-field-3', calculated?.barGeometry?.top ? calculated.barGeometry.top.d.formula+' = '+calculated.barGeometry.top.d.substitution+' mm' : 'd_g = brak danych');
    putText('top-field-4', calculated?.barGeometry?.top ? 'A_s,g = π×'+valueText(input.top.phi)+'²/4×1000/'+valueText(input.top.spacing)+' = '+resultNumber(calculated.barGeometry.top.steelArea.value)+' mm²/m' : 'A_s,g = brak danych');
    putText('bottom-field-1', 'Ø'+valueText(input.bottom.phi)+' / '+valueText(input.bottom.spacing)+' mm');
    putText('bottom-field-2', calculated?.axes?.bottom ? calculated.axes.bottom.formula+' = '+calculated.axes.bottom.substitution+' mm' : 'y_d = brak danych');
    putText('bottom-field-3', calculated?.barGeometry?.bottom ? calculated.barGeometry.bottom.d.formula+' = '+calculated.barGeometry.bottom.d.substitution+' mm' : 'd_d = brak danych');
    putText('bottom-field-4', calculated?.barGeometry?.bottom ? 'A_s,d = π×'+valueText(input.bottom.phi)+'²/4×1000/'+valueText(input.bottom.spacing)+' = '+resultNumber(calculated.barGeometry.bottom.steelArea.value)+' mm²/m' : 'A_s,d = brak danych');
    for(const key of ['top','bottom']) {
      const source=calculated?.axes?.[key]?.source;
      const fields=source==='manual'?key+'.phi '+key+'.spacing '+key+'.axis':key+'.phi '+key+'.spacing';
      const group=svg.querySelector('#'+key); if(group) group.dataset.fields=fields;
      const axisField=svg.querySelector('#'+key+'-field-2'); if(axisField) axisField.dataset.fields=source==='manual'?key+'.axis':'';
    }
    putText('slab-field-1', 'h = '+valueText(input.h)+' mm');
    putText('slab-field-2', 'c_nom = '+valueText(input.cover)+' mm');
    putText('stirrups-field-1', 'Ø strzemion = '+mmText(input.stirrupDiameter));
    putText('wall-field-1', 'b ściany = '+mmText(input.wall));
    putText('wall-field-2', 'przesunięcie = '+valueText(input.wallOffset)+' mm');
    putText('span-input-field-1', 'l_n = '+valueText(input.ln)+' mm');
    putText('span-input-field-2', 't₁='+valueText(input.bearing1)+'; t₂='+valueText(calculated?.input?.bearing2)+' mm');
    putText('span-effective-field-2', 'l_eff ręczne, przyjęte = '+valueText(input.leff)+' mm');
    const manualLeff=svg.querySelector('#span-effective-field-2');
    if(manualLeff) {
      manualLeff.style.display=input.leffMode==='manual'?'':'none';
      manualLeff.dataset.fields=input.leffMode==='manual'?'leff':'';
    }
    const spanEffective=svg.querySelector('#span-effective');
    if(spanEffective) spanEffective.dataset.fields=input.leffMode==='manual'?'leff':'';
    putText('extension-field-2', 'lₛ przyjęte = '+valueText(input.extension)+' mm');
    putText('geometric-length', 'l_geom = '+mmText(input.lGeom));
    const freeAdopted=calculated?.freeEdgeExtension?.adopted;
    const freeDim=svg.querySelector('#free-upper-extension-dimension');
    if(freeDim) { freeDim.dataset.fields='freeLd freeExtension'; freeDim.querySelector('rect')?.setAttribute('class','field-default'); const label=freeDim.querySelector('text'); if(label){label.textContent='lₛ,free,przyj = '+valueText(freeAdopted?.value)+' mm †';label.setAttribute('class','default-value');} }
    const ref=svg.querySelector('#reference-section');
    if(ref) {
      const caption=svg.querySelector('text[x="600"][y="65"]');
      if(caption) caption.textContent='Szkic nie w skali; pręty referencyjne są ilustracyjne, a brak wymiaru nie ukrywa pozostałych elementów.';
      const pxPerMm=0.4, ringWidthPx=Number.isFinite(input.ringWidth)&&input.ringWidth>0?input.ringWidth*pxPerMm:null;
      const ringHeightPx=Number.isFinite(input.ringHeight)&&input.ringHeight>0?input.ringHeight*pxPerMm:null;
      const visibleRingWidthPx=ringWidthPx??100, visibleRingHeightPx=ringHeightPx??96;
      const slab=ref.querySelector('#slab-section')||[...ref.querySelectorAll('rect')].find(node=>node.getAttribute('width')==='1040'&&node.getAttribute('height')==='96');
      const rings=[
        ref.querySelector('#ring-left')||ref.querySelector('rect[x="80"][y="270"][width="100"]'),
        ref.querySelector('#ring-right')||ref.querySelector('rect[x="1020"][y="270"][width="100"]')
      ];
      const innerRings=[
        ref.querySelector('#ring-left-inner')||ref.querySelector('rect[x="90"][y="280"]'),
        ref.querySelector('#ring-right-inner')||ref.querySelector('rect[x="1030"][y="280"]')
      ];
      if(slab) slab.id='slab-section';
      rings.forEach((node,index)=>{if(node) node.id=index?'ring-right':'ring-left';});
      innerRings.forEach((node,index)=>{if(node) node.id=index?'ring-right-inner':'ring-left-inner';});
      if(slab) slab.setAttribute('height',Number.isFinite(input.h)?input.h*pxPerMm:96);
      rings.forEach((node,index)=>{
        if(!node)return; node.style.display='';
        node.setAttribute('x',index?1020:180-visibleRingWidthPx);
        node.setAttribute('width',visibleRingWidthPx);
        node.setAttribute('height',visibleRingHeightPx);
      });
      innerRings.forEach((node,index)=>{
        if(!node)return;
        const coverPx=Number.isFinite(input.cover)&&input.cover>=0?input.cover*pxPerMm:10;
        node.style.display=visibleRingWidthPx>20&&visibleRingHeightPx>20?'':'none';
        node.setAttribute('x',(index?1020:180-visibleRingWidthPx)+coverPx);
        node.setAttribute('y',270+coverPx);
        node.setAttribute('width',Math.max(0,visibleRingWidthPx-2*coverPx));
        node.setAttribute('height',Math.max(0,visibleRingHeightPx-2*coverPx));
      });
      const thickness=svg.querySelector('#plate-thickness-dimension');
      if(thickness&&Number.isFinite(input.h)) {
        const bottom=430+input.h*pxPerMm, center=(430+bottom)/2, boxHeight=Math.max(42,input.h*pxPerMm-14);
        const paths=thickness.querySelectorAll('path');
        if(paths[0]) paths[0].setAttribute('d',`M610 430 H631 M610 ${bottom} H631`);
        if(paths[1]) paths[1].setAttribute('d',`M619 430 V${bottom}`);
        if(paths[2]) paths[2].setAttribute('d',`M613 436 L625 424 M613 ${bottom+6} L625 ${bottom-6}`);
        const box=thickness.querySelector('rect'), label=thickness.querySelector('text');
        if(box){box.setAttribute('y',center-boxHeight/2);box.setAttribute('height',boxHeight);}
        if(label){label.textContent='h = '+valueText(input.h)+' mm';label.setAttribute('y',center);label.setAttribute('transform',`rotate(-90 635.5 ${center})`);}
      }
      const wallRect=ref.querySelector('#wall-geometry')||ref.querySelector('rect[x="1020"][y="366"]');
      const wallLabel=ref.querySelector('#wall-label')||ref.querySelector('text[x="1070"][y="409"]');
      const wallFace=ref.querySelector('#wall-face')||ref.querySelector('text[x="1005"][y="420"]');
      const hatch=ref.querySelector('#wall-hatching')||[...ref.querySelectorAll('path')].find(path=>(path.getAttribute('d')||'').startsWith('M1020 385'));
      if(wallRect) wallRect.id='wall-geometry'; if(wallLabel) wallLabel.id='wall-label'; if(wallFace) wallFace.id='wall-face'; if(hatch) hatch.id='wall-hatching';
      for(const node of [wallRect,wallLabel,wallFace,hatch]) if(node) node.style.display='';
      {
        const wallWidthPx=Number.isFinite(input.wall)&&input.wall>0?input.wall*pxPerMm:100;
        const wallOffsetPx=Number.isFinite(input.wallOffset)?input.wallOffset*pxPerMm:0;
        const x=1020+wallOffsetPx, width=wallWidthPx, wallTop=270+visibleRingHeightPx;
        if(wallRect){wallRect.setAttribute('x',x); wallRect.setAttribute('y',wallTop); wallRect.setAttribute('width',width);}
        if(hatch) hatch.setAttribute('d',`M${x} ${wallTop+19} H${x+width} M${x} ${wallTop+39} H${x+width} M${x} ${wallTop+59} H${x+width}`);
        if(wallLabel){wallLabel.setAttribute('x',x+width/2); wallLabel.setAttribute('y',wallTop+43);
          wallLabel.textContent=Number.isFinite(input.wall)&&Number.isFinite(input.wallOffset)&&ringHeightPx!==null?'Ściana':'Ściana · szkic';}
        if(wallFace){wallFace.setAttribute('x',x-15); wallFace.setAttribute('y',wallTop+30); wallFace.textContent='Lico muru';}
        const dim=svg.querySelector('#geometric-length');
        if(dim) {
          const paths=dim.querySelectorAll('path');
          if(paths[0]) paths[0].setAttribute('d',`M180 584 V608 M${x} 599 V608`);
          if(paths[1]) paths[1].setAttribute('d',`M180 600 H474 M486 600 H${x}`);
          if(paths[2]) paths[2].setAttribute('d',`M174 606 L186 594 M${x-6} 606 L${x+6} 594`);
        }
      }
    }
    const dimension=svg.querySelector('#geometric-length');
    if(dimension) {
      dimension.style.display='';
      for(const path of dimension.querySelectorAll('path')) path.style.display='';
    }
    const geom = calculated?.common?.find(entry => entry.title.includes('Rozpiętość w schemacie'));
    putText('span-effective-field-1', 'l_eff,auto wg §5.3.2.2 = '+valueText(calculated?.autoSpan)+' mm');
    const extension=calculated?.edges?.find(edge=>edge.id==='support')?.layers?.[0]?.entries?.find(entry=>entry.title==='Wymagany zasięg w przęśle');
    putText('extension-field-1',extension?.value===null||extension?.value===undefined?'lₛ,req = brak danych':'lₛ,req = 0,2 × '+valueText(calculated?.input?.leff)+' = '+valueText(extension.value)+' mm');
    const extensionResult=calculated?.supportExtension;
    putText('extension-field-2', extensionResult?.mode==='manual'
      ? 'lₛ,przyjęte ręcznie = '+valueText(extensionResult.adopted)+' mm · przyjęty wymiar'
      : extensionResult?.proposal===null ? 'Propozycja = brak danych · uzupełnij l_eff'
        : 'Propozycja = '+valueText(extensionResult?.proposal)+' mm · '+(extensionResult?.confirmed?'potwierdzona':'do potwierdzenia'));
    const extensionField=svg.querySelector('#extension-field-2');
    if(extensionField) extensionField.dataset.fields=input.extensionMode==='manual'?'extension':'';
    const extensionGroup=svg.querySelector('#extension');
    if(extensionGroup) extensionGroup.dataset.fields=input.extensionMode==='manual'?'extension':'';
    const spanInput=svg.querySelector('#span-input');
    if(spanInput) spanInput.dataset.fields='ln bearing1';
    const spanInputField=svg.querySelector('#span-input-field-2');
    if(spanInputField) spanInputField.dataset.fields='bearing1';
    const rightDim=svg.querySelector('#upper-extension-dimension');
    if(rightDim) {
      rightDim.dataset.fields=input.extensionMode==='manual'?'extension':'';
      const paths=rightDim.querySelectorAll('path');
      const wallFace=Number.isFinite(input.wallOffset)&&Number.isFinite(input.wall)&&Number.isFinite(input.ringHeight)?1020+input.wallOffset*0.4:null;
      const displayedExtension=extensionResult?.mode==='manual'?extensionResult.adopted:extensionResult?.proposal;
      const leftFace=wallFace!==null&&Number.isFinite(displayedExtension)?wallFace-displayedExtension*0.4:null;
      const visible=input.edges.includes('support')&&leftFace!==null;
      rightDim.style.display=visible?'':'none';
      paths.forEach(path=>{path.style.display=visible?'':'none';path.setAttribute('stroke-dasharray',extensionResult?.mode==='proposal'&&!extensionResult?.confirmed?'5 4':'');});
      if(leftFace!==null) {
        if(paths[0]) paths[0].setAttribute('d',`M${leftFace} 445 V495 M${wallFace} 445 V495`);
        if(paths[1]) paths[1].setAttribute('d',`M${leftFace} 489 H${wallFace}`);
        if(paths[2]) paths[2].setAttribute('d',`M${leftFace-6} 495 L${leftFace+6} 483 M${wallFace-6} 495 L${wallFace+6} 483`);
        const center=(leftFace+wallFace)/2, box=rightDim.querySelector('rect'), label=rightDim.querySelector('text');
        if(box) box.setAttribute('x',center-141); if(label) { label.setAttribute('x',center); label.textContent=extensionResult?.mode==='proposal'?'Propozycja = '+valueText(displayedExtension)+' mm':'lₛ,przyjęte = '+valueText(displayedExtension)+' mm'; }
      }
    }
    if(freeDim) {
      const freeLength=freeAdopted?.value;
      const paths=freeDim.querySelectorAll('path'), rightFace=Number.isFinite(freeLength)?180+freeLength*0.4:null;
      const visible=input.edges.includes('free')&&rightFace!==null;
      freeDim.style.display=visible?'':'none';
      paths.forEach(path=>path.style.display=visible?'':'none');
      if(rightFace!==null) {
        if(paths[0]) paths[0].setAttribute('d',`M180 445 V495 M${rightFace} 445 V495`);
        if(paths[1]) paths[1].setAttribute('d',`M180 489 H${rightFace}`);
        if(paths[2]) paths[2].setAttribute('d',`M174 495 L186 483 M${rightFace-6} 495 L${rightFace+6} 483`);
        const center=(180+rightFace)/2, box=freeDim.querySelector('rect'), label=freeDim.querySelector('text');
        if(box) box.setAttribute('x',center-141); if(label) label.setAttribute('x',center);
      }
    }
    const t2=calculated?.input?.bearing2 ?? null;
    const overlap=calculated?.supportGeometry?.overlap;
    const acceptedAutoT2=Number.isFinite(calculated?.derivedBearing2);
    const autoT2Text=!overlap?'b_overlap = brak danych · DO SPRAWDZENIA · t₂ nieprzyjęte'
      : acceptedAutoT2?'t₂ = '+overlap.formula+' = '+overlap.substitution+' mm · B potwierdzone'
        : overlap.status==='NIE SPEŁNIA'?overlap.formula+' = '+overlap.substitution+' mm · NIE SPEŁNIA · t₂ nieprzyjęte'
          : overlap.formula+' = '+overlap.substitution+' mm · t₂ nieprzyjęte · potwierdź B';
    putText('span-formula',input.bearing2Mode==='auto-overlap' ? autoT2Text : 't₂ ręczne = '+valueText(t2)+' mm');
    const supportGeometry=calculated?.supportGeometry;
    const anchorageFormula1=svg.querySelector('#span-formula text:nth-of-type(2)');
    if(anchorageFormula1) anchorageFormula1.textContent=supportGeometry
      ? supportGeometry.a1.formula+' = '+supportGeometry.a1.substitution+' mm'
      : 'a₁ = brak danych';
    const anchorageFormula2=svg.querySelector('#span-formula text:nth-of-type(3)');
    if(anchorageFormula2) anchorageFormula2.textContent=supportGeometry
      ? supportGeometry.a2.formula+' = '+supportGeometry.a2.substitution+' mm'
      : 'a₂ = brak danych';
    const total=supportGeometry?.automaticSpan;
    const spanFormula=svg.querySelector('#span-formula text:nth-of-type(4)');
    if(spanFormula) spanFormula.textContent=total?.value!==null&&total?.value!==undefined
      ? total.formula+' = '+total.substitution+' mm'
      : total ? total.formula+' = '+total.substitution+' mm'
        : 'l_eff,auto = brak danych';
    const spanFootnote=svg.querySelector('text[x="44"][y="1178"]');
    if(spanFootnote) spanFootnote.textContent=supportGeometry?.automaticSpan?.value!==null&&supportGeometry?.automaticSpan?.value!==undefined
      ? '* t₁ = '+valueText(input.bearing1)+' mm; t₂ = '+valueText(t2)+' mm; h = '+valueText(input.h)+' mm. '+(calculated?.supportBearingStatus ?? 'DO SPRAWDZENIA')+'. Zasięg wg §9.3.1.2(2), gdy warunek ma zastosowanie.'
      : '* l_eff wg EC2 wymaga h, l_n oraz rzeczywistych szerokości obu oparć t₁, t₂.';
    const freeFootnote=svg.querySelector('text[x="44"][y="1203"]');
    const freeBase=calculated?.freeEdgeExtension?.base, freeAdoptedDetail=calculated?.freeEdgeExtension?.adopted;
    if(freeFootnote) freeFootnote.textContent=freeBase&&freeAdoptedDetail
      ? '† LEWA: '+freeBase.formula+' = '+freeBase.substitution+' mm; '+freeAdoptedDetail.formula+' = '+freeAdoptedDetail.substitution+' mm. Założenie detalu, nie wymóg EC2.'
      : '† LEWA: brak wyniku 0,2·l_d; korekta pozostaje założeniem detalu, nie wymogiem EC2.';
    for (const field of svg.querySelectorAll('text[data-fields="lx"], text[data-fields="ly"]')) {
      const key = field.dataset.fields;
      field.textContent = key + ' = ' + valueText(input[key]) + ' mm';
    }
    const textWith = prefix => [...svg.querySelectorAll('text')].find(node => node.textContent.trim().startsWith(prefix));
    const putFormula = (prefix, value) => { const node=textWith(prefix); if(node) node.textContent=value; };
    const chord = calculated?.chodor ?? EC2.chodor(input);
    if (chord.status === EC2.PASS) {
      putFormula('l_min =', 'l_min = min(lₓ; lᵧ) = '+valueText(chord.min)+' mm');
      putFormula('r =', 'r = l_max / l_min = '+valueText(chord.ratio));
      putFormula('s =', 's = '+valueText(chord.coefficient)+' (interpolacja liniowa)');
      putFormula('l_ef,Ch =', 'l_ef,Ch = s · l_min = '+valueText(chord.coefficient)+' × '+valueText(chord.min)+' = '+valueText(chord.leff)+' mm');
    } else {
      putFormula('l_min =', 'l_min = '+chord.reason);
      putFormula('r =', 'r = brak danych'); putFormula('s =', 's = brak danych'); putFormula('l_ef,Ch =', 'l_ef,Ch = brak danych');
    }
    const plan = input.plateWork === 'one-way' ? 'Jednokierunkowa — obliczenie Chodora: NIE DOTYCZY' :
      input.plateWork === 'corners' ? 'Podparcie punktowe w narożach' : 'Dwukierunkowa — podparta na obwodzie';
    const planOptions=[['perimeter','230','224'],['corners','263','257'],['one-way','296','290']];
    for(const [value,y,circleY] of planOptions) {
      for(const node of svg.querySelectorAll('[y="'+y+'"], rect[x="513"][y="'+(Number(y)-20)+'"]')) {
      node.dataset.fields='plateWork'; node.dataset.plateWork=value;
      if(node.tagName==='text') node.setAttribute('aria-label','Wybierz schemat: '+node.textContent);
      }
      const circle=svg.querySelector('#plate-plan-chodor circle[cy="'+circleY+'"]');
      if(circle) circle.setAttribute('fill',input.plateWork===value?'#1659ae':'white');
    }
    const selected=svg.querySelector('#plate-plan-chodor text[x="543"][y="230"]'); if(selected) selected.textContent=plan;
    const planNote=svg.querySelector('#plate-plan-chodor text[x="44"][y="163"]');
    if(planNote) planNote.textContent='Wybór schematu • '+(input.plateWork==='one-way'?'jednokierunkowa, kierunek '+input.direction:input.plateWork==='corners'?'cztery podpory punktowe w narożach':'dwukierunkowa, podparcie na obwodzie');
    const planCaption=svg.querySelector('#plate-plan-chodor text[x="250"][y="337"]');
    if(planCaption) planCaption.textContent=input.plateWork==='one-way'?'Praca jednokierunkowa':input.plateWork==='corners'?'Płyta oparta punktowo':'Płyta żelbetowa';
    const supportCaption=svg.querySelector('#plate-plan-chodor text[x="250"][y="364"]');
    if(supportCaption) supportCaption.textContent=input.plateWork==='one-way'?'Podpora na dwóch krawędziach':input.plateWork==='corners'?'Cztery podpory w narożach':'Podparcie na obwodzie';
    const cornerNote=svg.querySelector('#corner-coefficient-note')||[...svg.querySelectorAll('#plate-plan-chodor text')].find(node=>node.textContent.startsWith('Dla podparcia w narożach:'));
    if(cornerNote) {
      cornerNote.id='corner-coefficient-note';
      const cornerChord=EC2.chodor({...input,plateWork:'corners'});
      cornerNote.textContent=cornerChord.status===EC2.PASS&&cornerChord.ratio<=2
        ? 'Tabela 2 · podparcie narożne: s = '+valueText(cornerChord.coefficient)+' (interpolacja liniowa).'
        : 'Dla podparcia punktowego i r > 2 przyjęto s = r (Chodor-Projekt).';
    }
    const planGroup=svg.querySelector('#plate-plan-chodor');
    if(planGroup) {
      for(const path of planGroup.querySelectorAll('path')) {
        const d=path.getAttribute('d')||'';
        const transverse=d.startsWith('M90 ')||d.startsWith('M130 ')||d.startsWith('M170 ')||d.startsWith('M210 ')||d.startsWith('M250 ')||d.startsWith('M290 ')||d.startsWith('M330 ')||d.startsWith('M370 ')||d.startsWith('M410 ');
        const longitudinal=d.startsWith('M62 ');
        if(input.plateWork==='one-way') path.style.display=(input.direction==='X'?transverse:longitudinal)?'none':'';
        else if(input.plateWork==='corners') path.style.display=(transverse||longitudinal)?'none':'';
        else path.style.display='';
      }
      let corners=planGroup.querySelector('#plan-corner-supports');
      if(input.plateWork==='corners'&&!corners) {
        corners=document.createElementNS('http://www.w3.org/2000/svg','g'); corners.id='plan-corner-supports';
        for(const [x,y] of [[70,227],[430,227],[70,467],[430,467]]) {
          const dot=document.createElementNS('http://www.w3.org/2000/svg','circle'); dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('r',8);dot.setAttribute('fill','#1659ae');corners.append(dot);
        }
        planGroup.append(corners);
      }
      if(corners) corners.style.display=input.plateWork==='corners'?'':'none';
    }
    svg.querySelectorAll('[data-fields]').forEach(node => {
      const keys=node.dataset.fields.split(/\s+/).filter(Boolean);
      if(!keys.some(key=>controls.some(control=>control.key===key))&&!keys.some(key=>key.startsWith('geometry.'))) { node.removeAttribute('tabindex');node.removeAttribute('role');return; }
      node.setAttribute('tabindex','0'); node.setAttribute('role','button');
      node.setAttribute('aria-label','Edytuj: '+keys.join(', '));
    });
  }
  function editCallout(node) {
    if (node.dataset.plateWork) {
      const control=controls.find(item=>item.key==='plateWork')?.control;
      if(control) { control.value=node.dataset.plateWork; control.dispatchEvent(new Event('input',{bubbles:true})); control.focus({preventScroll:true}); }
      return;
    }
    const keys = node.dataset.fields.split(/\s+/).filter(Boolean);
    const entries = keys.map(key => controls.find(control => control.key === key)).filter(Boolean);
    if (!entries.length) {
      if(!keys.some(key=>key.startsWith('geometry.'))) return;
      const geometryKey=keys.find(key=>key.startsWith('geometry.'));
      const detail = [...$('fields').querySelectorAll('details.sub')].find(item =>
        [...item.querySelectorAll('input,select')].some(control => controls.find(entry => entry.control === control)?.key.startsWith(geometryKey+'.')));
      if (detail) { detail.open = true; detail.scrollIntoView({block:'center',behavior:'smooth'}); }
      $('message').textContent = 'Otworzono zaawansowane pola geometrii zakotwienia.';
      return;
    }
    const detail=entries[0].control.closest('details');
    if(detail) { detail.open=true; detail.scrollIntoView({block:'center',behavior:'smooth'}); }
    entries[0].control.focus({preventScroll:true});
    $('message').textContent = 'Otworzono podpisane pole powiązane z wywołką.';
  }

  function download(name,blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const exportText = (name,type,text) => download(name,new Blob([text],{type}));
  const interactiveSvg = (staticImage = false) => {
    const source=$('interactive-diagram').querySelector('svg');
    const clone=source.cloneNode(true);
    if(staticImage) {
      const foreign=clone.querySelector('#sgu-foreign-object');
      if(foreign) {
        const group=document.createElementNS('http://www.w3.org/2000/svg','g');
        const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
        rect.setAttribute('x','24');rect.setAttribute('y','645');rect.setAttribute('width','1152');rect.setAttribute('height','470');rect.setAttribute('rx','12');rect.setAttribute('fill','#fff');rect.setAttribute('stroke','#b8cbdc');group.append(rect);
        const title=document.createElementNS('http://www.w3.org/2000/svg','text');title.setAttribute('x','44');title.setAttribute('y','675');title.setAttribute('font-size','23');title.setAttribute('font-weight','700');title.setAttribute('fill','#163a4a');title.textContent='SGU — wstępna ocena ugięcia płyty';group.append(title);
        const lines=($('sgu-result')?.textContent||'Oblicz, aby wyświetlić wynik wstępny i podstawienia.').split('\n').slice(0,19);
        lines.forEach((line,index)=>{const text=document.createElementNS('http://www.w3.org/2000/svg','text');text.setAttribute('x','44');text.setAttribute('y',String(699+index*20));text.setAttribute('font-size','13');text.setAttribute('fill',index===0?'#1659ae':'#16313d');text.textContent=line.slice(0,170);group.append(text);});
        foreign.replaceWith(group);
      }
    }
    return new XMLSerializer().serializeToString(clone);
  };
  const setDiagramExports = enabled => ['diagram-svg','diagram-png'].forEach(id => { $(id).disabled=!enabled; });
  const syncInteractive = () => {
    syncGeometricLength();
    syncLegacyOtherSupport();
    const input=read(), preview=calculate(input);
    renderInteractive(input,preview.errors ? null : preview);
    syncAutoDisplays(preview.errors ? null : preview);
    syncLeffMode(preview.errors ? null : preview);
    syncExtensionMode(preview.errors ? null : preview);
    syncAxisModes();
    setDiagramExports(!preview.errors);
    return preview;
  };
  $('diagram-svg').onclick = () => exportText('ec2-schemat-wywolania-v8.svg','image/svg+xml;charset=utf-8',interactiveSvg());
  $('diagram-png').onclick = async () => {
    let url;
    try {
      url=URL.createObjectURL(new Blob([interactiveSvg(true)],{type:'image/svg+xml;charset=utf-8'}));
      const image=new Image(); image.src=url; await image.decode();
      const svg=$('interactive-diagram').querySelector('svg');
      const width=Number(svg.getAttribute('width'))||1200, height=Number(svg.getAttribute('height'))||2212;
      const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
      canvas.getContext('2d').drawImage(image,0,0,width,height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob) throw new Error('Nie można utworzyć obrazu.');
      download('ec2-schemat-wywolania-v8.png',blob);
    } catch (error) { $('message').textContent='Nie można zapisać schematu PNG. '+error.message; }
    finally { if(url) URL.revokeObjectURL(url); }
  };
  function refreshReport() {
    if (!reportWindow || reportWindow.closed) return;
    const doc = reportWindow.document;
    doc.open();
    doc.write(result ? EC2Report.html(result,true) : '<!doctype html><meta charset="utf-8"><p>Oblicz ponownie po zmianie danych.</p>');
    doc.close();
    if (!result) return;
    doc.getElementById('print').onclick = () => reportWindow.print();
    doc.getElementById('copy').onclick = async () => {
      const feedback = doc.getElementById('feedback');
      try {
        await reportWindow.navigator.clipboard.writeText(doc.querySelector('main').innerText);
        feedback.textContent = 'Skopiowano.';
      } catch {
        const range = doc.createRange();
        range.selectNodeContents(doc.querySelector('main'));
        reportWindow.getSelection().removeAllRanges();
        reportWindow.getSelection().addRange(range);
        feedback.textContent = 'Zaznaczono raport. Użyj Ctrl+C.';
      }
    };
  }
  function invalidate() {
    if(extensionConfirmationFor) {
      const current=calculate(read(false));
      if(current.errors || EC2.extensionConfirmationKey(current.input)!==extensionConfirmationFor) extensionConfirmationFor=null;
    }
    result = null;
    $('results').hidden = true;
    renderReverseLoad(null);
    const sguResult=$('sgu-result'); if(sguResult) sguResult.textContent='Dane zmienione. Oblicz ponownie, aby wyświetlić wynik wstępny.';
    renderStageB(null);
    $('message').textContent = 'Dane zmienione. Oblicz ponownie.';
    syncInteractive();
    refreshReport();
  }
  $('input').addEventListener('input',event => {
    if (event.target.id === 'load') return;
    const entry=controls.find(item=>item.control===event.target);
    if (entry?.key === 'direction' && event.target.value !== previousDirection) {
      const nextDirection=event.target.value;
      const current=read(false);
      directionData[previousDirection]=snapshotDirection(current);
      const restored=directionData[nextDirection];
      for (const item of controls) if (directionScoped.has(item.key)) {
        const fallback=get(defaults,item.key) ?? (item.key.endsWith('.axisMode') ? 'auto' : item.type === 'checkbox' ? false : null);
        setControlValue(item,restored ? get(restored,item.key) : fallback);
      }
      extensionConfirmationFor=restored?.extensionConfirmationFor ?? null;
      previousDirection=nextDirection;
      invalidate();
      $('message').textContent='Kierunek zmieniony: dane rozpiętości, zbrojenia i oddziaływań wyczyszczono. Potwierdź je osobno dla wybranego kierunku.';
      return;
    }
    invalidate();
    syncBearing2Mode();
    syncLegacyOtherSupport();
    syncLeffMode();
    syncAxisModes();
  });
  $('interactive-diagram').addEventListener('click', event => {
    const callout = event.target.closest('[data-fields]');
    if (callout) { event.stopPropagation(); editCallout(callout); }
  });
  $('interactive-diagram').addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { const callout=event.target.closest('[data-fields]'); if(callout){event.preventDefault();editCallout(callout);} }
  });
  $('interactive-diagram').addEventListener('input',event=>{if(event.target.closest('#sgu-panel'))invalidate();});
  $('interactive-diagram').addEventListener('change',event=>{if(event.target.closest('#sgu-panel'))invalidate();});
  $('input').addEventListener('submit',event => {
    event.preventDefault();
    const input=read();
    result = calculate(input);
    syncAutoDisplays(result.errors ? null : result);
    if (result.errors) {
      $('message').textContent = calculationMessage(input,result.errors);
      result = null;
      $('results').hidden = true;
    } else {
      if(input.reverseLoad.mode==='reverse') {
        const reverse=input.reverseLoad;
        result.reverseLoad=EC2ReverseLoad.calculateReverseLoad({
          sgnInput:result.input,
          model:{plateWork:result.input.plateWork,direction:result.input.direction,zone:reverse.zone,
            support:result.input.simple?'simply-supported':'',load:reverse.loadModel},
          combination:{gk:reverse.gk,gkIncludesSelfWeight:reverse.gkIncludesSelfWeight,gsw:reverse.gsw,
            gammaG:reverse.gammaG,gammaQ:reverse.gammaQ,combination:reverse.combination,nationalAnnex:reverse.nationalAnnex,
            actions:[{category:reverse.category,role:'leading',psi2:reverse.psi2}]}
        });
        result.sgu=EC2.calculateSgu(result.input,{...input.sgu,loadMode:'combination',
          gk:reverse.gk,gkIncludesSelfWeight:reverse.gkIncludesSelfWeight,gsw:reverse.gsw,
          actions:[{qk:result.reverseLoad.qkLim,psi2:reverse.psi2}]});
        renderReverseLoad(result.reverseLoad);
      } else {
        result.reverseLoad=null;
        result.sgu=EC2.calculateSgu(result.input,input.sgu);
        renderReverseLoad(null);
      }
      result.stageB=EC2DeflectionAdapter.calculateStageB(result,result.sgu,input.stageB,result.reverseLoad);
      $('message').textContent = calculationMessage(input);
      $('summary').innerHTML = EC2Report.summary(result);
      $('drawing').innerHTML = EC2Drawing.svg(result);
      renderInteractive(read(), result);
      setDiagramExports(true);
      renderSgu(result.sgu);
      renderStageB(result.stageB);
      $('results').hidden = false;
    }
    refreshReport();
  });
  $('save').onclick = () => exportText('ec2-dane.json','application/json',JSON.stringify({ version: 1, input: read() },null,2));
  $('load').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      if (payload.version !== 1 || !Array.isArray(payload.input?.edges)) throw new Error();
      const previous = read();
      apply(payload.input);
      const imported = calculate(read());
      if (imported.errors) { apply(previous); throw new Error(imported.errors.join(' ')); }
      invalidate();
      $('message').textContent = 'Dane wczytane. Oblicz ponownie.';
    } catch (error) {
      $('message').textContent = 'Nie można wczytać pliku danych. ' + error.message;
    } finally { event.target.value = ''; }
  };
  $('details').onclick = () => {
    if (!reportWindow || reportWindow.closed) reportWindow = window.open('','ec2-raport');
    if (!reportWindow) { $('message').textContent = 'Zezwól na otwarcie okna raportu lub wybierz eksport HTML.'; return; }
    refreshReport();
    reportWindow.focus();
  };
  $('html').onclick = () => {
    const report=EC2Report.html(result);
    const withDiagram=report.replace('</main>','<section><h2>Schemat wywołań v8</h2>'+interactiveSvg()+'</section></main>');
    exportText('ec2-raport.html','text/html;charset=utf-8',withDiagram);
  };
  $('svg').onclick = () => exportText('ec2-rysunki.svg','image/svg+xml;charset=utf-8',EC2Drawing.svg(result));
  $('png').onclick = async () => {
    const current = result;
    const url = URL.createObjectURL(new Blob([EC2Drawing.svg(current)],{type:'image/svg+xml;charset=utf-8'}));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      const width = 1080, margin = 44, step = 29;
      const lines = [];
      const wrap = text => {
        let line = '';
        for (const word of text.split(/\s+/)) {
          if (line.length + word.length > 78) { lines.push(line); line = ''; }
          line += (line ? ' ' : '') + word;
        }
        lines.push(line);
      };
      wrap('Raport · Kalkulator krawędzi płyty · EN 1992-1-1:2004');
      wrap('Załącznik: '+(current.input.annex || 'nieokreślony')+' · '+current.input.concrete+' / '+current.input.steel);
      function addEntries(entries) {
        for (const item of entries) {
          lines.push('');
          wrap(item.title);
          wrap(item.formula+' → '+item.substitution+(item.value === null ? '' : ' = '+n(item.value))+' '+item.unit);
          wrap(item.source+' · '+item.symbols);
          if (item.status || item.conclusion) wrap([item.status,item.conclusion].filter(Boolean).join(' · '));
        }
      }
      wrap('Dane wejściowe');
      const inputLines = JSON.stringify(current.input,null,2).split('\n');
      inputLines.forEach(line => wrap(line.trim()));
      wrap('Podstawa normowa i założenia');
      addEntries(current.common);
      if(current.sgu) {
        wrap('SGU — wstępna ocena ugięcia · '+current.sgu.status);
        addEntries(current.sgu.operations);
        current.sgu.notes.forEach(wrap);
      }
      if(current.stageB) {
        wrap('Stage B — ugięcie wg EN 1992-1-1:2004, §7.4 · '+current.stageB.status);
        addEntries(current.stageB.operations||[]);
        [...(current.stageB.errors||[]),...(current.stageB.limitations||[])].forEach(wrap);
      }
      for (const edge of current.edges) {
        wrap(EC2Drawing.title(edge)+' · '+edge.status);
        for (const layer of edge.layers) {
          wrap(EC2Drawing.layerName(layer.key)+' · '+layer.status);
          addEntries(layer.entries);
        }
        addEntries([...edge.geometry,...edge.checks]);
      }
      wrap('Źródła · EN 1992-1-1:2004; Chodor-Projekt, Płyty żelbetowe (rys. 5).');
      const drawingHeight = Math.round(image.naturalHeight * width / image.naturalWidth);
      const height = 2*margin + drawingHeight + lines.length*step;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,width,height);
      ctx.drawImage(image,0,0,width,drawingHeight);
      ctx.fillStyle = '#16313d';
      ctx.font = '22px system-ui';
      lines.forEach((line,i) => ctx.fillText(line,margin,drawingHeight+margin+(i+1)*step,width-2*margin));
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error();
      download('ec2-raport.png',blob);
    } catch {
      $('message').textContent = 'Nie można zapisać obrazu PNG. Użyj eksportu SVG lub HTML.';
    } finally { URL.revokeObjectURL(url); }
  };
  apply(defaults);
  syncInteractive();
})();
