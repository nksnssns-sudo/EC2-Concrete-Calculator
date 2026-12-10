(function (root) {
  'use strict';

  const core = typeof module !== 'undefined' ? require('./core') : root.EC2;
  const REVIEW = core.REVIEW;
  const known = Number.isFinite;

  function review(reason, details = {}) {
    return { valid: false, status: REVIEW, mRd: null, pEdLim: null, reason, ...details };
  }

  /**
   * Resolve a verified span resistance for the later reverse-load stages.
   * This adapter deliberately does not infer a load or alter the SGN input.
   *
   * input: complete EC2 input for the selected direction and span zone.
   * model: explicit one-way, simply supported, uniformly loaded span model.
   */
  function calculateReverseResistance(input, model = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return review('Brak kompletnego wejścia obliczeń SGN.');
    }
    const errors = [];
    if (model.plateWork !== 'one-way' || input.plateWork !== 'one-way') {
      errors.push('Model odwrotny wymaga płyty jednokierunkowej.');
    }
    if (!['X', 'Y'].includes(model.direction) || input.direction !== model.direction) {
      errors.push('Kierunek musi być jawnie wskazany i zgodny z danymi SGN.');
    }
    if (model.zone !== 'span') errors.push('Obsługiwana jest wyłącznie jawnie wskazana strefa przęsłowa.');
    if (model.support !== 'simply-supported' || input.simple !== true) {
      errors.push('Wymagany jest potwierdzony schemat jednoprzęsłowy swobodnie podparty.');
    }
    if (model.load !== 'uniform') errors.push('Wymagane jest jawne równomierne obciążenie powierzchniowe.');
    if (input.bottom?.present !== true || !known(input.bottom?.phi) || !known(input.bottom?.spacing)) {
      errors.push('Brak potwierdzonego dolnego zbrojenia przęsłowego dla wybranego kierunku.');
    }
    if (input.leffMode !== 'auto') errors.push('Wymagane jest automatycznie zweryfikowane rzeczywiste l_eff wg EC2.');
    if (errors.length) return review(errors.join(' '), { errors, direction: model.direction ?? null, zone: model.zone ?? null });

    // calculate() is the authoritative SGN path: consume its span MRd and its
    // existing span/geometry validation, without reimplementing the section.
    const result = core.calculate(input);
    if (result.errors?.length) {
      return review('Nieprawidłowe dane SGN: ' + result.errors.join(' '), {
        errors: result.errors, direction: model.direction, zone: model.zone
      });
    }
    if (result.spanGeometry !== core.PASS || !known(result.input?.leff) || result.input.leff <= 0) {
      return review('Geometria rzeczywistej rozpiętości nie jest potwierdzona.', {
        direction: model.direction, zone: model.zone, spanGeometry: result.spanGeometry,
        leff: known(result.input?.leff) ? result.input.leff : null
      });
    }
    if (!result.span || !known(result.span.result) || result.span.result <= 0 ||
        !known(result.dBottom) || !known(result.spanAs) || !known(result.materials?.fyd)) {
      return review('Nie można uzyskać nośności MRd z ważnego modelu przekroju.', {
        direction: model.direction, zone: model.zone,
        spanModelStatus: result.spanCapacityStatus
      });
    }

    const leffM = result.input.leff / 1000;
    const mRd = result.span.result / 1e6;
    const pEdLim = 8 * mRd / (leffM ** 2);
    if (!known(pEdLim) || pEdLim <= 0) {
      return review('Nie można wyznaczyć granicy obciążenia dla podanego MRd i l_eff.', {
        direction: model.direction, zone: model.zone, leff: result.input.leff
      });
    }

    return {
      valid: true,
      status: core.REVIEW,
      direction: model.direction,
      zone: model.zone,
      model: 'one-way / simply-supported / uniform-load',
      mRd,
      mRdUnit: 'kN·m/m',
      pEdLim,
      pEdLimUnit: 'kN/m²',
      leff: result.input.leff,
      leffUnit: 'mm',
      reinforcement: { as: result.spanAs, asUnit: 'mm²/m', phi: input.bottom.phi, spacing: input.bottom.spacing },
      section: { d: result.dBottom, dUnit: 'mm', h: input.h, b: input.b },
      material: { fyd: result.materials.fyd, fydUnit: 'MPa' },
      source: 'EC2.calculate().span.result — existing SGN flexural resistance calculation',
      operations: [{
        title: 'Granica równomiernego obciążenia ze względu na zginanie SGN',
        formula: 'p_Ed,lim = 8 m_Rd / l_eff²',
        substitution: '8 × ' + mRd + ' / (' + leffM + ')²',
        value: pEdLim,
        unit: 'kN/m²',
        source: 'EN 1992-1-1:2004, §6.1; model jednoprzęsłowego pasa swobodnie podpartego z równomiernym obciążeniem',
        symbols: 'm_Rd — nośność istniejącego zbrojenia przęsłowego [kN·m/m]; l_eff — rzeczywista rozpiętość efektywna EC2 [m].'
      }],
      limitations: [
        'MRd is a section resistance, not an actual service moment or an overall structural PASS.',
        'Support-zone reinforcement, shear, punching, anchorage, and other required checks are separate.'
      ]
    };
  }

  const api = { calculateReverseResistance };
  if (typeof module !== 'undefined') module.exports = api;
  else root.EC2ReverseLoad = api;
})(globalThis);
