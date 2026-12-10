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
  let result = null, reportWindow = null;
  const get = (obj,key) => key.split('.').reduce((value,part) => value?.[part],obj);
  function put(obj,key,value) {
    const parts = key.split('.');
    const end = parts.pop();
    for (const part of parts) obj = obj[part] ??= {};
    obj[end] = value;
  }
  function fields(items) {
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const [key,label,type,opts] of items) {
      const row = document.createElement('label');
      const control = document.createElement(type === 'select' ? 'select' : 'input');
      if (type === 'select') for (const [value,name] of opts) control.add(new Option(name,value));
      else control.type = type === 'list' ? 'text' : type;
      if (type === 'number') control.step = 'any';
      row.className = type === 'checkbox' ? 'check' : '';
      row.append(...(type === 'checkbox' ? [control,label] : [label,control]));
      grid.append(row);
      controls.push({key,type,control});
    }
    return grid;
  }
  function group(title,items,open = false,parent = $('fields')) {
    const detail = document.createElement('details');
    detail.open = open;
    const caption = document.createElement('summary');
    caption.textContent = title;
    detail.append(caption,fields(items));
    parent.append(detail);
    return detail;
  }
  group('Tryb obliczeń i rodzaj krawędzi',[
    select('mode','Tryb obliczeń',[['actions','Oddziaływania z modelu'],['resistance','Nośność przyjętego zbrojenia']]),
    check('edges.free','A · Krawędź swobodna bez podpory'),check('edges.support','B · Podpora skrajna na ścianie'),
    select('direction','Kierunek',[['X','X'],['Y','Y']]),string('annex','Załącznik krajowy (oznaczenie i wydanie)')
  ],true);
  group('Geometria i zbrojenie istniejące',[
    ...nums([['h','Grubość h [mm]'],['b','Szerokość obliczeniowa b [mm]'],['cover','Otulina nominalna c_nom [mm]'],
      ['ringWidth','Szerokość wieńca [mm]'],['ringHeight','Wysokość wieńca [mm]'],['wall','Szerokość ściany [mm]'],['wallOffset','Odległość ściany od lica wieńca [mm]'],['stirrupDiameter','Średnica strzemion [mm]'],
      ['otherSupport','Szerokość drugiego oparcia [mm]'],['ln','Rozpiętość w świetle l_n [mm]'],['leff','Rozpiętość efektywna l_eff [mm]'],['extension','Zasięg górny od lica [mm]']]),
    ...['top','bottom'].flatMap(key => {
      const side = key === 'top' ? 'Góra' : 'Dół';
      return [...nums([[key+'.phi',side+' · średnica [mm]'],[key+'.spacing',side+' · rozstaw [mm]'],[key+'.axis',side+' · oś od najbliższego lica [mm]']]),
        check(key+'.present',side+' · pręty dochodzą do przekroju zakotwienia')];
    }),
    string('transverse','Opis zbrojenia poprzecznego i strzemion'),['diameters','Dostępne średnice [mm], rozdziel spacjami','list']
  ],true);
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
    for (const {key,type,control} of controls) {
      const value = key.startsWith('edges.') ? input.edges.includes(key.slice(6)) : get(input,key);
      if (type === 'checkbox') control.checked = value === true;
      else control.value = Array.isArray(value) ? value.join(' ') : value ?? '';
    }
  }
  function read() {
    const data = structuredClone(defaults);
    data.edges = [];
    for (const {key,type,control} of controls) {
      const raw = control.value.trim();
      if (key.startsWith('edges.')) {
        if (control.checked) data.edges.push(key.slice(6));
        continue;
      }
      const value = type === 'checkbox' ? control.checked :
        type === 'list' ? raw.split(/[ ,;]+/).filter(Boolean).map(Number) :
        (type === 'number' || key === 'eta1' || key === 'kM') ? raw === '' ? null : Number(raw) : raw;
      put(data,key,value);
    }
    return data;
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
    result = null;
    $('results').hidden = true;
    $('message').textContent = 'Dane zmienione. Oblicz ponownie.';
    refreshReport();
  }
  $('input').addEventListener('input',event => { if (event.target.id !== 'load') invalidate(); });
  $('input').addEventListener('submit',event => {
    event.preventDefault();
    result = calculate(read());
    if (result.errors) {
      $('message').textContent = result.errors.join('\n');
      result = null;
      $('results').hidden = true;
    } else {
      $('message').textContent = 'Obliczenia zaktualizowane.';
      $('summary').innerHTML = EC2Report.summary(result);
      $('drawing').innerHTML = EC2Drawing.svg(result);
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
  $('html').onclick = () => exportText('ec2-raport.html','text/html;charset=utf-8',EC2Report.html(result));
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
})();
