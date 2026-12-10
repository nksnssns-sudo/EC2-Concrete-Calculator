(function (root) {
  'use strict';
  const n = root.EC2.number;
  const ink = '#16313d', muted = '#4f6269', base = '#166575', add = '#a64c27', fail = '#b42318', cage = '#ad7412';
  const finite = Number.isFinite;
  const esc = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const label = (x, y, value, size = 14, color = ink, anchor = 'start') => '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" font-size="' + size + '" fill="' + color + '">' + esc(value) + '</text>';
  const line = (x1,y1,x2,y2,stroke = muted,width = 1,dash = '') =>
    '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + stroke + '" stroke-width="' + width + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
  const rect = (x,y,w,h,fill,stroke='#8da3ab',dash='') => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const dim = (x1,y,x2) => line(x1,y,x2,y,muted,1) + line(x1,y-5,x1,y+5,muted,1) + line(x2,y-5,x2,y+5,muted,1);
  const title = edge => edge.id === 'free' ? 'A · Wieniec bez podpory · krawędź swobodna' : 'B · Podpora skrajna na ścianie';
  const layerName = key => key === 'top' ? 'Górne' : 'Dolne';
  const mm = value => finite(value) ? n(value) + ' mm' : 'brak danych';
  const statusColor = value => value === 'NIE SPEŁNIA' ? fail : value === 'SPEŁNIA' ? base : cage;

  function section(result, edge, top, width) {
    const p=result.input, free=edge.id==='free', ringW=p.ringWidth, ringH=p.ringHeight, slabW=p.b, slabH=p.h;
    let out=label(30,top+22,title(edge),18);
    if(!finite(ringW) || !finite(ringH)) {
      out+=label(32,top+55,'Przekrój wieńca pominięty: wymagane rzeczywiste b_w i h_w.',13,cage);
      out+=label(32,top+78,'Płyta: h = '+mm(slabH)+' · pasmo obliczeniowe: b = '+mm(slabW),13);
      if(!free) out+=label(32,top+101,'Ściana: b = '+mm(p.wall)+' · początek = '+mm(p.wallOffset),13);
      return out;
    }
    const wallKnown=!free && finite(p.wall) && finite(p.wallOffset);
    const wallEnd=wallKnown?p.wallOffset+p.wall:null;
    const low=Math.min(-slabW,0,wallKnown?p.wallOffset:0), high=Math.max(ringW,wallKnown?wallEnd:ringW);
    const scale=Math.min((width-130)/Math.max(1,high-low),125/Math.max(slabH,ringH));
    const x0=80, y0=top+48, right=free?x0+(high-low)*scale:x0+(high-low)*scale;
    const screenX=local=>free?x0+(local-low)*scale:x0+(high-local)*scale;
    const xA=screenX(-slabW), xB=screenX(0), xC=screenX(ringW);
    out+=rect(Math.min(xA,xB),y0,Math.abs(xB-xA),slabH*scale,'#eef4f3');
    out+=rect(Math.min(xB,xC),y0,Math.abs(xC-xB),ringH*scale,'#dce8e7');
    const contact=screenX(0);
    out+=line(contact,y0-7,contact,y0+Math.max(slabH,ringH)*scale+8,muted,1,'4 3');
    const rebarColor=bar=>bar.type==='podstawowe'?base:add;
    edge.layers.forEach(layer=>{
      const axis=layer.bars[0] ? (p[layer.key].axis ?? p.cover+p[layer.key].phi/2) : null;
      if(axis===null) return;
      const bar=layer.bars[0], yy=y0+(layer.key==='top'?axis:slabH-axis)*scale;
      out+=line(Math.min(xA,xB)+5,yy,Math.max(xA,xB)-5,yy,rebarColor(bar),Math.max(1.5,bar.phi*scale));
      out+=label(Math.min(xA,xB)+10,yy-5,layerName(layer.key)+' Ø'+bar.phi,11,rebarColor(bar));
      if(layer.chosen) out+=line(Math.min(xA,xB)+5,yy+(layer.key==='top'?7:-7),Math.max(xA,xB)-5,yy+(layer.key==='top'?7:-7),add,Math.max(1.5,layer.chosen*scale),'6 4');
    });
    if(wallKnown) {
      const wa=screenX(p.wallOffset), wb=screenX(wallEnd), wy=y0+ringH*scale+12;
      out+=line(wa,wy,wb,wy,'#755c4c',7);
      out+=line(wa,wy-8,wa,wy+8,'#755c4c',1)+line(wb,wy-8,wb,wy+8,'#755c4c',1);
      out+=label((wa+wb)/2,wy+21,'Ściana b = '+mm(p.wall)+' · zakres ['+n(p.wallOffset)+'; '+n(wallEnd)+'] mm',12,'#755c4c','middle');
    } else if(!free) out+=label(32,y0+ringH*scale+27,'Ściana nie narysowana: brak szerokości lub położenia.',12,cage);
    const dimY=y0+Math.max(slabH,ringH)*scale+37+(wallKnown?44:0);
    out+=dim(Math.min(xB,xC),dimY,Math.max(xB,xC))+label((xB+xC)/2,dimY+17,'b_w = '+mm(ringW),12,ink,'middle');
    out+=label(32,dimY+38,'h_w = '+mm(ringH)+' · h_płyty = '+mm(slabH)+' · b_pasma = '+mm(slabW),12);
    out+=label(32,dimY+57,'Początek x = 0 przy styku płyty z wieńcem; rysunek lokalny, bez skali długości przęsła.',11,muted);
    return out;
  }

  function plan(layer,y) {
    const x1=140,x2=740,bars=layer.bars;
    let out=label(32,y,layerName(layer.key)+' · układ w paśmie obliczeniowym',15);
    if(!bars.length) return out+label(32,y+24,'Brak prętów w tym przekroju.',12,muted);
    const color=bars[0].type==='podstawowe'?base:add;
    for(let i=0;i<=4;i++) out+=line(x1+(x2-x1)*i/4,y+12,x1+(x2-x1)*i/4,y+57,color,Math.max(2,bars[0].phi/3));
    if(layer.chosen) for(let i=0;i<4;i++) out+=line(x1+(x2-x1)*(i+.5)/4,y+12,x1+(x2-x1)*(i+.5)/4,y+57,add,Math.max(2,layer.chosen/3),'6 4');
    out+=dim(x1,y+68,x1+(x2-x1)/4)+label(x1,y+89,'Ø'+bars[0].phi+' co '+n(bars[0].spacing)+' mm · rozstaw sumaryczny '+mm(layer.pitch),12,color);
    if(layer.chosen) out+=label(495,y+89,'Dodane Ø'+layer.chosen+' · kolor pomarańczowy',12,add);
    return out;
  }

  function anchorage(bar, edge, top, width) {
    const model=bar.pathModel, input=bar.path||{}, isBent=model?.shape==='bend90', free=edge.id==='free';
    const stroke=bar.status==='NIE SPEŁNIA'?fail:(bar.type==='podstawowe'?base:add);
    let out=label(32,top+18,bar.type+' Ø'+bar.phi+' · l_bd = '+mm(bar.adopted)+' · l_dost = '+mm(bar.available),14);
    out+=label(width-32,top+18,bar.status,12,statusColor(bar.status),'end');
    if(!model || !finite(model.start) || !finite(model.y)) {
      out+=label(36,top+49,'Brak danych trasy — nie narysowano geometrii.',13,cage);
      return out+label(36,top+71,'Uzupełnij położenie początku i współrzędną osi pręta.',12,muted);
    }
    const ringW=finite(model.ringWidth)?model.ringWidth:null, ringH=finite(model.ringHeight)?model.ringHeight:null;
    const radiusBar=model.barRadius??model.radius??bar.phi/2;
    const routeXs=isBent?[model.start,model.tangentX,model.endX,model.minX??model.start-radiusBar,model.maxX??model.endX+radiusBar]:[model.start,model.end,model.minX??Math.min(model.start,model.end)-radiusBar,model.maxX??Math.max(model.start,model.end)+radiusBar];
    const transformed=routeXs.map(v=>free?v:(ringW===null?-v:ringW-v));
    const xMin=Math.min(0,...(ringW===null?[]:[0,ringW]),...transformed), xMax=Math.max(...(ringW===null?[]:[ringW]),...transformed);
    const yMin=Math.min(0,model.y,isBent?model.endY:model.y,model.minY??model.y-radiusBar), yMax=Math.max(ringH??0,model.y,isBent?model.endY:model.y,model.maxY??model.y+radiusBar);
    const xSpan=Math.max(1,xMax-xMin), ySpan=Math.max(1,yMax-yMin);
    const scale=Math.min((width-570)/xSpan,116/ySpan);
    const gx=104, gy=top+54;
    const sx=local=>{const x=free?local:(ringW===null?-local:ringW-local); return gx+(x-xMin)*scale;};
    const sy=local=>gy+(local-yMin)*scale;
    const rightX=gx+xSpan*scale, bottomY=gy+ySpan*scale;
    if(ringW!==null && ringH!==null) {
      const ra=sx(0),rb=sx(ringW);
      out+=rect(Math.min(ra,rb),sy(0),Math.abs(rb-ra),ringH*scale,'#eef4f3');
      const offset=finite(model.stirrupClear)?model.stirrupClear-(model.barRadius??model.radius):null;
      if(offset!==null && offset>=0 && 2*offset<ringW && 2*offset<ringH) {
        const ca=sx(offset),cb=sx(ringW-offset);
        out+=rect(Math.min(ca,cb),sy(offset),Math.abs(cb-ca),(ringH-2*offset)*scale,'none',cage,'5 4');
      } else if(!finite(model.stirrupDiameter)) {
        out+=label(Math.min(ra,rb)+5,sy(0)+15,'Ø strzemion brak — obwiednia nieznana',10,cage);
      }
      out+=dim(Math.min(ra,rb),bottomY+14,Math.max(ra,rb))+label((ra+rb)/2,bottomY+29,'b_w '+mm(ringW)+' · h_w '+mm(ringH),11,ink,'middle');
    } else out+=label(gx,gy+14,'Obrys betonu pominięty: brak rzeczywistych wymiarów wieńca.',11,cage);
    const cx=sx(model.start), cy=sy(model.y), barWidth=Math.max(1.5,bar.phi*scale);
    out+=line(cx,cy-12,cx,cy+13,muted,1,'4 3');
    if(isBent) {
      const tx=sx(model.tangentX), ex=sx(model.endX), ey=sy(model.endY), radius=model.radius*scale;
      const arcY=sy(model.y+(model.direction==='down'?model.radius:-model.radius));
      const dx=ex-tx, dy=arcY-sy(model.y), sweep=(model.direction==='down')===(free)?1:0;
      const arc=' a '+radius+' '+radius+' 0 0 '+sweep+' '+dx+' '+dy;
      out+='<path data-shape="bend90" data-edge="'+edge.id+'" data-start-x="'+model.start+'" data-end-x="'+model.endX+'" data-sweep="'+sweep+'" d="M '+cx+' '+cy+' L '+tx+' '+cy+arc+' L '+ex+' '+ey+'" fill="none" stroke="'+stroke+'" stroke-width="'+barWidth+'" stroke-linecap="round" stroke-linejoin="round"/>';
      // Dimensions are listed in the adjacent column to avoid crowding short, scaled arcs.
    } else {
      const ex=sx(model.end);
      out+='<path data-shape="straight" data-edge="'+edge.id+'" data-start-x="'+model.start+'" data-end-x="'+model.end+'" d="M '+cx+' '+cy+' L '+ex+' '+cy+'" fill="none" stroke="'+stroke+'" stroke-width="'+barWidth+'" stroke-linecap="round"/>';
    }
    out+=label(width-32,top+48,'Początek zakotwienia x = '+mm(model.start),11,ink,'end');
    out+=label(width-32,top+67,'L₁ = '+mm(isBent?Math.abs(model.tangentX-model.start):model.l1??model.end-model.start),11,muted,'end');
    if(isBent) {
      out+=label(width-32,top+86,'L₂ = '+mm(model.l2)+' · R = '+mm(model.radius),11,muted,'end');
      out+=label(width-32,top+105,'D trzpienia = '+mm(model.mandrel),11,muted,'end');
    }
    out+=label(width-32,top+124,'l_dost = '+mm(bar.available)+' · l_bd = '+mm(bar.adopted),11,ink,'end');
    out+=label(width-32,top+143,'c_req = '+mm(model.concreteCover??p.cover)+' · Ø strzemienia = '+mm(model.stirrupDiameter),10,muted,'end');
    out+=label(width-32,top+162,'Obwiednia strzemion: założona · położenie rzeczywistej klatki: '+(bar.path?.envelope==='pass'?'sprawdzone':'do potwierdzenia'),10,cage,'end');
    return out;
  }

  function svg(result) {
    const p=result.input, width=960;
    let content=label(32,33,'Zbrojenie krawędzi płyty · kierunek '+p.direction,22);
    content+=label(32,57,'Geometria z modelu obliczeniowego · długości rysunkowe nie wyznaczają rozpiętości',13,muted);
    let y=74;
    result.edges.forEach(edge=>{
      content+=section(result,edge,y,width);
      y+=finite(p.ringWidth)&&finite(p.ringHeight)?320:120;
      for(const layer of edge.layers) {
        content+=plan(layer,y); y+=112;
        for(const bar of layer.detail) { content+=anchorage(bar,edge,y,width); y+=230; }
      }
      y+=12;
    });
    content+=label(32,y+12,'Źródła normowe i objaśnienia',14);
    content+='<a href="https://www.romatrestrutture.eu/wp-content/uploads/2018/02/EN1992-1-1_2004.pdf">'+label(32,y+34,'EN 1992-1-1:2004 · §8.3–8.4 · zagięcia i zakotwienie',12,base)+'</a>';
    content+='<a href="https://usingeurocodes.com/en/eurocode-2-1-1/Detailing/basic-anchorage-length">'+label(32,y+54,'Objaśnienie długości podstawowej zakotwienia · EC2',12,base)+'</a>';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+(y+78)+'" viewBox="0 0 '+width+' '+(y+78)+'" role="img" aria-labelledby="svg-title" font-family="system-ui, sans-serif"><title id="svg-title">Rzeczywista geometria wieńca, ściany i zakotwienia</title><rect width="100%" height="100%" fill="white"/>'+content+'</svg>';
  }

  root.EC2Drawing = { svg, title, layerName, esc };
})(globalThis);
