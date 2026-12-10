(function (root) {
  'use strict';

  const core = typeof module !== 'undefined' ? require('./core') : root.EC2;
  const engine = typeof module !== 'undefined' ? require('./deflection') : root.EC2Deflection;
  const known = Number.isFinite;
  const REVIEW = core.REVIEW;

  function reviewOnly(reason, model = null) {
    return {
      valid: false, status: REVIEW, errors: [], limitations: [reason], model,
      input: null, phaseI: null, phaseII: null, cracking: null, curvature: null,
      shrinkage: null, integration: null,
      deflection: { mechanical: null, shrinkage: null, total: null },
      limits: { l250: null, l500Increment: { status: REVIEW } },
      slenderness: { status: REVIEW, actual: null, limit: null }, operations: []
    };
  }

  function calculateStageB(sgnResult, sguResult, stageB = {}, reverseLoad = null) {
    if (stageB.enabled !== true) return null;
    const raw = sgnResult?.input;
    if (!raw || typeof raw !== 'object') return reviewOnly('Brak znormalizowanych danych SGN.');

    const zone = raw.reverseLoad?.zone;
    const model = {
      kind: 'one-way-simply-supported',
      uniformlyDistributed: raw.reverseLoad?.loadModel === 'uniform',
      direction: raw.direction,
      zone,
      confirmed: stageB.confirmed === true && raw.plateWork === 'one-way' && raw.simple === true &&
        sgnResult.spanGeometry === core.PASS && sgnResult.supportBearingStatus === core.PASS &&
        raw.reverseLoad?.loadModel === 'uniform' && zone === 'span'
    };
    if (!engine?.calculateDeflection) return reviewOnly('Stage B engine is not exposed to this runtime yet.', model);

    const top = raw.top;
    const bottom = raw.bottom;
    const asTension = bottom?.present === true ? core.steelArea(bottom) : null;
    const asCompression = top?.present === false ? 0 : top?.present === true ? core.steelArea(top) : null;
    const pqp = raw.reverseLoad?.mode === 'reverse' ?
      (reverseLoad?.valid === true ? reverseLoad.pqp : null) :
      (sguResult?.loadReview === false ? sguResult.pqp : null);
    const fctEff = raw.sgu?.fctEff;
    const dCompression = top?.present === false ? 0 :
      known(top?.axis) ? top.axis : known(top?.phi) && known(raw.cover) ? raw.cover + top.phi / 2 : null;

    if (!model.confirmed) {
      return engine.calculateDeflection({ model });
    }
    const missing = [];
    for (const [label, value] of [
      ['l_eff', sgnResult.input.leff], ['p_qp', pqp], ['A_s,t', asTension],
      ['A_s,c', asCompression], ['d', sgnResult.dBottom], ['d\'', dCompression],
      ['E_s', raw.Es], ['E_cm', sguResult?.ecm], ['f_ct,eff', fctEff], ['φ', sguResult?.phi]
    ]) if (!known(value)) missing.push(label);
    if (!['long-term', 'short-term'].includes(stageB.duration)) missing.push('czas działania β');
    if (missing.length) {
      return reviewOnly('Brak wymaganych danych etapu B: ' + missing.join(', ') + '.', model);
    }

    const shrinkageData = stageB.shrinkage || {};
    const shrinkageSupplied = known(shrinkageData.epsilonCs) && String(shrinkageData.source || '').trim();
    const shrinkageEnteredWithoutSource = known(shrinkageData.epsilonCs) && !shrinkageSupplied;
    const historyData = stageB.history || {};
    const historyTouched = historyData.confirmed === true || String(historyData.source || '').trim() ||
      [historyData.incrementalPqp, historyData.phi, historyData.epsilonCs].some(known);
    const historyComplete = historyData.confirmed === true && String(historyData.source || '').trim() &&
      known(historyData.incrementalPqp) && known(historyData.phi) &&
      ['long-term', 'short-term'].includes(historyData.duration) && known(historyData.epsilonCs);

    const deflectionInput = {
      model,
      span: { leff: sgnResult.input.leff },
      section: {
        b: raw.b, h: raw.h, d: sgnResult.dBottom, dCompression,
        asTension, asCompression, Es: raw.Es, Ecm: sguResult.ecm, fctEff
      },
      service: { pqp, phi: sguResult.phi, duration: stageB.duration },
      limits: { referenceLength: raw.sgu?.limitLength, confirmed: raw.sgu?.limitConfirmed === true },
      slenderness: stageB.slenderness || undefined,
      integrationSegments: stageB.integrationSegments
    };
    if (shrinkageSupplied) deflectionInput.shrinkage = shrinkageData;
    if (historyComplete) deflectionInput.history = historyData;
    else if (historyTouched) deflectionInput.history = { confirmed: false, source: '' };

    const result = engine.calculateDeflection(deflectionInput);
    if (shrinkageEnteredWithoutSource) result.limitations.push('Wprowadzono ε_cs bez źródła; nie wyznaczono pełnego ugięcia ze skurczem.');
    if (historyTouched && !historyComplete) result.limitations.push('Historia L/500 jest niepełna; nie wyznaczono przyrostu po zabudowie.');
    return result;
  }

  const api = { calculateStageB };
  if (typeof module !== 'undefined') module.exports = api;
  else root.EC2DeflectionAdapter = api;
})(globalThis);
