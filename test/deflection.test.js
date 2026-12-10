'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { calculateDeflection, PASS, FAIL, REVIEW, NA } = require('../src/deflection');

function close(actual, expected, tolerance = 1e-8) {
  assert.ok(Number.isFinite(actual), `expected finite ${expected}, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * tolerance,
    `expected ${expected}, got ${actual}`);
}

function input(overrides = {}) {
  const base = {
    model: { kind: 'one-way-simply-supported', uniformlyDistributed: true, direction: 'X', zone: 'span', confirmed: true },
    span: { leff: 4000 },
    section: { b: 1000, h: 240, d: 209, dCompression: 31, asTension: 565.4866776461628, asCompression: 0, Es: 200000, Ecm: 31000, fctEff: 2.6 },
    service: { pqp: 8, phi: 2, duration: 'long-term' },
    shrinkage: { epsilonCs: -0.0003, source: 'niezależny przykład przekroju' },
    limits: { referenceLength: 4000, confirmed: true },
    history: { confirmed: true, source: 'jawna historia po montażu', incrementalPqp: 2, phi: 1, duration: 'long-term', epsilonCs: 0 },
    slenderness: { limitLoverD: 26, annex: 'potwierdzony NA', source: 'zweryfikowana granica EC2/NA', asRequired: 400 }
  };
  return {
    ...base, ...overrides,
    model: { ...base.model, ...(overrides.model || {}) },
    span: { ...base.span, ...(overrides.span || {}) },
    section: { ...base.section, ...(overrides.section || {}) },
    service: { ...base.service, ...(overrides.service || {}) },
    limits: { ...base.limits, ...(overrides.limits || {}) },
    history: overrides.history === null ? null : { ...base.history, ...(overrides.history || {}) },
    shrinkage: overrides.shrinkage === null ? null : { ...base.shrinkage, ...(overrides.shrinkage || {}) },
    slenderness: overrides.slenderness === null ? null : { ...base.slenderness, ...(overrides.slenderness || {}) }
  };
}

test('Stage B independently reproduces the one-way transformed-section reference and does not mutate input', () => {
  const p = input();
  const before = structuredClone(p);
  const result = calculateDeflection(p);
  assert.deepEqual(p, before, 'pure module must not mutate caller input');
  assert.equal(result.valid, true);
  assert.equal(result.status, REVIEW, 'local passing checks never become an overall structural PASS');
  close(result.phaseI.neutralAxis, 123.68947297525797);
  close(result.phaseI.inertia, 1230807142.7515104);
  close(result.phaseII.neutralAxis, 57.57341928261163);
  close(result.phaseII.inertia, 314579582.4000476);
  close(result.cracking.mcr / 1e6, 27.513404444235645);
  assert.equal(result.cracking.crackedAtMidspan, false);
  close(result.deflection.mechanical, 2.0967096075841747);
  close(result.deflection.shrinkage, 0.43165504162532436);
  close(result.deflection.total, 2.528364649209499);
  assert.equal(result.limits.l250.status, PASS);
  assert.equal(result.limits.l500Increment.status, PASS);
  assert.equal(result.slenderness.status, PASS);
});

test('Stage B uses cracked section and zeta interpolation only above Mcr', () => {
  const low = calculateDeflection(input({ service: { pqp: 8, phi: 0, duration: 'short-term' }, shrinkage: { epsilonCs: 0, source: 'brak skurczu' } }));
  const high = calculateDeflection(input({ service: { pqp: 30, phi: 0, duration: 'short-term' }, shrinkage: { epsilonCs: 0, source: 'brak skurczu' } }));
  assert.equal(low.curvature.zeta, 0);
  assert.equal(high.cracking.crackedAtMidspan, true);
  assert.ok(high.curvature.zeta > 0 && high.curvature.zeta <= 1);
  assert.ok(high.curvature.kappaII > high.curvature.kappaI);
  assert.ok(high.deflection.mechanical > low.deflection.mechanical);
});

test('Stage B accepts real compression steel and changes the cracked transformed section', () => {
  const withoutCompression = calculateDeflection(input({ shrinkage: { epsilonCs: 0, source: 'brak skurczu' } }));
  const withCompression = calculateDeflection(input({ section: { asCompression: 402.1238596594935, dCompression: 31 }, shrinkage: { epsilonCs: 0, source: 'brak skurczu' } }));
  assert.ok(withCompression.phaseII.inertia > withoutCompression.phaseII.inertia);
  assert.notEqual(withCompression.phaseII.neutralAxis, withoutCompression.phaseII.neutralAxis);
});

test('missing shrinkage keeps the mechanical value but suppresses a claimed total deflection', () => {
  const result = calculateDeflection(input({ shrinkage: null, history: null }));
  assert.equal(result.valid, true);
  assert.ok(result.deflection.mechanical > 0);
  assert.equal(result.deflection.total, null);
  assert.equal(result.limits.l250.status, REVIEW);
  assert.equal(result.limits.l500Increment.status, NA);
  assert.match(result.limitations.join(' '), /ε_cs/);
});

test('L/500 is an independently modelled post-installation increment, not total deflection', () => {
  const result = calculateDeflection(input());
  assert.ok(result.limits.l500Increment.deflection > 0);
  assert.notEqual(result.limits.l500Increment.deflection, result.deflection.total);
  close(result.limits.l500Increment.limit, 8);
  assert.equal(result.limits.l500Increment.status, PASS);
});

test('curvature integration converges and creep increases the long-term mechanical deflection', () => {
  const loaded = input({ service: { pqp: 30, phi: 2, duration: 'long-term' } });
  const n200 = calculateDeflection({ ...loaded, integrationSegments: 200 });
  const n400 = calculateDeflection({ ...loaded, integrationSegments: 400 });
  assert.equal(n200.limits.l250.status, FAIL, 'visible warning is retained when the local L/250 comparison exceeds');
  assert.ok(Math.abs(n400.deflection.mechanical - n200.deflection.mechanical) / n400.deflection.mechanical < 0.001,
    'doubling Simpson stations converges the cracked response');
  const shortTerm = calculateDeflection(input({ service: { pqp: 8, phi: 0, duration: 'short-term' } }));
  const longTerm = calculateDeflection(input({ service: { pqp: 8, phi: 2, duration: 'long-term' } }));
  assert.ok(longTerm.deflection.mechanical > shortTerm.deflection.mechanical, 'explicit creep raises the long-term response');
});

test('explicit zero load and zero shrinkage remain valid zeros', () => {
  const result = calculateDeflection(input({ service: { pqp: 0, phi: 0, duration: 'short-term' }, shrinkage: { epsilonCs: 0, source: 'zero case' }, history: { incrementalPqp: 0, phi: 0, duration: 'short-term', epsilonCs: 0 } }));
  assert.equal(result.valid, true);
  assert.equal(result.deflection.mechanical, 0);
  assert.equal(result.deflection.shrinkage, 0);
  assert.equal(result.deflection.total, 0);
});

test('incomplete post-installation history cannot masquerade as an L/500 result', () => {
  const result = calculateDeflection(input({ history: { confirmed: false } }));
  assert.equal(result.limits.l500Increment.deflection, null);
  assert.equal(result.limits.l500Increment.status, REVIEW);
});

test('invalid confirmed history is a local L/500 review, not a global input error', () => {
  const result = calculateDeflection(input({ history: { phi: -1 } }));
  assert.equal(result.valid, true);
  assert.equal(result.status, REVIEW);
  assert.deepEqual(result.errors, []);
  assert.equal(result.limits.l500Increment.status, REVIEW);
  assert.equal(result.limits.l500Increment.deflection, null);
  assert.match(result.limits.l500Increment.history, /φ\(t,t₀\) przyrostu musi być nieujemne/);
  assert.match(result.limitations.join(' '), /L\/500 nie wyznaczono/);
});

test('classic browser script publishes the same Stage B API without CommonJS', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/deflection.js'), 'utf8');
  const browser = { globalThis: {} };
  vm.runInNewContext(source, browser, { filename: 'deflection.js' });
  const api = browser.globalThis.EC2Deflection;
  assert.equal(typeof api.calculateDeflection, 'function');
  assert.equal(api.PASS, PASS);
  assert.equal(api.FAIL, FAIL);
  assert.equal(api.REVIEW, REVIEW);
  assert.equal(api.NA, NA);
  assert.equal(api.calculateDeflection(input()).valid, true);
});

test('unsupported models, missing real reinforcement and invalid geometry do not fabricate deflection', () => {
  const twoWay = calculateDeflection(input({ model: { kind: 'two-way', confirmed: true } }));
  assert.equal(twoWay.status, REVIEW);
  assert.equal(twoWay.deflection.total, null);
  const invalid = calculateDeflection(input({ section: { asTension: null, d: 260 } }));
  assert.equal(invalid.valid, false);
  assert.equal(invalid.status, FAIL);
  assert.equal(invalid.deflection.total, null);
});

test('slenderness is a separate NA-dependent comparison and can fail without turning Stage B into a global pass', () => {
  const result = calculateDeflection(input({ slenderness: { limitLoverD: 10 } }));
  assert.equal(result.slenderness.status, FAIL);
  assert.equal(result.status, FAIL);
  const missing = calculateDeflection(input({ slenderness: null }));
  assert.equal(missing.slenderness.status, REVIEW);
});
