(function (root) {
  'use strict';
  const n = root.EC2.number;
  const ink = '#16313d', muted = '#4f6269', base = '#166575', add = '#a64c27';
  const esc = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const label = (x, y, value, size = 14, color = ink) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + color + '">' + esc(value) + '</text>';
  const line = (x1,y1,x2,y2,stroke = muted,width = 1,dash = '') =>
    '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '" stroke-width="' + width + '" stroke-dasharray="' + dash + '"/>';
  const rect = (x,y,w,h,fill) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="#8da3ab"/>';
  const dim = (x,y,w) => line(x,y,x+w,y) + line(x,y-5,x,y+5) + line(x+w,y-5,x+w,y+5);
  const title = edge => edge.id === 'free' ? 'A · Krawędź swobodna' : 'B · Podpora skrajna';
  const layerName = key => key === 'top' ? 'Górne' : 'Dolne';
  const mm = value => Number.isFinite(value) ? n(value) + ' mm' : 'brak danych';

  function section(result, edge) {
    const p = result.input, free = edge.id === 'free';
    const ring = p.ringWidth ?? p.h;
    const ringH = p.ringHeight ?? p.h;
    const width = Math.max(ring * 2.5, 800);
    const scale = Math.min(290 / width, 105 / Math.max(p.h, ringH));
    const x = 26, y = 55, w = width * scale, h = p.h * scale, rw = ring * scale;
    const left = free ? x : x + w - rw;
    const face = free ? left + rw : left;
    const wall = Math.min(w, (p.wall ?? ring) * scale);
    const wallX = Math.min(x+w-wall, Math.max(x, left + (rw-wall)/2));
    let out = label(x, 26, title(edge), 17);
    if (!free) out += rect(wallX,y+ringH*scale,wall,38,'#dbccc0');
    out += rect(x,y,w,h,'#eef4f3') + rect(left,y,rw,ringH*scale,'#dce8e7');
    out += line(face,y-8,face,y+Math.max(h,ringH*scale)+6,muted,1,'4 3');
    edge.layers.forEach(layer => layer.bars.forEach(bar => {
      const original = p[layer.key];
      const axis = original.axis ?? p.cover + bar.phi / 2;
      const ly = layer.key === 'top' ? y + axis * scale : y + h - axis * scale;
      const from = free ? x + p.cover*scale : x + w - p.cover*scale;
      const to = free ? x + w - 9 : x + 9;
      const color = bar.type === 'podstawowe' ? base : add;
      out += line(from,ly,to,ly,color,Math.max(1.7,bar.phi*scale),bar.type === 'podstawowe' ? '' : '6 4');
    }));
    const dy = 205;
    out += dim(left,dy,rw) + label(x,dy+22,'Wieniec b: ' + mm(p.ringWidth) + ' · h: ' + mm(p.ringHeight),12);
    out += label(x,dy+42,'Płyta h = ' + n(p.h) + ' mm · c_nom = ' + n(p.cover) + ' mm',12);
    out += label(x,dy+62,free ? 'Wieniec bez podpory' : 'Ściana: ' + mm(p.wall) + ' · l_eff: ' + mm(p.leff),12);
    if (!free && p.partial) {
      out += label(x,dy+82,'Zasięg od lica: ' + mm(p.extension),12);
      if (Number.isFinite(p.extension) && p.extension > 0) dimAtFace();
    }
    function dimAtFace() {
      const shown = Math.min(face - x, p.extension * scale);
      out += dim(face - shown,y - 14,shown);
    }
    return out;
  }

  function plan(layer, y) {
    const start = 46, end = 690, original = layer.bars[0];
    let out = label(26,y,layerName(layer.key) + ' · rozkład w planie',16);
    if (!original) return out + label(26,y+26,'Brak prętów w przekroju.');
    const ratio = (end - start) / 4;
    for (let i=0; i<=4; i++) {
      const x = start + i*ratio;
      out += line(x,y+15,x,y+78,base,Math.max(2,original.phi/3));
      if (layer.chosen && i<4) out += line(x+ratio/2,y+15,x+ratio/2,y+78,add,Math.max(2,layer.chosen/3),'7 4');
    }
    out += dim(start,y+88,ratio) + label(start,y+109,'Ø' + original.phi + ' co ' + n(original.spacing) + ' mm',13,base);
    if (layer.chosen) out += label(290,y+109,'Ø' + layer.chosen + ' co ' + n(original.spacing) + ' mm; wynikowo ' + n(layer.pitch) + ' mm',13,add);
    return out;
  }

  function anchorage(bar, y) {
    const path = bar.path;
    const bent = path?.shape === 'bend90' && bar.available !== null;
    const r = bent ? (path.mandrel + bar.phi)/2 : 0;
    const scale = bent ? Math.min(470/Math.max(1,path.straight+r), 58/Math.max(1,path.tail+r)) : 470/Math.max(1,bar.adopted,bar.available ?? 0);
    const x = 46, by = y+36, length = bent ? path.straight*scale : (bar.available ?? bar.adopted)*scale;
    const color = bar.type === 'podstawowe' ? base : add;
    let out = label(26,y,bar.type + ' Ø' + bar.phi + ' · l_bd = ' + n(bar.adopted) + ' mm · l_dost = ' + mm(bar.available),14);
    out += line(x,by-17,x,by+14,muted,1,'4 3') + label(x,by-21,'Początek zakotwienia',11);
    if (bent) {
      const radius = r*scale;
      out += '<path d="M '+x+' '+by+' h '+length+' a '+radius+' '+radius+' 0 0 1 '+radius+' '+radius+' v '+path.tail*scale+'" fill="none" stroke="'+color+'" stroke-width="4"/>';
      out += label(538,by,'Trzpień Ø' + n(path.mandrel) + ' mm',12);
    } else out += line(x,by,x+length,by,color,4,bar.available === null ? '8 5' : '');
    return out + label(538,by+23,bar.status,11);
  }

  function svg(result) {
    const p = result.input;
    let content = '<title id="svg-title">Schemat zbrojenia i zakotwienia płyty</title>';
    content += label(26,35,'Zbrojenie krawędzi płyty · kierunek ' + p.direction,22);
    content += label(26,62,'Schematy ideowe · długości rysunkowe nie wyznaczają rozpiętości',14,muted);
    result.edges.forEach(edge => {
      content += '<g transform="translate('+ (edge.id === 'free' || result.edges.length === 1 ? 0 : 360) +' 76)">' + section(result,edge) + '</g>';
    });
    let y = 395;
    for (const edge of result.edges) {
      content += label(26,y,title(edge),19);
      y += 34;
      for (const layer of edge.layers) {
        content += plan(layer,y);
        y += 143;
        for (const bar of layer.detail) { content += anchorage(bar,y); y += 113; }
      }
    }
    content += '<a href="https://www.romatrestrutture.eu/wp-content/uploads/2018/02/EN1992-1-1_2004.pdf">' +
      label(26,y+10,'EN 1992-1-1:2004 · detale i zakotwienie',13,base) + '</a>';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="'+(y+36)+'" viewBox="0 0 720 '+(y+36)+'" role="img" aria-labelledby="svg-title" font-family="system-ui, sans-serif">' +
      '<rect width="100%" height="100%" fill="white"/>' + content + '</svg>';
  }

  root.EC2Drawing = { svg, title, layerName, esc };
})(globalThis);
