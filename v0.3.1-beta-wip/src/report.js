(function (root) {
  'use strict';
  const { number: n } = root.EC2;
  const { svg, title, layerName, esc } = root.EC2Drawing;
  const sections = [
    ['1','Dane wejściowe'], ['2','Podstawa normowa i założenia'], ['3','Krawędź swobodna'],
    ['2r','Granica obciążenia od zbrojenia'], ['4','Podpora skrajna'], ['5','Zestawienie wyników'],
    ['6','Wnioski'], ['7','Spis treści'], ['8','Źródła']
  ];
  const sources = [
    ['EN 1990:2002+A1:2005', 'https://eurocodes.jrc.ec.europa.eu/showpage.php?id=133'],
    ['EN 1992-1-1:2004', 'https://www.romatrestrutture.eu/wp-content/uploads/2018/02/EN1992-1-1_2004.pdf'],
    ['Objaśnienie EC2 · długość podstawowa zakotwienia (źródło wtórne)', 'https://usingeurocodes.com/en/eurocode-2-1-1/Detailing/basic-anchorage-length'],
    ['Chodor-Projekt · Płyty żelbetowe, rys. 5', 'https://chodor-projekt.net/encyclopedia/plyty-zelbetowe/']
  ];
  const reportCss = 'body{font:16px/1.55 system-ui,sans-serif;color:#16313d;margin:0;background:#f3f6f5}main{max-width:980px;margin:auto;padding:28px}h1,h2,h3{line-height:1.2}h2{border-bottom:1px solid #aebfbf;padding-bottom:.5em}section{margin:2em 0}article,details{background:#fff;border:1px solid #d5e0df;padding:1em;margin:.75em 0;border-radius:8px}article h4{margin:0}article p{margin:.5em 0}math{font-size:1.05rem}math mtext{white-space:normal}.equation{background:#edf5f4;padding:.6em;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}svg{width:100%;height:auto}a{color:#106477}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:.6em;border-bottom:1px solid #cbd9d8}button{font:inherit;padding:.45em .7em} @media print{body{background:white}button{display:none}main{padding:0}article{break-inside:avoid}svg{max-height:92vh}}';

  function operations(entries, prefix) {
    return entries.map((item, index) => {
      const id = prefix + '.' + (index + 1);
      const isCheck = item.value === null && item.status;
      const equation = item.formula + (isCheck ? ' → ' : ' = ') + item.substitution +
        (item.value !== null ? ' = ' + n(item.value) : '') + (item.unit ? ' ' + item.unit : '');
      return '<article id="r' + id + '"><h4>' + id + ' ' + esc(item.title) + '</h4>' +
        '<p><b>Cel.</b> ' + esc(item.goal || (isCheck ? 'Sprawdzić warunek dla: ' : 'Wyznaczyć wartość dla: ') + item.title.toLowerCase() + '.') + '</p>' +
        '<p class="equation"><math aria-label="' + esc(equation) + '"><mtext>' + esc(equation) + '</mtext></math></p>' +
        '<p><b>Podstawa.</b> ' + esc(item.source) + '</p><p><b>Symbole i założenia.</b> ' + esc(item.symbols) + '</p>' +
        '<p><b>Wniosek.</b> ' + (item.status ? '<strong>' + esc(item.status) + '</strong> · ' : '') +
        esc(item.conclusion || (item.value === null ? 'Uzupełnij dane przed przyjęciem wyniku.' : 'Przyjąć obliczoną wartość do następnego kroku.')) + '</p></article>';
    }).join('');
  }

  function summary(result) {
    const rows = result.edges.flatMap(edge => edge.layers.map(layer => {
      const lengths = layer.anchor.bars.map(b => 'Ø' + n(b.phi) + ' · ' + n(b.adopted)).join(' / ');
      return '<tr><td>' + title(edge) + '<br>' + layerName(layer.key) + '</td><td>' +
        n(layer.provided) + ' / ' + n(layer.req) + '</td><td>' + (layer.chosen ? 'Ø' + n(layer.chosen) + ' / ' + n(layer.bars[1].spacing) : '—') +
        '</td><td>' + n(layer.pitch) + '</td><td>' + (lengths || '—') + '</td><td><strong>' + layer.status + '</strong></td></tr>';
    })).join('');
    return '<p><strong>Wynik całościowy: ' + esc(result.status) + '</strong> · M_Rd <strong>' + n(result.span ? result.span.result / 1e6 : null) + ' kN·m/m</strong> · ' +
      (result.input.mode === 'resistance' ? 'M_ref' : 'M_Ed,max') + ' <strong>' + n(result.Mref === null ? null : result.Mref / 1e6) +
      ' kN·m/m</strong></p><div class="table-scroll"><table><thead><tr><th>Węzeł / warstwa</th><th>A_s ułożone / wymagane [mm²/m]</th>' +
      '<th>Pręt dodatkowy / krok [mm]</th><th>Rozstaw wynikowy [mm]</th><th>l_bd [mm]</th><th>Status warstwy</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>' + (result.reverseLoad ? '<section><h3>Od zbrojenia (odwrotnie) · '+esc(result.reverseLoad.status)+'</h3><p>M_Rd = '+n(result.reverseLoad.mRd)+' kN·m/m; p_Ed,lim = '+n(result.reverseLoad.pEdLim)+' kN/m²; q_k,lim = '+n(result.reverseLoad.qkLim)+' kN/m²; p_qp = '+n(result.reverseLoad.pqp)+' kN/m².</p></section>' : '') + (result.sgu ? '<section><h3>SGU — wstępna ocena ugięcia</h3><p><strong>'+esc(result.sgu.scope)+' · '+esc(result.sgu.status)+'</strong></p><p>w_I = '+n(result.sgu.w)+' mm; w_lim,250 = '+n(result.sgu.w250)+' mm; L_eq = '+n(result.sgu.length)+' mm. Etap B: '+esc(result.sgu.stageB)+'.</p></section>' : '') + (result.stageB ? '<section><h3>Stage B — ugięcie według EC2 §7.4 · '+esc(result.stageB.status)+'</h3><p>w_mech = '+n(result.stageB.deflection?.mechanical)+' mm; w_sk = '+n(result.stageB.deflection?.shrinkage)+' mm; w_total = '+n(result.stageB.deflection?.total)+' mm.</p></section>' : '') + result.edges.map(edge => '<p><strong>' +
        title(edge) + ' · ' + edge.status + '</strong></p>').join('');
  }

  function tocLinks(entries, prefix) {
    return '<ul>' + entries.map((item,index) => '<li><a href="#r' + prefix + '.' + (index+1) + '">' + prefix + '.' + (index+1) + ' ' + esc(item.title) + '</a></li>').join('') + '</ul>';
  }

  function html(result, live = false) {
    const p = result.input;
    function section(id, body) {
      const [, name] = sections.find(s => s[0] === id);
      return '<section id="r' + id + '"><h2>' + id + ' ' + name + '</h2>' + body + '</section>';
    }
    const tocEdge = edge => {
      const id = edge.id === 'free' ? '3' : '4';
      const titleText=id==='3'?'Krawędź swobodna':'Podpora skrajna';
      return '<li><a href="#r'+id+'">'+id+' '+titleText+'</a><ul>' + edge.layers.map((layer,i) => {
        const prefix=id+'.'+(i+1), name=layerName(layer.key).toLowerCase();
        return '<li><a href="#r'+prefix+'">'+prefix+' Zbrojenie '+name+'</a>'+tocLinks(layer.entries,prefix)+'</li>';
      }).join('')+'<li><a href="#r'+id+'.3">'+id+'.3 Geometria i zakres kontroli</a>'+tocLinks([...edge.geometry,...edge.checks],id+'.3')+'</li></ul></li>';
    };
    const edgeSections = result.edges.map(edge => {
      const id=edge.id==='free'?'3':'4';
      return section(id, edge.layers.map((layer,i) => '<h3 id="r'+id+'.'+(i+1)+'">'+id+'.'+(i+1)+' Zbrojenie '+layerName(layer.key).toLowerCase()+'</h3>'+operations(layer.entries,id+'.'+(i+1))).join('')+'<h3 id="r'+id+'.3">'+id+'.3 Geometria i zakres kontroli</h3>'+operations([...edge.geometry,...edge.checks],id+'.3'));
    }).join('');
    const tocItems = [
      '<li><a href="#r1">1 Dane wejściowe</a></li>',
      '<li><a href="#r2">2 Podstawa normowa i założenia</a>'+tocLinks(result.common,'2')+'</li>',
      ...(result.reverseLoad ? ['<li><a href="#r2r">2r Granica obciążenia od zbrojenia</a><ul>'+tocLinks(result.reverseLoad.operations,'2r')+'</ul></li>'] : []),
      ...(result.sgu ? ['<li><a href="#rsgu">SGU — wstępna ocena ugięcia</a><ul>'+tocLinks(result.sgu.operations,'sgu')+'</ul></li>'] : []),
      ...(result.stageB ? ['<li><a href="#rstageb">Stage B — ugięcie EC2 §7.4</a><ul>'+tocLinks(result.stageB.operations||[],'stageb')+'</ul></li>'] : []),
      ...[...result.edges].sort((a,b)=>a.id.localeCompare(b.id)).map(tocEdge),
      '<li><a href="#r5">5 Zestawienie wyników</a></li>',
      '<li><a href="#r6">6 Wnioski</a></li>',
      '<li><a href="#r7">7 Spis treści</a></li>',
      '<li><a href="#r8">8 Źródła</a><ul>'+sources.map(([name,url])=>'<li><a href="'+url+'">'+esc(name)+'</a></li>').join('')+'</ul></li>'
    ].join('');
    return '<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Raport · Kalkulator EC2</title><style>' + reportCss + '</style><body><main><h1>Obliczenia krawędzi płyty</h1>' +
      (live ? '<button id="print">Drukuj</button> <button id="copy">Kopiuj raport i wzory</button> <output id="feedback"></output>' : '') +
      section('1','<p>Pasmo 1 m · kierunek '+esc(p.direction)+' · '+esc(p.concrete)+' / '+esc(p.steel)+'</p><details open><summary>Dane obliczenia (JSON)</summary><pre>' +
        esc(JSON.stringify(p,null,2)) + '</pre></details>') +
      section('2','<p>EN 1992-1-1:2004 · załącznik krajowy: '+esc(p.annex || 'nieokreślony')+
        '. Parametry liczbowe wpisuje użytkownik i sprawdza ich zgodność z załącznikiem.</p>' + operations(result.common,'2')) +
      (result.reverseLoad ? section('2r','<p><strong>'+esc(result.reverseLoad.status)+'</strong> · '+esc(result.reverseLoad.model || 'Model niedostępny')+'</p>'+operations(result.reverseLoad.operations||[],'2r')+
        (result.reverseLoad.errors?.length ? '<p><strong>Braki i ograniczenia danych:</strong> '+esc(result.reverseLoad.errors.join(' '))+'</p>' : '')+
        '<ul>'+ (result.reverseLoad.limitations||[]).map(note=>'<li>'+esc(note)+'</li>').join('') +'</ul>') : '') +
      (result.sgu ? '<section id="rsgu"><h2>SGU — wstępna ocena ugięcia płyty · '+esc(result.sgu.status)+'</h2>'+operations(result.sgu.operations,'sgu')+'<ul>'+result.sgu.notes.map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul></section>' : '') +
      (result.stageB ? '<section id="rstageb"><h2>Stage B — ugięcie według EN 1992-1-1:2004, §7.4 · '+esc(result.stageB.status)+'</h2><p>w_mech = '+n(result.stageB.deflection?.mechanical)+' mm; w_sk = '+n(result.stageB.deflection?.shrinkage)+' mm; w_total = '+n(result.stageB.deflection?.total)+' mm.</p>'+operations(result.stageB.operations||[],'stageb')+'<ul>'+[...(result.stageB.errors||[]),...(result.stageB.limitations||[])].map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul></section>' : '') +
      edgeSections + section('5',summary(result) + svg(result)) +
      section('6','<p><strong>Wynik całościowy: '+esc(result.status)+'</strong></p>'+result.edges.map(edge => '<p><strong>'+title(edge)+' · '+edge.status+'</strong></p>').join('') +
        '<p>Wyniki odnoszą się do wskazanych lokalnych modeli. Przed zastosowaniem sprawdź obciążenia, SGU, ścinanie, skręcanie i detal na podstawie projektu.</p>') +
      section('7','<ul>'+tocItems+'</ul>') +
      section('8','<ul>'+sources.map(([name,url])=>'<li><a href="'+url+'">'+name+'</a></li>').join('')+'</ul>') +
      '</main></body></html>';
  }
  root.EC2Report = { html, summary };
})(globalThis);
