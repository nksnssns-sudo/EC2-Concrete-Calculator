const test = require('node:test');
const assert = require('node:assert/strict');
const { defaults, calculate, calculateSgu, steelArea, PASS, REVIEW } = require('../src/core');
const { calculateStageB } = require('../src/deflection-adapter');

function makeSgn(overrides = {}) {
  const input = {
    ...structuredClone(defaults), edges: ['support'], plateWork: 'one-way', direction: 'X', simple: true,
    reverseLoad: { ...structuredClone(defaults.reverseLoad), mode: 'known', zone: 'span', loadModel: 'uniform' },
    leffMode: 'auto', ln: 3760, bearing1: 250, bearing2: 250, ringWidth: 250, wall: 250, wallOffset: 0,
    sgu: { loadMode: 'direct', pqp: 8, ecm: 31000, ecmReason: 'badania materiałowe', phi: 2,
      fctEff: 2.6, limitLength: 4000, limitReason: 'rzeczywista rozpiętość', limitConfirmed: true },
    ...overrides
  };
  return calculate(input);
}
const stageB = { enabled: true, confirmed: true, duration: 'long-term',
  shrinkage: { epsilonCs: -0.0003, source: 'jawne dane testowe' } };

test('Stage-B adapter maps the confirmed SGN strip and Stage-A load without mutation', () => {
  const sgn = makeSgn();
  assert.equal(sgn.spanGeometry, PASS);
  const sgu = calculateSgu(sgn.input, sgn.input.sgu);
  const before = structuredClone(sgn);
  const stage = calculateStageB(sgn, sgu, stageB);
  assert.equal(stage.valid, true);
  assert.equal(stage.model.kind, 'one-way-simply-supported');
  assert.equal(stage.model.direction, 'X');
  assert.equal(stage.model.zone, 'span');
  assert.equal(stage.model.confirmed, true);
  assert.equal(stage.input.span, sgn.input.leff);
  assert.equal(stage.input.service.pqp, sgu.pqp);
  assert.equal(stage.input.section.asTension, sgn.spanAs);
  assert.equal(stage.input.section.asCompression, steelArea(sgn.input.top));
  assert.equal(stage.input.section.d, sgn.dBottom);
  assert.deepEqual(sgn, before, 'Stage-B adaptation and engine do not mutate SGN/SGU results');
});

test('Stage-B adapter uses only a valid reverse-derived pqp', () => {
  const sgn = makeSgn({ reverseLoad: { ...structuredClone(defaults.reverseLoad), mode:'reverse',zone:'span',loadModel:'uniform' } });
  const reverse = { valid: true, pqp: 9.7022 };
  const stage = calculateStageB(sgn, { loadReview: true, pqp: null, ecm: 31000, phi: 2 }, stageB, reverse);
  assert.equal(stage.valid, true);
  assert.equal(stage.input.service.pqp, reverse.pqp);
});

test('Stage-B adapter returns REVIEW without fabricated results for missing or unconfirmed inputs', () => {
  const sgn = makeSgn();
  const missing = calculateStageB(sgn, { loadReview: false, pqp: 8, ecm: 31000, phi: 2 },
    { ...stageB, confirmed: false });
  assert.equal(missing.status, REVIEW);
  assert.equal(missing.deflection.total, null);
  assert.equal(missing.model.confirmed, false);

  const noFct = makeSgn({ sgu: { ...structuredClone(defaults.stageB), loadMode:'direct',pqp:8,ecm:31000,
    ecmReason:'badania materiałowe',phi:2,fctEff:null,limitLength:4000,limitConfirmed:true } });
  const noTensileStrength = calculateStageB(noFct, { loadReview: false, pqp: 8, ecm: 31000, phi: 2 }, stageB);
  assert.equal(noTensileStrength.status, REVIEW);
  assert.equal(noTensileStrength.deflection.total, null);
  assert.match(noTensileStrength.limitations[0], /f_ct,eff/);
});

test('Stage-B adapter preserves REVIEW for two-way models and unsupported zones', () => {
  const sgn = makeSgn({ plateWork: 'perimeter', reverseLoad: { ...structuredClone(defaults.reverseLoad), zone:'support',loadModel:'uniform' } });
  const result = calculateStageB(sgn, { loadReview: false, pqp: 8, ecm: 31000, phi: 2 }, stageB);
  assert.equal(result.status, REVIEW);
  assert.equal(result.deflection.mechanical, null);
  assert.equal(result.model.confirmed, false);
});
