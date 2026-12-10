const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { calculate, calculateSgu, ecmFromClass, defaults, area, density, steelArea, PASS, FAIL, REVIEW, NA } = require('../src/core');
const fixture = require('../TEST_CASES.json');

function close(actual, expected) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-8,
    `expected ${expected}, got ${actual}`);
}

test('SGU elastic strip examples use Chodor equivalent span and required units', () => {
  const shared={...structuredClone(defaults),plateWork:'perimeter',lx:6000,ly:4000,h:240};
  const data={loadMode:'direct',pqp:8,ecm:31000,ecmReason:'uzgodniono z klasą C25/30',phi:2,fctEff:2.6,limitConfirmed:true};
  const perimeter=calculateSgu(shared,data);
  close(perimeter.length,3512); close(perimeter.ig,1.152e9); close(perimeter.q,8);
  close(perimeter.eeff,31000/3); assert.equal(Number(perimeter.w.toFixed(6)),1.331232);
  close(perimeter.w250,16);
  const corners=calculateSgu({...shared,plateWork:'corners'}, {...data,limitLength:6000,limitReason:'rzeczywista rozpiętość'});
  close(corners.length,6012); assert.equal(Number(corners.w.toFixed(6)),11.431724); close(corners.w250,24);
  const oneWay=calculateSgu({...shared,plateWork:'one-way',leffMode:'manual',leff:4000},{...data,limitLength:4000,limitReason:'rzeczywista rozpiętość'});
  close(oneWay.length,4000); assert.equal(Number(oneWay.w.toFixed(6)),2.240143);
  close(oneWay.mcr,24.96e6); close(oneWay.oneWayMoment,16e6);
  assert.match(oneWay.crackCheck,/PASMO NIEZARYSOWANE/);
  const crackedStrip=calculateSgu({...shared,plateWork:'one-way',leffMode:'manual',leff:4000},{...data,pqp:20,limitLength:4000,limitReason:'rzeczywista rozpiętość'});
  assert.match(crackedStrip.crackCheck,/ZARYSOWANIE W MODELU BELKOWYM/);
  const twoWayCrack=calculateSgu(shared,data);
  assert.equal(twoWayCrack.oneWayMoment,null);
  assert.equal(twoWayCrack.crackCheck,REVIEW,'do not use a strip moment as the actual two-way slab moment');
  assert.equal(perimeter.status,REVIEW,'preliminary elastic estimate never declares structural PASS');
  assert.match(perimeter.notes.join(' '),/Etap B.*DO SPRAWDZENIA/);
});

test('SGU quasi-permanent load requires explicit self-weight handling and never double counts', () => {
  const shared={...structuredClone(defaults),plateWork:'one-way',leffMode:'manual',leff:4000,h:240};
  const base={loadMode:'combination',gk:5,gkIncludesSelfWeight:true,actions:[{qk:4,psi2:.5}],ecm:31000,phi:0};
  close(calculateSgu(shared,base).pqp,7);
  const missing=calculateSgu(shared,{...base,gkIncludesSelfWeight:null});
  assert.equal(missing.pqp,null); assert.equal(missing.loadReview,true);
  const double=calculateSgu(shared,{...base,gsw:6});
  assert.ok(double.errors.some(error=>error.includes('podwójnego')));
  assert.equal(double.pqp,null,'invalid double-counted load does not feed deflection');
  const absentSw=calculateSgu(shared,{...base,gkIncludesSelfWeight:false,gsw:null});
  assert.equal(absentSw.pqp,null); assert.equal(absentSw.loadReview,true);
  const invalidPsi=calculateSgu(shared,{...base,actions:[{qk:4,psi2:1.2}]});
  assert.ok(invalidPsi.errors.some(error=>error.includes('ψ₂')));
  assert.equal(invalidPsi.pqp,null,'an invalid combination factor does not feed deflection');
  assert.doesNotThrow(()=>calculateSgu(shared,{...base,actions:[null]}),'malformed imported action is reviewed instead of crashing');
});

test('SGU rejects invalid creep, stiffness, and span inputs and zero load gives zero elastic estimate', () => {
  const shared={...structuredClone(defaults),plateWork:'one-way',leffMode:'manual',leff:4000,h:240};
  const zero=calculateSgu(shared,{loadMode:'direct',pqp:0,ecm:31000,ecmReason:'uzgodniono z klasą betonu',phi:0});
  assert.equal(zero.w,0);
  const invalid=calculateSgu({...shared,leff:-1},{loadMode:'direct',pqp:-2,ecm:0,phi:-1});
  assert.ok(invalid.errors.length>=4);
  assert.equal(invalid.w,null);
  const hugeLoad=calculateSgu(shared,{loadMode:'direct',pqp:Number.MAX_VALUE,ecm:31000,ecmReason:'test',phi:0});
  assert.equal(hugeLoad.q,null); assert.equal(hugeLoad.w,null);
  assert.ok(hugeLoad.errors.some(error=>error.includes('zakres liczbowy')));
  const hugeSpan=calculateSgu({...shared,leff:1e100},{loadMode:'direct',pqp:8,ecm:31000,ecmReason:'test',phi:0});
  assert.equal(hugeSpan.w,null); assert.ok(hugeSpan.errors.some(error=>error.includes('w_I')));
});

test('SGU class modulus follows EC2 table and remains isolated from every SGN result', () => {
  assert.equal(ecmFromClass(25),31000);
  assert.equal(ecmFromClass(33),null);
  const common={...structuredClone(defaults),edges:['support'],leffMode:'manual',leff:4000,Mspan:32.55,Msupport:0,V:32.55,N:0};
  const baseline=calculate(common);
  const changed=calculate({...common,sgu:{loadMode:'direct',pqp:100,phi:10,ecm:50000,ecmReason:'test',limitLength:1000,limitReason:'test',fctEff:4}});
  assert.equal(changed.span.result,baseline.span.result);
  assert.deepEqual(changed.common,baseline.common);
  assert.deepEqual(changed.edges,baseline.edges);
  assert.equal(changed.status,baseline.status);
  const sharedSnapshot=structuredClone(baseline.input);
  calculateSgu(baseline.input,{loadMode:'direct',pqp:8,ecm:31000,ecmReason:'test',phi:2});
  assert.deepEqual(baseline.input,sharedSnapshot,'SGU does not mutate normalized shared/SGN inputs');
  const geometry={...common,plateWork:'one-way',leffMode:'manual',leff:4000,h:240};
  const base={loadMode:'direct',pqp:8,ecm:31000,ecmReason:'test',phi:0,limitLength:4000,limitReason:'test'};
  assert.ok(calculateSgu(geometry,{...base,phi:2}).w>calculateSgu(geometry,base).w,'creep increases elastic estimate');
  assert.ok(calculateSgu({...geometry,h:200},base).w>calculateSgu(geometry,base).w,'smaller depth increases elastic estimate');
});

test('SGU limit proposals require confirmation, corrections need reasons, and exceedance stays visible', () => {
  const shared={...structuredClone(defaults),plateWork:'perimeter',lx:6000,ly:4000,h:240};
  const estimated=calculateSgu(shared,{loadMode:'direct',pqp:400,phi:0});
  assert.equal(estimated.limitLength,4000); assert.equal(estimated.limitConfirmed,false);
  assert.equal(estimated.status,'PRZEKRACZA LIMIT');
  assert.equal(estimated.operations.at(-1).status,'PRZEKRACZA LIMIT');
  const unsupportedOverride=calculateSgu(shared,{loadMode:'direct',pqp:8,phi:0,limitLength:5000,ecm:32000});
  assert.ok(unsupportedOverride.errors.some(error=>error.includes('L_lim')));
  assert.ok(unsupportedOverride.errors.some(error=>error.includes('E_cm')));
  assert.equal(unsupportedOverride.limitConfirmed,false);
  assert.equal(unsupportedOverride.limitLength,null,'an unsubstantiated manual limit is not silently replaced by the suggested value');
  assert.equal(unsupportedOverride.ecm,null,'an unsubstantiated manual Ecm is not used in the estimate');
  const supportedOverride=calculateSgu(shared,{loadMode:'direct',pqp:8,phi:0,limitLength:5000,limitReason:'rzeczywisty przęsłowy wymiar',ecm:32000,ecmReason:'badania materiałowe'});
  assert.equal(supportedOverride.limitConfirmed,true);
  assert.equal(supportedOverride.errors.length,0);
});

function input(extra = {}) {
  const b = fixture.base_inputs;
  return { ...structuredClone(defaults), h: b.h_mm, b: b.b_mm, ringWidth: b.bw_mm, cover: b.cnom_mm,
    leff: b.leff_mm, leffMode: 'manual', fck: b.fck_MPa, fctm: b.fctm_MPa, fctk: b.fctk005_MPa, fyk: b.fyk_MPa,
    gc: b.gamma_c, gs: b.gamma_s, acc: b.alpha_cc, act: b.alpha_ct, eta1: b.eta1,
    alphas: b.anchorage_alphas, kA: b.kA, kM: b.kM, round: b.round_up_mm, unify: b.unify,
    top: { phi: b.top.phi_mm, spacing: b.top.spacing_mm, axis: null, present: true },
    bottom: { phi: b.bottom.phi_mm, spacing: b.bottom.spacing_mm, axis: null, present: true },
    freeModel: true, partial: true, simple: true, spanAreaProxy: true, noShearSteel: true, sameStress: true,
    useBlockZ: true, ...extra };
}

test('bar area, density, material strengths and common fixture', () => {
  const p = input(), e = fixture.common_expected, r = calculate(p);
  close(area(12), Math.PI * 36);
  close(density(200), 5);
  close(steelArea(p.top), e.As_top_mm2_per_m);
  close(r.spanAs, e.As_bottom_mm2_per_m);
  close(r.dBottom, e.d_bottom_mm);
  close(r.materials.fyd, e.fyd_MPa);
  close(r.materials.fcd, e.fcd_MPa);
  close(r.edges[0].layers[0].anchor.bars[0].fbd, e.fbd_MPa);
  close(r.span.x, e.x_mm);
  close(r.span.z, e.z_mm);
  close(r.span.result / 1e6, e.MRd_kNm_per_m);
});

test('free edge fixture reproduces bar choice, force balance, anchorage and conditional statuses', () => {
  const e = fixture.free_edge_expected, edge = calculate(input()).edges[0];
  const [g,d] = edge.layers, [g8,g10] = g.anchor.bars, [d12] = d.anchor.bars;
  const values = {
    As_req_top_mm2_per_m:g.req, As_req_bottom_mm2_per_m:d.req, delta_As_top_mm2_per_m:g.delta,
    smax_phi8_mm:g.attempts[0].smax, smax_phi10_mm:g.attempts[1].smax, added_top_phi_mm:g.chosen,
    added_top_spacing_mm:g.bars[1].spacing, combined_spacing_mm:g.pitch, As_prov_top_mm2_per_m:g.provided,
    Fref_top_kN_per_m:g.force/1000,Fref_bottom_kN_per_m:d.force/1000,sigma_top_MPa:g.anchor.sigma,sigma_bottom_MPa:d.anchor.sigma,
    F1_top8_kN:g8.F1/1000,F1_top10_kN:g10.F1/1000,F1_bottom12_kN:d12.F1/1000,
    lb_rqd_top8_mm:g8.basic,lb_rqd_top10_mm:g10.basic,lb_rqd_bottom12_mm:d12.basic,
    lbd_top8_adopted_mm:g8.rounded,lbd_top10_adopted_mm:g10.rounded,lbd_top_unified_mm:g8.adopted,lbd_bottom_adopted_mm:d12.adopted
  };
  Object.entries(values).forEach(([key,value]) => close(value,e[key]));
  close(g8.F1*g8.count+g10.F1*g10.count,g.force);
  assert.equal(g.detail[0].status,e.geometry_status);
  assert.equal(edge.status,e.overall_status);
});

function scenario(data) {
  const i = data.inputs;
  return input({ edges:['support'], mode:data.mode === 'known_moment' ? 'actions' : 'resistance',
    reference:data.mode !== 'known_moment', Mspan:i.Mref_kNm_per_m,V:i.Vref_kN_per_m,N:i.NEd_kN_per_m,
    Msupport:i.Msupport_kNm_per_m ?? 0,dTop:i.d_top_for_bending_mm,dMin:i.d_top_for_min_mm,zBottom:i.z_bottom_for_shear_mm });
}
for (const data of fixture.supported_edge_scenarios) test('support fixture · '+data.mode, () => {
  const [g,d]=calculate(scenario(data)).edges[0].layers;
  const e=data.expected;
  const values={ Mref_top_kNm_per_m:g.moment/1e6, z_top_mm:g.inverse.z, As_M_mm2_per_m:g.inverse.result,
    As_min_mm2_per_m:g.min, As_prov_top_mm2_per_m:g.provided, added_top_phi_mm:g.chosen, added_top_spacing_mm:g.bars[1].spacing,
    sigma_top_MPa:g.anchor.sigma,sigma_bottom_MPa:d.anchor.sigma,lbd_top_unified_mm:g.anchor.bars[0].adopted,
    lbd_bottom_adopted_mm:d.anchor.bars[0].adopted };
  Object.entries(values).forEach(([key,value])=>close(value,e[key]));
  assert.equal(g.detail[0].status,e.geometry_status);
});

test('MRd reference and uniform load inference are independent opt-ins', () => {
  const p=scenario(fixture.supported_edge_scenarios[1]);
  Object.assign(p,{ringWidth:250,wall:240,wallOffset:0,bearing2:240});
  p.V=null;
  assert.equal(calculate(p).edges[0].layers[1].force,null);
  p.udl=true;
  const r=calculate(p);
  close(r.edges[0].layers[1].force/1000,49.57205868934813*r.dBottom/p.zBottom);
  p.reference=false;
  assert.equal(calculate(p).Mref,null);
  assert.equal(calculate(p).edges[0].layers[1].force,null);
  p.fullSteel=true;
  const fallback=calculate(p);
  close(fallback.edges[0].layers[1].anchor.sigma,fallback.materials.fyd);
  assert.equal(fallback.edges[0].layers[1].status,REVIEW);
});

test('span resistance is compared with MEd and failure propagates without using As,prov as a proxy', () => {
  const ref=fixture.review_regressions.find(item=>item.name==='span_capacity_failure');
  const p=input({edges:['support'],mode:'actions',Mspan:ref.inputs.MEd_max_kNm_per_m,Msupport:ref.inputs.Msupport_kNm_per_m,spanAreaProxy:true});
  const result=calculate(p), check=result.common.find(item=>item.title==='Nośność na zginanie w przęśle');
  close(result.span.result/1e6,ref.expected.MRd_kNm_per_m);
  assert.equal(check.status,FAIL);
  assert.equal(result.spanCapacityStatus,ref.expected.status);
  assert.equal(result.edges[0].status,ref.expected.status);
  assert.equal(result.status,ref.expected.status);
  assert.equal(result.edges[0].layers[1].req,null,'provided area cannot stand in for required area after capacity failure');
  assert.equal(result.edges[0].layers[1].req===null,ref.expected.spanAreaProxyAllowed===false);

  const invalid=input({edges:['support'],mode:'actions',Mspan:60,bottom:{phi:32,spacing:33,axis:41,present:true}});
  const rejected=calculate(invalid);
  assert.equal(rejected.errors,undefined);
  assert.equal(rejected.span,null,'over-reinforced section is outside the singly-reinforced strain domain');
  assert.equal(rejected.spanCapacityStatus,FAIL);
  assert.equal(rejected.common.find(item=>item.title==='Nośność na zginanie w przęśle').status,FAIL);
});

test('invalid span resistance model is a failure in resistance mode and cannot feed area proxy', () => {
  const ref=fixture.review_regressions.find(item=>item.name==='invalid_resistance_model');
  const p=input({edges:['support'],mode:'resistance',reference:true,spanAreaProxy:true,
    bottom:{phi:ref.inputs.phi_bottom_mm,spacing:ref.inputs.spacing_bottom_mm,axis:ref.inputs.axis_bottom_mm,present:true}});
  const result=calculate(p);
  assert.equal(result.errors,undefined);
  assert.equal(result.span,null);
  assert.equal(result.Mref,null);
  assert.equal(result.spanCapacityStatus,ref.expected.status);
  assert.equal(result.edges[0].status,ref.expected.status);
  assert.equal(result.status,ref.expected.status);
  assert.equal(result.edges[0].layers[1].req,null);
  assert.ok(result.common.some(item=>item.title==='Poprawność modelu nośności przęsła' && item.status===FAIL));
});

test('known route geometry is checked independently when force leaves anchorage length unknown', () => {
  const ref=fixture.review_regressions.find(item=>item.name==='route_geometry_without_force');
  const p=input({edges:['free'],ringWidth:ref.inputs.b_w_mm,ringHeight:300,cover:ref.inputs.cover_mm,FfreeBottom:null,freeModel:false,
    bottom:{phi:ref.inputs.phi_mm,spacing:200,axis:null,present:true}});
  p.geometry.free.bottom.basic={shape:'straight',startOffset:ref.inputs.startOffset_mm,centerY:209,straight:ref.inputs.L_mm};
  const edge=calculate(p).edges[0], bottom=edge.layers[1];
  assert.equal(bottom.force,null);
  assert.equal(bottom.anchor.bars.length,0);
  assert.equal(bottom.detail.length,1);
  assert.equal(bottom.detail[0].pathModel.shape,'straight');
  assert.equal(bottom.detail[0].status,FAIL);
  const outerMargin=edge.geometry.find(item=>item.title.includes('otulina betonu wzdłużna'))?.substitution;
  assert.ok(outerMargin?.includes('-81'));
  assert.equal(bottom.detail[0].adopted,ref.expected.lbdRequired,'unknown force means no required anchorage length');
  assert.equal(bottom.detail[0].available,ref.expected.routeLengthAvailable_mm,'known route length remains geometric data');
  assert.ok(edge.geometry.some(item=>item.title.includes('otulina betonu wzdłużna') && item.status===FAIL));
  assert.equal(edge.status,FAIL);
  p.geometry.free.bottom.basic={shape:'straight',startOffset:40,centerY:209,straight:100};
  const fits=calculate(p).edges[0].layers[1];
  assert.equal(fits.detail[0].status,REVIEW,'known fit with unknown force/required length remains conditional');
  assert.equal(fits.detail[0].adopted,null);
});

test('positive or unknown support moment needs total bottom force at anchorage start', () => {
  const ref=fixture.review_regressions.find(item=>item.name==='positive_support_moment_explicit_bottom_force');
  const p=input({edges:['support'],mode:'actions',Mspan:30,Msupport:ref.inputs.MEd_support_kNm_per_m,V:20,N:0,shift:209,zBottom:201.62408681331092,fullSteel:true});
  let result=calculate(p), bottom=result.edges[0].layers[1];
  assert.equal(bottom.force,null);
  assert.equal(bottom.anchor.sigma,null);
  assert.ok(bottom.entries.some(item=>item.title==='Całkowita siła dolna przy początku zakotwienia' && item.status===REVIEW));
  assert.equal(result.spanCapacityStatus,PASS,'fixture existing reinforcement carries 30 kNm/m');
  p.FsupportBottom=ref.inputs.Ftotal_bottom_kN_per_m;
  result=calculate(p); bottom=result.edges[0].layers[1];
  assert.equal(bottom.force,40000);
  close(bottom.anchor.sigma,ref.expected.sigma_MPa);
  close(bottom.anchor.bars[0].F1/1000,ref.expected.Fbar_kN);
  close(bottom.anchor.bars[0].basic,ref.expected.lb_rqd_mm);
  close(bottom.anchor.bars[0].min,ref.expected.lb_min_mm);
  close(bottom.anchor.bars[0].adopted,ref.expected.lbd_adopted_mm);
  assert.ok(bottom.entries.some(item=>item.title==='Całkowita siła dolna przy początku zakotwienia' && item.symbols.includes('ze wszystkich oddziaływań')));
  p.FsupportBottom=null; p.Msupport=null; p.fullSteel=true;
  result=calculate(p); bottom=result.edges[0].layers[1];
  assert.equal(bottom.force,null,'unknown support moment prevents full-steel fallback');
});

test('unknown loads, explicit zero, V sign, axial compression and tension', () => {
  const p=scenario(fixture.supported_edge_scenarios[0]);
  const force=()=>calculate(p).edges[0].layers[1].force;
  p.V=0; p.N=null; assert.equal(force(),null);
  p.N=0; p.zBottom=null; assert.equal(force(),0);
  p.N=3; assert.equal(force(),3000);
  p.N=-3; assert.equal(force(),-3000);
  assert.equal(calculate(p).edges[0].layers[1].anchor.sigma,null);
  p.zBottom=200; p.V=-20; const negative=force();
  p.V=20; close(force(),negative);
});

test('support moment uses sign and governing envelope, outside domain is rejected', () => {
  const p=scenario(fixture.supported_edge_scenarios[0]);
  const top=()=>calculate(p).edges[0].layers[0];
  p.Msupport=-18; close(top().moment,18e6);
  p.Msupport=18; close(top().moment,8.1375e6);
  p.Msupport=-500; assert.equal(top().inverse,null); assert.equal(top().status,FAIL);
  p.Msupport=0; p.partial=false; assert.equal(top().moment,0);
  p.Msupport=null; assert.equal(top().moment,null);
});

test('no extra steel if area sufficient, and no viable suitable candidate', () => {
  let [g,d]=calculate(input({ diameters:[8] })).edges[0].layers;
  assert.equal(g.chosen,null); assert.equal(g.status,FAIL);
  assert.equal(d.delta,0); assert.equal(d.anchor.bars.length,1);
  [g]=calculate(input({ top:{ phi:8,spacing:400,axis:29,present:true } })).edges[0].layers;
  assert.equal(g.chosen,null);
});

test('stress is not clipped, poor bond increases length, unity is optional', () => {
  const g=extra=>calculate(input(extra)).edges[0].layers[0];
  const overloaded=g({ FfreeTop:1000 });
  assert.equal(overloaded.anchor.status,FAIL);
  assert.ok(overloaded.anchor.sigma>434.8);
  assert.ok(g({eta1:0.7}).anchor.bars[0].basic>g({}).anchor.bars[0].basic);
  assert.equal(g({ unify:false }).anchor.bars[0].adopted,290);
  assert.equal(g({ sameStress:false }).anchor.sigma,null);
  assert.deepEqual(g({ top:{phi:8,spacing:400,axis:null,present:false} }).bars,[]);
});

test('straight anchorage checks concrete envelope and leaves stirrup clashes conditional', () => {
  const p=input({ringWidth:250,ringHeight:300,cover:25,stirrupDiameter:8});
  const path=p.geometry.free.bottom.basic={shape:'straight',startOffset:0,straight:290,centerY:150};
  const calc=()=>calculate(p).edges[0].layers[1].detail[0];
  let result=calc();
  assert.equal(result.status,FAIL);
  assert.equal(result.pathModel.longitudinalFits,false);
  close(result.pathModel.stirrupClear,25+8+6);
  path.straight=200;
  path.centerY=20;
  result=calc();
  assert.equal(result.status,FAIL);
  assert.equal(result.pathModel.verticalFits,false);
  p.ringWidth=400;
  path.straight=300;
  path.centerY=150;
  result=calc();
  assert.equal(result.pathModel.longitudinalFits,true);
  assert.equal(result.pathModel.verticalFits,true);
  assert.equal(result.pathModel.end,300);
  close(result.pathModel.stirrupClear,p.cover+p.stirrupDiameter+p.bottom.phi/2);
  assert.equal(result.status,REVIEW);
  p.ringWidth=361;
  path.straight=322;
  result=calc();
  assert.equal(result.pathModel.longitudinalFits,true);
  close(result.pathModel.end+result.pathModel.stirrupClear,p.ringWidth);
  assert.equal(result.status,REVIEW);
  path.centerY=20;
  result=calc();
  assert.equal(result.status,FAIL);
  assert.equal(result.pathModel.verticalFits,false);
  p.ringHeight=null;
  result=calc();
  assert.equal(result.status,REVIEW);
  assert.ok(result.pathModel);
  assert.equal(result.pathModel.end,322);
  p.ringWidth=20;
  p.ringHeight=300;
  p.stirrupDiameter=null;
  path.startOffset=0;
  path.straight=290;
  path.centerY=150;
  result=calc();
  assert.equal(result.status,FAIL);
  p.ringWidth=null;
  path.centerY=10;
  result=calc();
  assert.equal(result.status,FAIL,'known vertical concrete margin is checked when width is missing');
  p.ringWidth=400;
  p.ringHeight=null;
  path.centerY=150;
  path.envelope='fail';
  result=calc();
  assert.equal(result.status,FAIL,'explicit envelope failure survives incomplete dimensions');
  path.envelope=undefined;
  p.ringWidth=250;
  path.startOffset=-100;
  path.straight=290;
  result=calc();
  assert.equal(result.status,REVIEW);
  path.startOffset=300;
  path.straight=50;
  result=calc();
  assert.equal(result.status,FAIL);
});

test('invalid inputs never generate a calculation', () => {
  for (const extra of [{b:1200},{h:45},{aggregate:201},{alphas:[1,0.7,0.7,1,1]},
    {alphas:[1,1,1,1,0.6]},{kM:0.15},{eta1:0.8},{leff:2000,ln:3500},{fck:65},{V:Infinity}]) {
    assert.ok(calculate(input(extra)).errors?.length, JSON.stringify(extra));
  }
  assert.ok(!calculate(input({kM:0.15,reduction:true})).errors);
});

test('report and drawing share calculation, have unique destinations and escape imported labels', () => {
  global.EC2 = require('../src/core');
  require('../src/drawing');
  require('../src/report');
  const r=calculate(input({ annex:'<img onerror=alert(1)>', direction:'<bad>' }));
  const report=global.EC2Report.html(r);
  const svg=global.EC2Drawing.svg(r);
  assert.ok(report.includes('<math'));
  assert.ok(report.includes('&lt;img onerror=alert(1)&gt;'));
  assert.ok(!report.includes('<img onerror'));
  assert.ok(svg.includes('&lt;bad&gt;'));
  const ids=[...report.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for (const [,id] of report.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id));
  assert.ok(svg.includes('Wieniec bez podpory'));
  assert.ok(svg.includes('Ściana'));
  assert.ok(svg.includes('360 mm'));
  assert.ok(fs.existsSync('index.html'));
});

test('SVG uses calculated local routes, mirrors supported edge, and marks unknown or failed geometry', () => {
  global.EC2 = require('../src/core');
  require('../src/drawing');
  const route={shape:'bend90',direction:'down',startOffset:40,centerY:80,straight:90,tail:60,mandrel:80,ab:50,forceAtBend:10};
  const make=(edge,extra={})=>{
    const p=input({edges:[edge],ringWidth:300,ringHeight:300,cover:25,stirrupDiameter:8,wall:300,wallOffset:-25,
      FfreeBottom:100,FsupportBottom:100,Msupport:0,fullSteel:true,geometry:{free:{top:{},bottom:{basic:{...route}}},support:{top:{},bottom:{basic:{...route}}}},...extra});
    return {p,result:()=>calculate(p),svg:()=>global.EC2Drawing.svg(calculate(p))};
  };
  const free=make('free');
  let svg=free.svg();
  assert.match(svg,/data-shape="bend90" data-edge="free" data-start-x="40" data-end-x="176" data-sweep="1"/);
  assert.match(svg,/a [\d.]+ [\d.]+ 0 0 1 [\d.]+ [\d.]+/);
  assert.match(svg,/L₂ = 60 mm · R = 46 mm/);
  assert.match(svg,/D trzpienia = 80 mm/);
  assert.match(svg,/l_dost = 222,26 mm/,'drawing lengths round only for display to two decimals');
  const freePath=svg.match(/<path data-shape="bend90"[^>]+ d="([^"]+)"/)[1];
  const arcNumbers=freePath.match(/a ([\d.]+) [\d.]+ 0 0 1 ([\d.]+) ([\d.]+)/);
  assert.ok(arcNumbers);
  close(Number(arcNumbers[1]),Number(arcNumbers[2]));
  close(Number(arcNumbers[2]),Number(arcNumbers[3]));
  free.p.geometry.free.bottom.basic.direction='up';
  svg=free.svg();
  assert.match(svg,/data-shape="bend90" data-edge="free" data-start-x="40" data-end-x="176" data-sweep="0"/);
  const support=make('support');
  support.p.geometry.support.bottom.basic.direction='up';
  svg=support.svg();
  assert.match(svg,/data-shape="bend90" data-edge="support" data-start-x="40" data-end-x="176" data-sweep="1"/);
  assert.match(svg,/zakres \[-25; 275\] mm/);
  assert.ok(!svg.includes('data-start-x="0"'),'the SVG must not replace the input start with a default');
  const incomplete=make('free',{ringHeight:null});
  incomplete.p.geometry.free.bottom.basic.centerY=null;
  svg=incomplete.svg();
  assert.match(svg,/Brak kompletnych danych trasy — nie narysowano ścieżki/);
  assert.doesNotMatch(svg,/<path data-shape="bend90"/);
  const failed=make('free');
  failed.p.geometry.free.bottom.basic.envelope='fail';
  const failedResult=failed.result();
  assert.equal(failedResult.edges[0].layers[1].detail[0].status,FAIL);
  svg=global.EC2Drawing.svg(failedResult);
  assert.match(svg,/data-shape="bend90"[^>]+stroke="#b42318"/);
  assert.match(svg,/NIE SPEŁNIA/);
  const failedStraight=make('free',{ringWidth:500});
  failedStraight.p.geometry.free.bottom.basic={shape:'straight',startOffset:40,centerY:100,straight:300,envelope:'fail'};
  const straightResult=failedStraight.result();
  assert.equal(straightResult.edges[0].layers[1].detail[0].status,FAIL,'complete straight envelope fail is honored');
  assert.match(global.EC2Drawing.svg(straightResult),/data-shape="straight"[^>]+stroke="#b42318"/);
  const straightMissingStirrups=make('free',{stirrupDiameter:null});
  straightMissingStirrups.p.geometry.free.bottom.basic={shape:'straight',startOffset:20,centerY:100,straight:100};
  const missingStirrupResult=straightMissingStirrups.result();
  const item=missingStirrupResult.edges[0].layers[1].detail[0];
  assert.equal(item.pathModel.stirrupClear,null);
  assert.equal(item.pathModel.longitudinalFits,null);
  assert.equal(missingStirrupResult.edges[0].geometry.find(x=>x.title.includes('obwiednia założonych strzemion wzdłużna')).value,null);
});

test('simple-span geometry rejects inconsistent UDL reference inference', () => {
  const p = scenario(fixture.supported_edge_scenarios[0]);
  Object.assign(p, { ln: 3800, leff: 4000, leffMode: 'manual', bearing1: 200, bearing2: 200, wall: 200, otherSupport: 200, udl: true, V: null });
  const consistent = calculate(p);
  assert.notEqual(consistent.edges[0].layers[1].force,null);
  assert.equal(consistent.common.find(x=>x.title==='Porównanie ręcznej i automatycznej l_eff').status,PASS);
  p.leff = 4100;
  const inconsistent = calculate(p);
  assert.equal(inconsistent.edges[0].layers[1].force,null);
  assert.equal(inconsistent.edges[0].status,FAIL);
});

test('automatic and manual effective span use identified actual supports',()=>{
  assert.equal(defaults.wallOffset,0);
  const p=input({edges:['support'],simple:true,ln:3760,bearing1:240,bearing2:240,leffMode:'auto',ringWidth:250,wall:240,wallOffset:0,otherSupport:900});
  const automatic=calculate(p);
  assert.equal(automatic.common.find(x=>x.title==='Rozpiętość w schemacie swobodnie podpartym').value,4000);
  p.bearing1=null;
  assert.equal(calculate(p).common.find(x=>x.title==='Rozpiętość w schemacie swobodnie podpartym').status,REVIEW);
  p.leffMode='manual'; p.leff=3900;
  const manual=calculate(p);
  assert.equal(manual.input.leff,3900);
  assert.ok(manual.common.some(x=>x.title==='Ręczna rozpiętość efektywna'));
  const unsupported=calculate(input({edges:['free'],leffMode:'auto'}));
  assert.equal(unsupported.common.find(x=>x.title==='Automatyczne l_eff nie ma zastosowania').status,REVIEW);
});

test('confirmed overlap supplies readonly t2, while missing confirmation and invalid overlap block automatic span',()=>{
  const p=input({edges:['support'],simple:true,ln:4000,bearing1:250,bearing2:250,bearing2Mode:'auto-overlap',secondSupportConfirmed:true,
    leffMode:'auto',h:160,b:1000,cover:25,ringWidth:250,wall:250,wallOffset:0});
  let r=calculate(p);
  assert.equal(r.supportOverlap,250); assert.equal(r.derivedBearing2,250); assert.equal(r.input.bearing2,250);
  assert.equal(r.autoSpan,4160); assert.equal(r.supportBearingStatus,PASS);
  assert.equal(r.supportGeometry.a1.value,80); assert.equal(r.supportGeometry.a2.value,80);
  assert.equal(r.supportGeometry.automaticSpan.value,r.autoSpan);
  assert.match(r.supportGeometry.overlap.substitution,/250.*250.*0.*250/);
  p.h=240; r=calculate(p); assert.equal(r.autoSpan,4240);
  p.h=160;
  p.wallOffset=200; r=calculate(p); assert.equal(r.supportOverlap,50); assert.equal(r.input.bearing2,50); assert.equal(r.autoSpan,4105);
  p.bearing2Mode='manual'; p.bearing2=250; r=calculate(p); assert.equal(r.supportBearingStatus,FAIL); assert.equal(r.autoSpan,null);
  assert.equal(r.supportGeometry.a2.value,null,'conflicting t2 is withheld from the adopted span components');
  assert.equal(r.supportGeometry.automaticSpan.value,null);
  p.bearing2Mode='auto-overlap'; p.secondSupportConfirmed=false; r=calculate(p); assert.equal(r.derivedBearing2,null); assert.equal(r.supportBearingStatus,REVIEW); assert.equal(r.autoSpan,null);
  p.secondSupportConfirmed=true; p.wallOffset=250; r=calculate(p); assert.equal(r.supportOverlap,0); assert.equal(r.supportBearingStatus,FAIL); assert.equal(r.autoSpan,null);
  p.wallOffset=null; r=calculate(p); assert.equal(r.supportOverlap,null); assert.equal(r.supportBearingStatus,REVIEW); assert.equal(r.autoSpan,null);
});

test('core owns automatic closest-layer axes and preserves manual axes independently',()=>{
  const p=input({h:160,cover:25,top:{phi:8,spacing:400,axis:null,present:true},bottom:{phi:12,spacing:200,axis:null,present:true},stirrupDiameter:20});
  let r=calculate(p);
  assert.equal(r.axes.top.value,29); assert.equal(r.axes.bottom.value,31);
  assert.equal(r.axes.top.source,'auto'); assert.equal(r.dBottom,129);
  p.cover=30; r=calculate(p);
  assert.equal(r.axes.top.value,34); assert.equal(r.axes.bottom.value,36); assert.equal(r.dBottom,124);
  p.top={phi:8,spacing:400,axis:35,axisMode:'manual',present:true}; p.cover=31; r=calculate(p);
  assert.equal(r.axes.top.value,35); assert.equal(r.axes.top.source,'manual','manual axis does not move with cover changes');
  assert.equal(r.axes.bottom.value,37); assert.equal(r.dBottom,123);
  p.top={phi:10,spacing:400,axis:null,axisMode:'auto',present:true}; r=calculate(p);
  assert.equal(r.axes.top.value,36,'auto axis follows the bar diameter');
  assert.equal(r.axes.bottom.value,37,'bottom layer remains independently resolved');
  p.top.axisMode='manual'; p.top.axis=33; p.cover=32; assert.ok(calculate(p).errors.some(error=>error.includes('top')),'manual axis inside the required cover is invalid');
  p.top.axisMode='manual'; p.top.axis=null; p.cover=25; r=calculate(p);
  assert.equal(r.axes.top.value,null); assert.equal(r.axes.top.status,REVIEW,'missing manual axis remains REVIEW instead of being replaced by auto');
});

test('core exposes canonical effective depths and steel areas for top and bottom layers',()=>{
  const p=input({h:160,cover:25,top:{phi:8,spacing:400,axis:null,present:true},bottom:{phi:12,spacing:200,axis:null,present:true}});
  let r=calculate(p);
  assert.equal(r.barGeometry.top.d.value,131); assert.equal(r.barGeometry.bottom.d.value,129);
  close(r.barGeometry.top.steelArea.value,125.66370614359172);
  close(r.barGeometry.bottom.steelArea.value,565.4866776461628);
  assert.equal(r.dBottom,r.barGeometry.bottom.d.value); assert.equal(r.spanAs,r.barGeometry.bottom.steelArea.value);
  assert.match(r.barGeometry.top.d.formula,/d_g = h − y_g/);
  assert.match(r.barGeometry.bottom.steelArea.substitution,/12.*200/);
  p.h=240; r=calculate(p);
  assert.equal(r.barGeometry.top.d.value,211); assert.equal(r.barGeometry.bottom.d.value,209);
  close(r.barGeometry.top.steelArea.value,125.66370614359172);
  p.bottom.spacing=100; r=calculate(p);
  close(r.barGeometry.bottom.steelArea.value,1130.9733552923256);
  p.top.spacing=null; r=calculate(p);
  assert.ok(r.errors.some(error=>error.includes('top')),'missing bar spacing invalidates the calculation instead of displaying a stale steel area');
});

test('legacy otherSupport round-trips without being used as t2 and differing values surface for review',()=>{
  const p=input({edges:['support'],simple:true,ln:3760,bearing1:240,bearing2:240,leffMode:'auto',ringWidth:240,wall:240,wallOffset:0,otherSupport:900});
  const result=calculate(p);
  assert.equal(result.input.otherSupport,900,'legacy value remains in exported calculation input');
  assert.equal(result.input.bearing2,240,'legacy field is not silently assigned to t2');
  assert.equal(result.autoSpan,4000,'t2 comes from the explicit current input and actual wall/ring overlap');
  assert.equal(result.legacyOtherSupportStatus,REVIEW);
  assert.equal(result.spanGeometry,REVIEW,'differing legacy value prevents a clean span status pending verification');
  assert.match(result.common.find(entry=>entry.title.includes('Legacyjne t₂')).conclusion,/nie uczestniczy w obliczeniu/);
  p.otherSupport=240;
  assert.equal(calculate(p).legacyOtherSupportStatus,NA,'matching legacy value is retained but still not consumed');
});

test('right extension follows applied EC2 l_eff; free-edge extension stays a separate review assumption',()=>{
  const p=input({edges:['support'],simple:true,partial:true,extensionMode:'manual',leffMode:'auto',ln:3760,bearing1:240,bearing2:240,ringWidth:240,wall:240,wallOffset:0});
  const support=calculate(p);
  const required=support.edges[0].layers[0].entries.find(x=>x.title==='Wymagany zasięg w przęśle');
  const check=support.edges[0].layers[0].entries.find(x=>x.title==='Kontrola zasięgu');
  assert.equal(required.value,800); assert.equal(required.unit,'mm'); assert.equal(check.status,REVIEW);
  p.extension=700; assert.equal(calculate(p).edges[0].layers[0].entries.find(x=>x.title==='Kontrola zasięgu').status,FAIL);
  p.extension=800; assert.equal(calculate(p).edges[0].layers[0].entries.find(x=>x.title==='Kontrola zasięgu').status,PASS);
  p.extension=null; assert.equal(calculate(p).edges[0].layers[0].entries.find(x=>x.title==='Kontrola zasięgu').status,REVIEW);
  const free=calculate(input({edges:['free'],freeLd:4000,freeExtension:800}));
  assert.equal(free.freeEdgeExtension.base.value,800);
  assert.equal(free.freeEdgeExtension.adopted.value,800);
  assert.match(free.freeEdgeExtension.adopted.substitution,/800.*800/);
  const assumption=free.common.find(x=>x.title.includes('jawne założenie detalu dla l_s'));
  assert.equal(assumption.value,800); assert.equal(assumption.status,REVIEW);
  assert.match(assumption.source,/brak wymogu EC2/);
  const correction=calculate(input({edges:['free'],freeLd:4000,freeExtension:900})).common.find(x=>x.title.includes('korekta przyjętego zasięgu'));
  assert.equal(correction.value,900); assert.equal(correction.status,REVIEW);
  const independentFree=calculate(input({edges:['free'],leffMode:'manual',leff:8000,freeLd:3000,lGeom:null}));
  assert.equal(independentFree.common.find(x=>x.title==='Swobodna krawędź · jawne założenie detalu dla l_s').value,600,
    'A uses its own explicit l_d and does not infer it from EC2 l_eff');
  assert.equal(independentFree.common.find(x=>x.title==='Geometria jawnego założenia l_s,free').status,REVIEW,
    'missing l_geom is not silently replaced with l_n or l_eff');
});

test('extension geometry accepts ≤, rejects overflow, and propagates the result to its edge', () => {
  const p=input({edges:['support'],simple:true,partial:true,extensionMode:'manual',leffMode:'auto',ln:3760,bearing1:240,bearing2:240,lGeom:800,extension:800});
  let result=calculate(p);
  let geometry=result.common.find(entry=>entry.title==='Geometria przyjętego zasięgu PRAWA');
  assert.equal(geometry.status,PASS,'800 ≤ 800 is accepted');
  p.extension=900;
  result=calculate(p);
  geometry=result.common.find(entry=>entry.title==='Geometria przyjętego zasięgu PRAWA');
  assert.equal(geometry.status,FAIL,'900 > 800 is rejected');
  assert.equal(result.edges[0].status,FAIL,'geometry failure reaches the supported-edge status');
  p.extension=null;
  result=calculate(p);
  assert.equal(result.common.some(entry=>entry.title==='Geometria przyjętego zasięgu PRAWA'),false,'missing adopted extension is not coerced to zero');
});

test('B proposal needs current-geometry confirmation and rechecks required and available lengths independently',()=>{
  const p=input({edges:['support'],simple:true,partial:true,leffMode:'auto',extensionMode:'proposal',ln:4000,bearing1:250,bearing2:250,
    h:160,ringWidth:250,wall:250,wallOffset:0,lGeom:900,round:10});
  let result=calculate(p);
  assert.equal(result.supportExtension.required,832);
  assert.equal(result.supportExtension.proposal,840);
  assert.equal(result.supportExtension.adopted,null);
  assert.equal(result.supportExtension.confirmed,false);
  assert.equal(result.edges[0].layers[0].entries.find(entry=>entry.title==='Kontrola zasięgu').status,REVIEW,
    'a proposal is not an adopted length until confirmed');
  p.extensionConfirmationFor=require('../src/core').extensionConfirmationKey(result.input);
  result=calculate(p);
  assert.equal(result.supportExtension.confirmed,true); assert.equal(result.supportExtension.adopted,840);
  assert.equal(result.edges[0].layers[0].entries.find(entry=>entry.title==='Kontrola zasięgu').status,PASS);
  assert.equal(result.common.find(entry=>entry.title==='Geometria propozycji zasięgu PRAWA').status,PASS);
  p.h=240; result=calculate(p);
  assert.equal(result.supportExtension.proposal,850); assert.equal(result.supportExtension.adopted,null);
  assert.equal(result.supportExtension.confirmed,false,'changing the basis invalidates the previous proposal confirmation');

  const manual=input({edges:['support'],simple:true,partial:true,leffMode:'auto',extensionMode:'manual',extension:830,ln:4000,bearing1:250,bearing2:250,
    h:160,ringWidth:250,wall:250,wallOffset:0,lGeom:900});
  result=calculate(manual);
  assert.equal(result.edges[0].layers[0].entries.find(entry=>entry.title==='Kontrola zasięgu').status,FAIL,
    'required ≤ adopted is a separate manual length check');
  manual.extension=840; manual.lGeom=830; result=calculate(manual);
  assert.equal(result.edges[0].layers[0].entries.find(entry=>entry.title==='Kontrola zasięgu').status,PASS);
  assert.equal(result.common.find(entry=>entry.title==='Geometria przyjętego zasięgu PRAWA').status,FAIL,
    'adopted ≤ available geometry is checked independently');
});

test('automatic span does not use a conflicting real support geometry or inactive manual l_eff', () => {
  const p=input({edges:['support'],simple:true,leffMode:'auto',ln:3760,bearing1:240,bearing2:250,ringWidth:250,wall:250,wallOffset:200,leff:3500,udl:true});
  const result=calculate(p);
  assert.equal(result.supportOverlap,50);
  assert.equal(result.supportBearingStatus,FAIL);
  assert.equal(result.input.leff,null,'conflicting t₂ cannot feed automatic l_eff');
  assert.equal(result.common.find(entry=>entry.title==='Tożsamość drugiego oparcia dla l_eff').status,FAIL);
  assert.equal(result.edges[0].layers[1].force,null,'unconfirmed automatic span cannot feed UDL shear');
});

test('manual span propagates conflicting support geometry instead of treating it as review', () => {
  const p=input({edges:['support'],simple:true,leffMode:'manual',leff:4000,ln:3760,bearing1:240,bearing2:250,
    ringWidth:250,wall:250,wallOffset:200,Mspan:32.55,udl:true,V:null});
  const result=calculate(p);
  assert.equal(result.supportBearingStatus,FAIL);
  assert.equal(result.autoSpan,null);
  close(result.Mref,32.55e6);
  assert.equal(result.spanGeometry,FAIL,'manual l_eff cannot hide contradictory support geometry');
  assert.equal(result.edges[0].layers[1].force,null,'V_ref is not inferred from a manually entered l_eff with failed support geometry');
  assert.equal(result.edges[0].status,FAIL,'the supported edge reports the failed geometry');
});

test('Chodor table interpolation is independent from every EC2 result; one-way and missing inputs are explicit',()=>{
  const {chodor}=require('../src/core');
  const example=chodor({plateWork:'perimeter',lx:6000,ly:4000});
  assert.equal(example.ratio,1.5); assert.equal(example.coefficient,.878); assert.equal(example.leff,3512);
  assert.equal(chodor({plateWork:'one-way',lx:6000,ly:4000}).status,'NIE DOTYCZY');
  assert.equal(chodor({plateWork:'corners',lx:6000,ly:null}).status,REVIEW);
  assert.equal(chodor({plateWork:'perimeter',lx:100000,ly:1000}).coefficient,1);
  assert.equal(chodor({plateWork:'corners',lx:5000,ly:2000}).coefficient,2.5);
  assert.equal(chodor({plateWork:'corners',lx:6000,ly:4000}).leff,6012,'corner example uses table 2 without feeding EC2');
  const p=input({edges:['support'],simple:true,leffMode:'auto',ln:3760,bearing1:240,bearing2:240,ringWidth:240,wall:240,wallOffset:0,lx:6000,ly:4000});
  const a=calculate(p); p.lx=8000; p.ly=3000; const b=calculate(p);
  assert.equal(a.chodor.leff,3512); assert.notEqual(b.chodor.leff,a.chodor.leff);
  assert.deepEqual({span:a.span?.result,Mref:a.Mref,force:a.edges[0].layers[1].force,anchor:a.edges[0].layers[1].anchor.bars[0]?.basic},
    {span:b.span?.result,Mref:b.Mref,force:b.edges[0].layers[1].force,anchor:b.edges[0].layers[1].anchor.bars[0]?.basic});
  const missing=input({edges:['support'],simple:true,leffMode:'auto',ln:3760,bearing1:240,bearing2:240,ringWidth:240,wall:240,wallOffset:0,lx:null,ly:null});
  const withoutChodor=calculate(missing);
  assert.equal(withoutChodor.errors,undefined,'missing optional Chodor data cannot invalidate EC2');
  assert.equal(withoutChodor.chodor.status,REVIEW);
  assert.equal(withoutChodor.input.leff,4000);
});

test('Issue #3 published example fixture stays in sync with the calculation helpers',()=>{
  const examples=fixture.issue_3;
  const span=examples.automatic_effective_span;
  const auto=input({edges:['support'],simple:true,leffMode:'auto',ln:span.inputs.ln_mm,bearing1:span.inputs.bearing1_mm,bearing2:span.inputs.bearing2_mm,
    ringWidth:span.inputs.bearing2_mm,wall:span.inputs.bearing2_mm,wallOffset:0});
  assert.equal(calculate(auto).common.find(x=>x.title==='Rozpiętość w schemacie swobodnie podpartym').value,examples.automatic_effective_span.expected.leff_mm);
  const c=examples.chodor_perimeter_example;
  const result=require('../src/core').chodor({plateWork:c.inputs.plan,lx:c.inputs.lx_mm,ly:c.inputs.ly_mm});
  assert.equal(result.ratio,c.expected.ratio); assert.equal(result.coefficient,c.expected.s); assert.equal(result.leff,c.expected.leff_ch_mm);
});

test('single diameter reports count, per-bar force, stress and anchorage in review order', () => {
  const expected = fixture.free_edge_expected;
  const layer = calculate(input({ edges:['free'], FfreeBottom:expected.Fref_bottom_kN_per_m })).edges[0].layers[1];
  const operations = layer.entries;
  const titles = operations.map(item => item.title);
  const countIndex = titles.findIndex(title => title.includes('liczba prętów na metr'));
  const forceIndex = titles.findIndex(title => title.includes('siła w pojedynczym pręcie'));
  const stressIndex = titles.findIndex(title => title.includes('naprężenie w pojedynczym pręcie'));
  const yieldIndex = titles.findIndex(title => title === 'Granica plastyczności');
  const bondIndex = titles.findIndex(title => title.includes('przyczepność'));
  assert.ok(countIndex < forceIndex && forceIndex < stressIndex && stressIndex < yieldIndex && yieldIndex < bondIndex);
  close(operations[countIndex].value, 5);
  close(layer.force/1000, expected.Fref_bottom_kN_per_m);
  close(layer.anchor.bars[0].F1/1000, expected.F1_bottom12_kN);
  close(layer.anchor.sigma, expected.sigma_bottom_MPa);
  close(layer.anchor.bars[0].basic, expected.lb_rqd_bottom12_mm);
  close(layer.anchor.bars[0].rounded, expected.lbd_bottom_adopted_mm);
  assert.match(operations[forceIndex].formula, /F_1 = F\/n/);
  assert.match(operations[stressIndex].formula, /σ_sd = F_1\/A_φ/);
  assert.match(operations[forceIndex].unit, /N$/);
  assert.equal(operations[stressIndex].unit,'MPa');
});

test('nested table of contents links every operation for both and single-edge reports', () => {
  global.EC2 = require('../src/core');
  require('../src/drawing');
  require('../src/report');
  for (const edges of [['free','support'],['free'],['support']]) {
    const result = calculate(input({edges}));
    for (const live of [false,true]) {
      const report = global.EC2Report.html(result,live);
      const ids = [...report.matchAll(/\sid="([^"]+)"/g)].map(match=>match[1]);
      assert.equal(new Set(ids).size,ids.length);
      const links = [...report.matchAll(/href="#([^"]+)"/g)].map(match=>match[1]);
      for (const edge of result.edges) {
        const section = edge.id==='free'?'3':'4';
        for (let i=0;i<edge.layers.length;i++) {
          const prefix=section+'.'+(i+1);
          assert.ok(links.includes('r'+prefix));
          edge.layers[i].entries.forEach((item,index)=>{
            const destination='r'+prefix+'.'+(index+1);
            assert.ok(ids.includes(destination),item.title);
            assert.ok(links.includes(destination),item.title);
          });
        }
        [...edge.geometry,...edge.checks].forEach((item,index)=>{
          const destination='r'+section+'.3.'+(index+1);
          assert.ok(ids.includes(destination),item.title);
          assert.ok(links.includes(destination),item.title);
        });
      }
      for(const link of links) assert.ok(ids.includes(link),link);
      const toc=report.slice(report.indexOf('<section id="r7"'),report.indexOf('<section id="r8"'));
      const tocOrder=[...toc.matchAll(/<li><a href="#r([1-8])">/g)].map(match=>Number(match[1]));
      const expected=[1,2,...(edges.includes('free')?[3]:[]),...(edges.includes('support')?[4]:[]),5,6,7,8];
      assert.deepEqual(tocOrder,expected,`numeric TOC order, live=${live}, edges=${edges}`);
      assert.match(toc,/href="#r2\.1"/,'common operations are linked');
      assert.ok(toc.includes('https://usingeurocodes.com/'),'secondary explanatory source is linked');
      assert.match(toc,/href="https:\/\/www\.romatrestrutture\.eu/,'EN source is linked from TOC');
      assert.match(toc,/href="https:\/\/chodor-projekt\.net/,'Chodor source is linked from TOC');
      assert.ok(report.indexOf('id="r7"')<report.indexOf('id="r8"'));
    }
  }
});

test('editable reinforcement geometry dimensions accept values and reject invalid placement data', () => {
  const valid = input({ringWidth:300,ringHeight:400,wall:180,wallOffset:60,stirrupDiameter:8});
  assert.deepEqual(calculate(valid).errors, undefined);
  assert.deepEqual(calculate(input({wall:300,wallOffset:-25,ringWidth:250})).errors,undefined);
  assert.ok(calculate(input({wall:100,wallOffset:'bad'})).errors.some(x=>x.includes('liczbą')));
  assert.ok(calculate(input({stirrupDiameter:41})).errors.some(x=>x.includes('strzemion')));
  const misplaced=input();
  misplaced.geometry.free.top.basic={startOffset:10001};
  assert.ok(calculate(misplaced).errors.some(x=>x.includes('Położenie początku')));
  const positioned=input();
  positioned.geometry.free.top.basic={startOffset:125};
  assert.deepEqual(calculate(positioned).errors,undefined);
});

test('anchorage route validation distinguishes incomplete from invalid geometry', () => {
  const incomplete=input();
  incomplete.geometry.free.bottom.basic={shape:'bend90'};
  assert.equal(calculate(incomplete).errors,undefined,'missing values remain incomplete geometry for report review');
  for (const route of [
    {shape:'bend90',direction:'sideways',straight:50,tail:20,mandrel:80},
    {shape:'bend90',direction:'up',straight:50,tail:20,mandrel:0},
    {shape:'bend90',direction:'down',straight:-1,tail:20,mandrel:80},
    {shape:'straight',straight:20,centerY:'100'},
    {shape:'straight',straight:20,forceAtBend:-1},
    {shape:'loop',straight:20},
    {shape:'straight',straight:20,envelope:'maybe'}
  ]) {
    const p=input(); p.geometry.free.bottom.basic=route;
    assert.ok(calculate(p).errors?.length,JSON.stringify(route));
  }
});

test('straight anchorage length is checked before unknown geometric data', () => {
  const p=input({ringWidth:null,ringHeight:null,stirrupDiameter:null});
  p.geometry.free.bottom.basic={shape:'straight',startOffset:null,straight:100,centerY:null};
  const result=calculate(p).edges[0].layers[1].detail[0];
  assert.equal(result.status,FAIL);
});

test('support wall overlap uses signed offset and is separate from bearing capacity', () => {
  const p=scenario(fixture.supported_edge_scenarios[0]);
  Object.assign(p,{wall:300,ringWidth:250,wallOffset:-25});
  let edge=calculate(p).edges[0];
  const overlap=edge.checks.find(item=>item.title==='Geometryczne oparcie wieńca na ścianie');
  assert.equal(overlap.status,PASS);
  assert.match(overlap.conclusion,/nośność oparcia wymaga osobnego sprawdzenia/);
  p.wallOffset=300;
  edge=calculate(p).edges[0];
  assert.equal(edge.checks.find(item=>item.title==='Geometryczne oparcie wieńca na ścianie').status,FAIL);
  p.wallOffset=null;
  edge=calculate(p).edges[0];
  assert.equal(edge.checks.find(item=>item.title==='Geometryczne oparcie wieńca na ścianie').status,REVIEW);
});


test('90-degree bend geometry checks both directions, swept margins, length and mandrel', () => {
  const make = (direction, overrides={}) => {
    const p=input({edges:['free'],ringWidth:600,ringHeight:500,cover:25,stirrupDiameter:8,FfreeBottom:100});
    p.geometry.free.bottom.basic={shape:'bend90',direction,startOffset:50,centerY:250,straight:100,tail:100,mandrel:80,ab:50,forceAtBend:10,...overrides};
    return {p, result:()=>calculate(p).edges[0].layers[1].detail[0]};
  };
  for(const direction of ['down','up']) {
    const {result}=make(direction);
    const item=result();
    assert.equal(item.pathModel.shape,'bend90');
    close(item.pathModel.radius,(80+12)/2);
    close(item.pathModel.stirrupClear,25+8+12/2);
    close(item.available,100+Math.PI*46/2+100);
    assert.equal(item.status,REVIEW);
  }
  const noBendForceCase=make('down',{forceAtBend:null});
  const noBendForce=calculate(noBendForceCase.p).edges[0].geometry;
  assert.ok(noBendForce.some(entry=>entry.title.includes('siła do sprawdzenia docisku betonu') && entry.status===REVIEW));
  assert.ok(!noBendForce.some(entry=>entry.title.includes('średnica trzpienia od docisku betonu')),
    'the anchorage-start force is not substituted for the force at the bend');
  const boundary=make('down');
  boundary.p.ringWidth=227;
  boundary.p.ringHeight=427;
  let item=boundary.result();
  assert.equal(item.status,REVIEW);
  assert.equal(item.pathModel.maxX,202);
  assert.equal(item.pathModel.maxY,402);
  assert.deepEqual(item.pathModel.concreteMargins,[19,0,219,0]);
  assert.deepEqual(item.pathModel.stirrupMargins,[11,-8,211,-8]);
  const exactCage=make('down',{stirrupEnvelopeConfirmed:true});
  exactCage.p.ringWidth=235;
  exactCage.p.ringHeight=435;
  assert.equal(exactCage.result().status,REVIEW);
  const oneShortWidth=make('down',{stirrupEnvelopeConfirmed:true});
  oneShortWidth.p.ringWidth=234;
  oneShortWidth.p.ringHeight=435;
  assert.equal(oneShortWidth.result().status,FAIL);
  const oneShortHeight=make('down',{stirrupEnvelopeConfirmed:true});
  oneShortHeight.p.ringWidth=235;
  oneShortHeight.p.ringHeight=434;
  assert.equal(oneShortHeight.result().status,FAIL);
  const beyondBoundary=make('down');
  beyondBoundary.p.ringWidth=226;
  beyondBoundary.p.ringHeight=427;
  assert.equal(beyondBoundary.result().status,FAIL);
  const assumed=make('down');
  assumed.p.ringWidth=230;
  assert.equal(assumed.result().status,REVIEW);
  const horizontal=make('down',{stirrupEnvelopeConfirmed:true});
  horizontal.p.ringWidth=230;
  assert.equal(horizontal.result().status,FAIL);
  const vertical=make('down',{stirrupEnvelopeConfirmed:true});
  vertical.p.ringHeight=430;
  assert.equal(vertical.result().status,FAIL);
  const short=make('up',{straight:10,tail:10});
  assert.equal(short.result().status,FAIL);
  const innerFace=make('down');
  innerFace.p.geometry.free.bottom.basic.startOffset=0;
  assert.equal(innerFace.result().status,REVIEW);
  assert.equal(innerFace.result().pathModel.minX,-6);
  const closePositive=make('down');
  closePositive.p.geometry.free.bottom.basic.startOffset=1;
  assert.equal(closePositive.result().status,REVIEW,'the slab interface is not presumed to be an exposed face');
  const negativeOffset=make('down');
  negativeOffset.p.geometry.free.bottom.basic.startOffset=-20;
  assert.equal(negativeOffset.result().status,REVIEW);
  const unknown=make('down',{centerY:null});
  assert.equal(unknown.result().status,REVIEW);
  const topWithoutRingHeight=make('down',{centerY:30});
  topWithoutRingHeight.p.ringHeight=null;
  const topMargin=topWithoutRingHeight.result();
  assert.equal(topMargin.status,FAIL);
  assert.equal(topMargin.pathModel.concreteMargins[2],-1);
  const noPosition=make(undefined,{centerY:null,startOffset:null,straight:10,tail:10});
  const independentLength=noPosition.result();
  assert.equal(independentLength.status,FAIL);
  close(independentLength.available,20+Math.PI*46/2);
  assert.equal(independentLength.pathModel,null);
  const mandrel=make('up',{mandrel:10});
  assert.equal(mandrel.result().status,FAIL);
  const noMandrel=make('up',{mandrel:null});
  assert.equal(noMandrel.result().status,REVIEW);
  assert.equal(noMandrel.result().available,null);
});
