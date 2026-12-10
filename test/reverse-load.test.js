const test = require('node:test');
const assert = require('node:assert/strict');
const { defaults, FAIL, REVIEW } = require('../src/core');
const { calculateReverseResistance, calculateReverseLoad } = require('../src/reverse-load');

function input(overrides = {}) {
  return {
    ...structuredClone(defaults),
    edges: ['support'], plateWork: 'one-way', direction: 'X', simple: true,
    leffMode: 'auto', ln: 3760, bearing1: 250, bearing2: 240,
    ringWidth: 250, wall: 240, wallOffset: 0,
    ...overrides,
    top: { ...structuredClone(defaults.top), ...(overrides.top || {}) },
    bottom: { ...structuredClone(defaults.bottom), ...(overrides.bottom || {}) }
  };
}
const model = { plateWork: 'one-way', direction: 'X', zone: 'span', support: 'simply-supported', load: 'uniform' };
function combination(overrides = {}) {
  return {
    gk: 6.5, gkIncludesSelfWeight: true, gsw: null,
    gammaG: 1.35, gammaQ: 1.5, combination: '6.10', nationalAnnex: 'jawne założenie testowe',
    actions: [{ category: 'obciążenie użytkowe', role: 'leading', psi2: 0.3 }],
    ...overrides
  };
}
function reverseLoad(overrides = {}, inputOverrides = {}, modelOverrides = {}) {
  return calculateReverseLoad({ sgnInput: input(inputOverrides), model: { ...model, ...modelOverrides }, combination: combination(overrides) });
}

test('reverse resistance reuses SGN span MRd for actual direction-specific bottom reinforcement', () => {
  const p = input();
  const before = structuredClone(p);
  const result = calculateReverseResistance(p, model);
  assert.equal(result.valid, true);
  assert.equal(result.status, REVIEW, 'flexural resistance alone is not an overall pass');
  assert.equal(result.direction, 'X');
  assert.equal(result.zone, 'span');
  assert.equal(result.leff, 4000);
  assert.equal(result.reinforcement.as, 565.4866776461628);
  assert.equal(result.section.d, 209);
  assert.ok(Math.abs(result.mRd - 49.57205868934813) < 1e-10);
  assert.ok(Math.abs(result.pEdLim - 24.786029344674064) < 1e-10);
  assert.equal(result.operations[0].unit, 'kN/m²');
  assert.match(result.operations[0].substitution, /4\)²/);
  assert.deepEqual(p, before, 'reverse adapter must not mutate SGN data');
});

test('reverse resistance refuses unsupported plate, mismatched direction, support zone, or load model', () => {
  for (const [data, descriptor] of [
    [input({ plateWork: 'perimeter' }), model],
    [input(), { ...model, direction: 'Y' }],
    [input(), { ...model, zone: 'support' }],
    [input(), { ...model, support: 'continuous' }],
    [input(), { ...model, load: 'point' }]
  ]) {
    const result = calculateReverseResistance(data, descriptor);
    assert.equal(result.valid, false);
    assert.equal(result.status, REVIEW);
    assert.equal(result.mRd, null);
  }
});

test('reverse resistance requires actual span bars and EC2-validated effective span', () => {
  const noBars = calculateReverseResistance(input({ bottom: { present: false, phi: 12, spacing: 200 } }), model);
  assert.equal(noBars.valid, false);
  assert.match(noBars.reason, /zbrojenia przęsłowego/);
  const manual = calculateReverseResistance(input({ leffMode: 'manual', leff: 4000 }), model);
  assert.equal(manual.valid, false);
  assert.match(manual.reason, /automatycznie zweryfikowane/);
  const badGeometry = calculateReverseResistance(input({ bearing2: 250 }), model);
  assert.equal(badGeometry.valid, false);
  assert.equal(badGeometry.spanGeometry, 'NIE SPEŁNIA');
});

test('reverse resistance refuses an invalid singly reinforced section', () => {
  const invalid = calculateReverseResistance(input({ bottom: { phi: 32, spacing: 33, axis: 41, present: true } }), model);
  assert.equal(invalid.valid, false);
  assert.equal(invalid.mRd, null);
});

test('reverse resistance reports bending limit from the independent SGN reference case', () => {
  const result = calculateReverseResistance(input(), model);
  assert.ok(Math.abs(result.mRd - 49.57205868934813) < 1e-10);
  assert.ok(Math.abs(result.pEdLim - 24.786029344674064) < 1e-10);
  assert.equal(result.pEdLimUnit, 'kN/m²');
  assert.equal(result.status, REVIEW, 'bending limit does not certify shear, punching, or anchorage');
});

test('reverse load reproduces the one-G one-Q EC2/EN 1990 benchmark', () => {
  const result = reverseLoad();
  assert.equal(result.valid, true);
  assert.equal(result.status, REVIEW, 'the simplified bending scenario is not full structural acceptance');
  assert.ok(Math.abs(result.pEdLim - 24.786029344674064) < 1e-10);
  assert.ok(Math.abs(result.qkLim - 10.674019563116044) < 1e-10);
  assert.ok(Math.abs(result.pqp - 9.702205868934813) < 1e-10);
  assert.equal(result.variableLoad.psi2, 0.3);
  assert.equal(result.operations.length, 4);
  assert.equal(result.operations[2].unit, 'kN/m²');
});

test('reverse load explicitly accounts for self weight once and honors psi2 zero', () => {
  const included = reverseLoad({ ...combination(), gk: 3.5, gkIncludesSelfWeight: false, gsw: 3, actions: [{category:'Q',role:'leading',psi2:0}] });
  assert.equal(included.valid, true);
  assert.equal(included.permanentLoad.gTotal, 6.5);
  assert.ok(Math.abs(included.qkLim - 10.674019563116044) < 1e-10);
  assert.equal(included.pqp, 6.5, 'explicit psi2=0 means no variable quasi-permanent contribution');
  assert.equal(included.status, REVIEW);

  const conflict = reverseLoad({ gsw: 3 });
  assert.equal(conflict.valid, false);
  assert.equal(conflict.qkLim, null);
  assert.equal(conflict.pqp, null);
  assert.match(conflict.errors.join(' '), /podwójne uwzględnienie/);
});

test('reverse load fails when permanent actions alone exceed bending resistance', () => {
  const result = reverseLoad({ gk: 19, gkIncludesSelfWeight: true });
  assert.equal(result.status, FAIL);
  assert.equal(result.valid, false);
  assert.equal(result.qkLim, null);
  assert.equal(result.pqp, null);
  assert.match(result.errors.join(' '), /Samo obciążenie stałe/);
  assert.equal(result.operations.at(-1).status, FAIL);
  assert.match(result.operations.at(-1).substitution, />/);
});

test('reverse load requires explicit factors, G accounting, NA, and rejects unvalidated multiple actions', () => {
  for (const bad of [
    combination({ gammaG: null }),
    combination({ gammaQ: null }),
    combination({ gk: null }),
    combination({ gkIncludesSelfWeight: null }),
    combination({ gkIncludesSelfWeight: false, gsw: null }),
    combination({ actions: [{category:'Q',role:'leading',psi2:null}] }),
    combination({ nationalAnnex: '' }),
    combination({ combination: '' }),
    combination({ actions: [{category:'Q1',role:'leading',psi2:.3},{category:'Q2',role:'accompanying',psi2:.2}] })
  ]) {
    const result = calculateReverseLoad({ sgnInput: input(), model, combination: bad });
    assert.equal(result.valid, false);
    assert.equal(result.qkLim, null);
    assert.equal(result.pqp, null);
    assert.ok(result.errors.length > 0);
  }
});

test('reverse load returns REVIEW without scenario numbers for unsupported structural models', () => {
  const result = reverseLoad({}, {}, { plateWork: 'perimeter' });
  assert.equal(result.valid, false);
  assert.equal(result.status, REVIEW);
  assert.equal(result.qkLim, null);
  assert.equal(result.pqp, null);
});
