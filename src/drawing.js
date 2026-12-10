(function (root) {
  'use strict';
  const n=root.EC2.number, finite=Number.isFinite;
  const ink='#16313d', muted='#4f6269', base='#166575', add='#a64c27', fail='#b42318', cage='#ad7412';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const label=(x,y,value,size=13,color=ink,anchor='start',attrs='')=>'<text '+attrs+' x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="'+color+'">'+esc(value)+'</text>';
  const line=(x1,y1,x2,y2,stroke=muted,width=1,dash='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+stroke+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const rect=(x,y,w,h,fill,stroke='#8da3ab',dash='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const dim=(x1,y,x2)=>line(x1,y,x2,y,muted,1)+line(x1,y-5,x1,y+5,muted,1)+line(x2,y-5,x2,y+5,muted,1);
  const vdim=(x,y1,y2)=>line(x,y1,x,y2,muted,1)+line(x-5,y1,x+5,y1,muted,1)+line(x-5,y2,x+5,y2,muted,1);
  const drawingNumber=value=>finite(value)?new Intl.NumberFormat('pl-PL',{maximumFractionDigits:2,useGrouping:false}).format(value):'brak danych';
  const mm=value=>finite(value)?drawingNumber(value)+' mm':'brak danych';
  const title=edge=>edge.id==='free'?'A · Wieniec bez podpory · krawędź swobodna':'B · Podpora skrajna na ścianie';
  const layerName=key=>key==='top'?'Górne':'Dolne';
  const statusColor=status=>status==='NIE SPEŁNIA'?fail:status==='SPEŁNIA'?base:cage;

  function routeData(model,edge,sx,sy) {
    if(!model || !finite(model.start) || !finite(model.y)) return null;
    if(model.shape==='bend90') {
      const tx=sx(model.tangentX), ex=sx(model.endX), cy=sy(model.y), ey=sy(model.endY);
      const radius=model.radius;
      const arcY=sy(model.y+(model.direction==='down'?radius:-radius));
      const sweep=(model.direction==='down')===(edge.id==='free')?1:0;
      return {d:'M '+sx(model.start)+' '+cy+' L '+tx+' '+cy+' a '+(radius*Math.abs(sx(model.endX)-sx(model.tangentX))/Math.max(1,Math.abs(model.endX-model.tangentX)))+' '+(radius*Math.abs(sx(model.endX)-sx(model.tangentX))/Math.max(1,Math.abs(model.endX-model.tangentX)))+' 0 0 '+sweep+' '+(ex-tx)+' '+(arcY-cy)+' L '+ex+' '+ey,sweep};
    }
    if(model.shape==='straight' && finite(model.end)) return {d:'M '+sx(model.start)+' '+sy(model.y)+' L '+sx(model.end)+' '+sy(model.y),sweep:null};
    return null;
  }

  function section(result,edge,top,width) {
    const p=result.input, free=edge.id==='free', illustrativeLength=800;
    let out=label(30,top+22,title(edge),18);
    const models=edge.layers.flatMap(layer=>layer.detail.map(bar=>({layer,bar,model:bar.pathModel}))).filter(x=>x.model);
    const ringWidthKnown=finite(p.ringWidth)&&p.ringWidth>0, ringHeightKnown=finite(p.ringHeight)&&p.ringHeight>0;
    const ringWidthView=ringWidthKnown?p.ringWidth:200, ringHeightView=ringHeightKnown?p.ringHeight:200;
    const slabHeightView=finite(p.h)&&p.h>0?p.h:160;
    const wallWidthKnown=finite(p.wall)&&p.wall>0, wallOffsetKnown=finite(p.wallOffset);
    const wallOffsetView=wallOffsetKnown?p.wallOffset:0, wallWidthView=wallWidthKnown?p.wall:120;
    const wallEndView=wallOffsetView+wallWidthView, wallShown=edge.id==='support';
    const wallKnown=wallShown&&wallWidthKnown&&wallOffsetKnown, wallEnd=wallKnown?wallEndView:null;
    const wallDepthView=120; // Graphic placeholder only; no wall height is an input.
    const xBounds=[-illustrativeLength,0,ringWidthView];
    if(wallShown) xBounds.push(wallOffsetView,wallEndView);
    for(const {model} of models) xBounds.push(model.minX??model.start,model.maxX??model.endX??model.end);
    const lo=Math.min(...xBounds),hi=Math.max(...xBounds);
    const yBounds=[0,slabHeightView,ringHeightView];
    if(wallShown)yBounds.push(ringHeightView+wallDepthView);
    for(const {model} of models) yBounds.push(model.minY??model.y,model.maxY??model.endY??model.y);
    const yLo=Math.min(...yBounds),yHi=Math.max(...yBounds), ySpan=Math.max(1,yHi-yLo);
    const scale=Math.min((width-130)/Math.max(1,hi-lo),160/ySpan), x0=78, y0=top+46;
    const sx=local=>free?x0+(local-lo)*scale:x0+(hi-local)*scale;
    const sy=local=>y0+(local-yLo)*scale;
    const slabA=sx(-illustrativeLength),slabB=sx(0),ringA=sx(0),ringB=sx(ringWidthView);
    out+=rect(Math.min(slabA,slabB),sy(0),Math.abs(slabB-slabA),slabHeightView*scale,'#eef4f3');
    out+=rect(Math.min(ringA,ringB),sy(0),Math.abs(ringB-ringA),ringHeightView*scale,'#dce8e7');
    out+=line(sx(0),sy(yLo)-7,sx(0),sy(yHi)+7,muted,1,'4 3');
    out+=label(sx(0),sy(yLo)-10,'x = 0',10,muted,'middle');

    edge.layers.forEach(layer=>{
      const primary=layer.bars.find(bar=>bar.type==='podstawowe')||layer.bars[0];
      if(!primary) return;
      const axis=finite(p[layer.key].axis)?p[layer.key].axis:null;
      if(axis===null) { out+=label(Math.min(slabA,slabB)+8,sy(layer.key==='top'?p.cover:slabHeightView-p.cover),layerName(layer.key)+' · oś nieokreślona',10,muted); return; }
      const explicitAxis=p[layer.key].axisMode==='manual';
      const axisY=layer.key==='top'?axis:slabHeightView-axis, yy=sy(axisY), color=primary.type==='podstawowe'?base:add;
      out+='<line data-section-reinforcement="'+layer.key+'" x1="'+Math.min(slabA,slabB)+'" y1="'+yy+'" x2="'+Math.max(slabA,slabB)+'" y2="'+yy+'" stroke="'+color+'" stroke-width="'+Math.max(1.5,primary.phi*scale)+'"/>';
      out+=label(Math.min(slabA,slabB)+8,yy-5,layerName(layer.key)+' Ø'+primary.phi,11,color);
      out+=label(Math.min(slabA,slabB)+8,yy+13,(explicitAxis?'oś ręczna':'oś automatyczna')+' od góry = '+mm(axisY),10,muted);
    });

    const coverModel=models.find(x=>finite(x.model.stirrupClear)&&finite(x.model.barRadius))?.model;
    const assumedCageInset=coverModel?coverModel.stirrupClear-coverModel.barRadius:null;
    if(finite(assumedCageInset)&&assumedCageInset>=0&&2*assumedCageInset<ringWidthView&&2*assumedCageInset<ringHeightView) {
      const ca=sx(assumedCageInset),cb=sx(ringWidthView-assumedCageInset);
      out+=rect(Math.min(ca,cb),sy(assumedCageInset),Math.abs(cb-ca),(ringHeightView-2*assumedCageInset)*scale,'none',cage,'5 4');
    }
    models.forEach(({layer,bar,model})=>{
      const route=routeData(model,edge,sx,sy);
      if(!route) return;
      const stroke=bar.status==='NIE SPEŁNIA'?fail:bar.type==='podstawowe'?base:add;
      out+='<path data-section-route="'+edge.id+'" data-layer="'+layer.key+'" data-shape="'+model.shape+'" data-start-x="'+model.start+'" data-end-x="'+(model.endX??model.end)+'" d="'+route.d+'" fill="none" stroke="'+stroke+'" stroke-width="'+Math.max(1.5,bar.phi*scale)+'" stroke-linecap="round" stroke-linejoin="round"/>';
    });

    const chartBottom=sy(yHi), contactY=sy(ringHeightView);
    if(wallShown) {
      const wa=sx(wallOffsetView),wb=sx(wallEndView), wallBottom=sy(ringHeightView+wallDepthView);
      out+=rect(Math.min(wa,wb),contactY,Math.abs(wb-wa),wallBottom-contactY,'#c9ced4','#89949f');
      for(let i=1;i<=3;i++) out+=line(Math.min(wa,wb),contactY+i*(wallBottom-contactY)/4,Math.max(wa,wb),contactY+i*(wallBottom-contactY)/4,'#89949f',1);
      out+=line(wa,contactY,wb,contactY,'#755c4c',5);
      out+=label((wa+wb)/2,wallBottom+15,'Ściana · b = '+mm(p.wall),10,'#4f6269','middle');
    }
    let noteY=chartBottom+31;
    if(wallKnown) { out+=label(32,noteY,'Kontakt ściany z dolnym licem wieńca · b = '+mm(p.wall)+' · zakres ['+drawingNumber(p.wallOffset)+'; '+drawingNumber(wallEnd)+'] mm',12,'#755c4c'); noteY+=18; }
    else if(edge.id==='support') { out+=label(32,noteY,'Ściana pokazana orientacyjnie; b = '+mm(p.wall)+' · przesunięcie = '+mm(p.wallOffset)+' · wysokość niezwymiarowana.',12,cage); noteY+=18; }
    out+=label(32,noteY,'Długość szkicu płyty = '+illustrativeLength+' mm (wyłącznie ilustracyjna) · h_płyty = '+mm(p.h)+' · b obliczeniowe = '+mm(p.b),12);
    noteY+=18;
    out+=label(32,noteY,'Wieniec: b_w = '+mm(p.ringWidth)+' · h_w = '+mm(p.ringHeight)+' · skala x/y jednakowa.'+(!ringWidthKnown||!ringHeightKnown?' Brakujący wymiar obrysu jest orientacyjny.':''),12);
    noteY+=18;
    out+=label(32,noteY,'l_geom = '+mm(p.lGeom)+' · l_n = '+mm(p.ln)+' (nie są wzajemnie wyznaczane).',11,muted); noteY+=16;
    out+=label(32,noteY,'Trajektoria od x_pocz pokazana z pathModel; ciągłość z prętami płyty nie jest potwierdzona.',11,muted,'start','data-label="section-footnote-'+edge.id+'"');
    noteY+=20;
    if(edge.layers.some(layer=>layer.chosen)) { out+=label(32,noteY,'Osi prętów dodatkowych w płycie nie podano; trasa zakotwienia nie potwierdza ich ciągłości ze zbrojeniem płyty.',11,muted); noteY+=16; }
    for(const {layer,bar,model} of models) {
      const detail=layerName(layer.key).toLowerCase()+' '+bar.type+' Ø'+bar.phi+' · x_pocz '+mm(model.start)+' · '+bar.status;
      out+=label(32,noteY,detail,11,statusColor(bar.status)); noteY+=16;
    }
    if(models.length<edge.layers.reduce((sum,layer)=>sum+layer.detail.length,0)) {
      out+=label(32,noteY,'Trasy bez kompletnych współrzędnych pominięto; sprawdź osobne bloki geometrii.',11,cage); noteY+=16;
    }
    if(finite(assumedCageInset)) { out+=label(32,noteY,'Linia przerywana: założona obwiednia strzemion, nie potwierdzenie rzeczywistej kolizji.',11,cage); noteY+=16; }
    return {markup:out,height:noteY-top+18};
  }

  function plan(layer,edge,y,width) {
    const bars=layer.bars, baseBar=bars.find(bar=>bar.type==='podstawowe')||bars[0], addedBar=bars.find(bar=>bar.type==='dodatkowe');
    let out=label(32,y,layerName(layer.key)+' · układ powtarzalny w planie',15,ink,'start','data-label="plan-title-'+edge.id+'-'+layer.key+'"');
    if(!baseBar) return {markup:out+label(32,y+24,'Brak prętów w tym przekroju.',12,muted),height:52};
    const spacing=baseBar.spacing, span=2*spacing, x0=180, scale=Math.min(560/span,1.3), xAt=offset=>x0+offset*scale, yy=y+37;
    for(let i=0;i<=2;i++) {
      const pos=i*spacing;
      out+='<line data-plan-type="basic" data-edge="'+edge.id+'" data-layer="'+layer.key+'" data-position-mm="'+pos+'" x1="'+xAt(pos)+'" y1="'+yy+'" x2="'+xAt(pos)+'" y2="'+(yy+48)+'" stroke="'+base+'" stroke-width="'+Math.max(1.5,baseBar.phi*scale)+'"/>';
      if(addedBar&&i<2) {
        const addedPos=pos+spacing/2;
        out+='<line data-plan-type="added" data-edge="'+edge.id+'" data-layer="'+layer.key+'" data-position-mm="'+addedPos+'" x1="'+xAt(addedPos)+'" y1="'+yy+'" x2="'+xAt(addedPos)+'" y2="'+(yy+48)+'" stroke="'+add+'" stroke-width="'+Math.max(1.5,addedBar.phi*scale)+'" stroke-dasharray="6 4"/>';
      }
    }
    const dimY=yy+59;
    out+=dim(xAt(0),dimY,xAt(spacing))+label((xAt(0)+xAt(spacing))/2,dimY+17,'s_podst = '+mm(spacing),11,base,'middle');
    if(addedBar) {
      const x1=xAt(spacing/2),x2=xAt(spacing*1.5), ay=dimY+35;
      out+=dim(x1,ay,x2)+label((x1+x2)/2,ay+17,'s_dod = '+mm(addedBar.spacing)+' · s_wyn = '+mm(layer.pitch),11,add,'middle');
    } else out+=label(xAt(spacing)+18,dimY+17,'Brak prętów dodatkowych.',11,muted);
    out+=label(32,addedBar?ayBottom():dimY+37,'Schemat okresowy · rozmieszczenie końców w rzeczywistym paśmie nie jest określone.',10,muted);
    return {markup:out,height:addedBar?186:153};
    function ayBottom(){return dimY+70;}
  }

  function anchorage(bar,edge,top,width) {
    const model=bar.pathModel, bent=model?.shape==='bend90';
    let out=label(32,top+20,bar.type+' Ø'+bar.phi+' · l_bd = '+mm(bar.adopted)+' · l_dost = '+mm(bar.available),14);
    out+=label(width-32,top+20,bar.status,12,statusColor(bar.status),'end');
    if(!model||!finite(model.start)||!finite(model.y)) {
      out+=label(36,top+48,'Brak kompletnych danych trasy — nie narysowano ścieżki.',13,cage);
      out+=label(36,top+68,'Dostępna długość: '+mm(bar.available)+' · wymagana: '+mm(bar.adopted)+'.',12,muted);
      return {markup:out,height:88};
    }
    const free=edge.id==='free',ringW=finite(model.ringWidth)?model.ringWidth:null,ringH=finite(model.ringHeight)?model.ringHeight:null;
    const barR=model.barRadius??model.radius??bar.phi/2;
    const rawXs=bent?[model.start,model.tangentX,model.endX,model.minX??model.start-barR,model.maxX??model.endX+barR]:[model.start,model.end,model.minX??Math.min(model.start,model.end)-barR,model.maxX??Math.max(model.start,model.end)+barR];
    const txs=rawXs.map(v=>free?v:(ringW===null?-v:ringW-v));
    const xMin=Math.min(0,...(ringW===null?[]:[0,ringW]),...txs),xMax=Math.max(...(ringW===null?[]:[ringW]),...txs);
    const yMin=Math.min(0,model.minY??model.y-barR),yMax=Math.max(ringH??0,model.maxY??model.endY??model.y+barR);
    const xSpan=Math.max(1,xMax-xMin),ySpan=Math.max(1,yMax-yMin),scale=Math.min(360/xSpan,200/ySpan),gx=62,gy=top+48;
    const sx=local=>{const x=free?local:(ringW===null?-local:ringW-local);return gx+(x-xMin)*scale;},sy=local=>gy+(local-yMin)*scale;
    const bottom=gy+ySpan*scale;
    if(ringW!==null&&ringH!==null) {
      const ra=sx(0),rb=sx(ringW),left=Math.min(ra,rb),right=Math.max(ra,rb),topY=sy(0),bottomY=sy(ringH);
      out+=rect(left,topY,right-left,bottomY-topY,'#eef4f3');
      const offset=finite(model.stirrupClear)?model.stirrupClear-barR:null;
      if(finite(offset)&&offset>=0&&2*offset<ringW&&2*offset<ringH) {
        const ca=sx(offset),cb=sx(ringW-offset);
        out+=rect(Math.min(ca,cb),sy(offset),Math.abs(cb-ca),(ringH-2*offset)*scale,'none',cage,'5 4');
      }
      out+=dim(left,bottomY+14,right)+label((left+right)/2,bottomY+30,'b_w '+mm(ringW)+' · h_w '+mm(ringH),11,ink,'middle');
      out+=vdim(left-14,topY,bottomY);
    } else out+=label(gx,gy+15,'Obrys betonu pominięty: brak rzeczywistych wymiarów wieńca.',11,cage);
    const route=routeData(model,edge,sx,sy),stroke=bar.status==='NIE SPEŁNIA'?fail:bar.type==='podstawowe'?base:add;
    if(route) out+='<path data-shape="'+model.shape+'" data-edge="'+edge.id+'" data-start-x="'+model.start+'" data-end-x="'+(model.endX??model.end)+'"'+(route.sweep===null?'':' data-sweep="'+route.sweep+'"')+' d="'+route.d+'" fill="none" stroke="'+stroke+'" stroke-width="'+Math.max(1.5,bar.phi*scale)+'" stroke-linecap="round" stroke-linejoin="round"/>';
    const textX=470;
    out+=label(textX,top+52,'Początek x = '+mm(model.start),12,ink);
    out+=label(textX,top+76,'L₁ = '+mm(bent?Math.abs(model.tangentX-model.start):model.l1??model.end-model.start),12,muted);
    let row=top+100;
    if(bent) { out+=label(textX,row,'L₂ = '+mm(model.l2)+' · R = '+mm(model.radius),12,muted); row+=24; out+=label(textX,row,'D trzpienia = '+mm(model.mandrel),12,muted); row+=24; }
    out+=label(textX,row,'l_dost = '+mm(bar.available)+' · l_bd = '+mm(bar.adopted),12,ink); row+=24;
    out+=label(textX,row,'c_req = '+mm(model.concreteCover??resultCover(bar))+' · Ø strzemienia = '+mm(model.stirrupDiameter),11,muted); row+=24;
    const assumed=finite(model.stirrupClear)?'obwiednia c_req + Østrz założona':'obwiednia strzemion nieznana';
    out+=label(textX,row,assumed+' · rzeczywiste kolizje: '+(bar.path?.envelope==='pass'?'sprawdzone':'do potwierdzenia'),11,cage);
    return {markup:out,height:Math.max(gy-top+ySpan*scale+48,row-top+26)};
    function resultCover(item){return item.path?.coverRequired??item.path?.coverActual;}
  }

  function svg(result) {
    const width=960,p=result.input;
    let content=label(32,33,'Zbrojenie krawędzi płyty · kierunek '+p.direction,22)+label(32,57,'Geometria z pathModel · odcinek płyty na rozcięciu jest jawnie ilustracyjny',13,muted);
    let y=76;
    for(const edge of result.edges) {
      const sectionBlock=section(result,edge,y,width);
      content+=sectionBlock.markup; y+=sectionBlock.height+20;
      for(const layer of edge.layers) {
        const planBlock=plan(layer,edge,y,width);
        content+=planBlock.markup; y+=planBlock.height+12;
        for(const bar of layer.detail) {
          const detail=anchorage(bar,edge,y,width);
          content+=detail.markup; y+=detail.height+14;
        }
      }
      y+=10;
    }
    content+=label(32,y+14,'Źródła normowe i objaśnienia',14);
    content+='<a href="https://www.romatrestrutture.eu/wp-content/uploads/2018/02/EN1992-1-1_2004.pdf">'+label(32,y+37,'EN 1992-1-1:2004 · §8.3–8.4 · zagięcia i zakotwienie',12,base)+'</a>';
    content+='<a href="https://usingeurocodes.com/en/eurocode-2-1-1/Detailing/basic-anchorage-length">'+label(32,y+59,'Objaśnienie długości podstawowej zakotwienia · EC2',12,base)+'</a>';
    const height=y+86;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="img" aria-labelledby="svg-title" font-family="system-ui, sans-serif"><title id="svg-title">Geometria wieńca, ściany i obliczonej trasy zakotwienia</title><rect width="100%" height="100%" fill="white"/>'+content+'</svg>';
  }

  root.EC2Drawing={svg,title,layerName,esc};
})(globalThis);
