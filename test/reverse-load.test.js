const test = require('node:test');
const assert = require('node:assert/strict');
const { defaults, PASS, REVIEW } = require('../src/core');
const { calculateReverseResistance } = require('../src/reverse-load');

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
