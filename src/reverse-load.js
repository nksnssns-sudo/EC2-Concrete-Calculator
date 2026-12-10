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

  /**
   * Combine the validated span resistance with one explicit EN 1990 G/Q case.
   * Returns pEdLim, qkLim and pqp; all non-bending structural criteria remain
   * REVIEW. Unsupported or incomplete scenarios suppress qkLim and pqp.
   */
  function calculateReverseLoad({ sgnInput, model, combination } = {}) {
    const resistance = calculateReverseResistance(sgnInput, model);
    const errors = [];
    const noLoadNumbers = extra => ({
      ...resistance,
      valid: false,
      status: REVIEW,
      qkLim: null,
      pqp: null,
      qkLimUnit: 'kN/m²',
      pqpUnit: 'kN/m²',
      errors: extra
    });
    if (!resistance.valid) return noLoadNumbers(resistance.errors || [resistance.reason]);
    if (!combination || typeof combination !== 'object' || Array.isArray(combination)) {
      return noLoadNumbers(['Brak jawnego scenariusza kombinacji EN 1990.']);
    }
    const gk = combination.gk;
    const gammaG = combination.gammaG;
    const gammaQ = combination.gammaQ;
    const actions = combination.actions;
    if (!known(gk) || gk < 0) errors.push('g_k musi być podane jako nieujemne obciążenie stałe.');
    if (!known(gammaG) || gammaG <= 0) errors.push('γ_G musi być jawnie podane jako dodatnia wartość.');
    if (!known(gammaQ) || gammaQ <= 0) errors.push('γ_Q musi być jawnie podane jako dodatnia wartość.');
    if (typeof combination.gkIncludesSelfWeight !== 'boolean') errors.push('Jawnie wskaż, czy g_k zawiera ciężar własny.');
    let gsw = null;
    if (combination.gkIncludesSelfWeight === true && combination.gsw !== null && combination.gsw !== undefined) {
      errors.push('Ciężar własny jest już zawarty w g_k; dodatkowe g_sw powoduje podwójne uwzględnienie.');
    } else if (combination.gkIncludesSelfWeight === false) {
      if (!known(combination.gsw) || combination.gsw < 0) errors.push('Przy g_k bez ciężaru własnego wymagane jest jawne, nieujemne g_sw.');
      else gsw = combination.gsw;
    }
    if (!Array.isArray(actions) || actions.length !== 1) {
      errors.push('Obsługiwane jest tylko jedno zmienne oddziaływanie wiodące; wiele oddziaływań wymaga osobnego, uzasadnionego modelu skalowania.');
    }
    const action = Array.isArray(actions) && actions.length === 1 ? actions[0] : null;
    if (!action || typeof action !== 'object' || action.role !== 'leading' || typeof action.category !== 'string' || !action.category.trim()) {
      errors.push('Wymagane jest jedno jawnie nazwane oddziaływanie zmienne wiodące.');
    }
    const psi2 = action?.psi2;
    if (!known(psi2) || psi2 < 0 || psi2 > 1) errors.push('ψ₂ musi być jawnie podane w zakresie 0–1.');
    if (typeof combination.combination !== 'string' || !combination.combination.trim()) errors.push('Wskaż przyjętą kombinację SGN wg EN 1990.');
    if (typeof combination.nationalAnnex !== 'string' || !combination.nationalAnnex.trim()) errors.push('Wskaż załącznik krajowy/założenie dla współczynników kombinacji.');
    if (errors.length) return noLoadNumbers(errors);

    const gTotal = gk + (combination.gkIncludesSelfWeight ? 0 : gsw);
    const pEdFromG = gammaG * gTotal;
    const qMargin = resistance.pEdLim - pEdFromG;
    if (![gTotal, pEdFromG, qMargin].every(known)) return noLoadNumbers(['Kombinacja przekracza zakres liczbowy.']);
    const permanentCheck = {
      title: 'Kontrola granicy od oddziaływań stałych',
      formula: 'γ_G g_k,total ≤ p_Ed,lim',
      substitution: gammaG + ' × ' + gTotal + ' = ' + pEdFromG + (qMargin >= 0 ? ' ≤ ' : ' > ') + resistance.pEdLim,
      value: pEdFromG,
      unit: 'kN/m²',
      source: 'EN 1990, jawne współczynniki γ_G i scenariusz G użytkownika',
      symbols: 'Ciężar własny jest ujęty dokładnie raz; kontrola obejmuje wyłącznie granicę zginania.',
      status: qMargin >= 0 ? core.PASS : core.FAIL,
      conclusion: qMargin >= 0 ? 'Oddziaływanie stałe nie przekracza granicy zginania.' : 'Oddziaływanie stałe przekracza granicę zginania.'
    };
    if (qMargin < 0) {
      return {
        ...resistance,
        valid: false,
        status: core.FAIL,
        qkLim: null,
        pqp: null,
        qkLimUnit: 'kN/m²', pqpUnit: 'kN/m²',
        errors: ['Samo obciążenie stałe γ_G g_k przekracza granicę zginania p_Ed,lim.'],
        permanentLoad: { gk, gsw, gkIncludesSelfWeight: combination.gkIncludesSelfWeight, gTotal, gammaG, pEd: pEdFromG },
        operations: [...resistance.operations, permanentCheck],
        limitations: [...resistance.limitations, 'Scenariusz nie spełnia granicy SGN już dla oddziaływań stałych.']
      };
    }

    const qkLim = qMargin / gammaQ;
    const pqp = gTotal + psi2 * qkLim;
    if (![qkLim, pqp].every(known) || qkLim < 0 || pqp < 0) {
      return noLoadNumbers(['Wynik kombinacji obciążeń jest poza poprawnym zakresem.']);
    }
    return {
      ...resistance,
      valid: true,
      status: REVIEW,
      qkLim,
      qkLimUnit: 'kN/m²',
      pqp,
      pqpUnit: 'kN/m²',
      permanentLoad: { gk, gsw, gkIncludesSelfWeight: combination.gkIncludesSelfWeight, gTotal, gammaG, pEd: pEdFromG },
      variableLoad: { category: action.category, role: action.role, gammaQ, psi0: action.psi0 ?? null, psi2 },
      combination: { name: combination.combination, nationalAnnex: combination.nationalAnnex },
      operations: [...resistance.operations, permanentCheck,
        {
          title: 'Pozostała granica oddziaływania zmiennego',
          formula: 'q_k,lim = (p_Ed,lim − γ_G g_k,total) / γ_Q',
          substitution: '(' + resistance.pEdLim + ' − ' + gammaG + ' × ' + gTotal + ') / ' + gammaQ,
          value: qkLim,
          unit: 'kN/m²',
          source: 'EN 1990, przyjęta kombinacja ' + combination.combination + '; jawne założenie ' + combination.nationalAnnex,
          symbols: 'g_k,total zawiera ciężar własny dokładnie raz; oddziaływanie zmienne jest jednym wiodącym działaniem.'
        },
        {
          title: 'Obciążenie quasi-stałe przekazane do SGU',
          formula: 'p_qp = g_k,total + ψ₂ q_k,lim',
          substitution: gTotal + ' + ' + psi2 + ' × ' + qkLim,
          value: pqp,
          unit: 'kN/m²',
          source: 'EN 1990:2002+A1:2005, §6.5.3 (6.16b); jawny współczynnik ψ₂ podany przez użytkownika',
          symbols: 'p_qp jest scenariuszem wynikowym z granicznego obciążenia; nie jest rzeczywistym obciążeniem ustalonym ze stali.'
        }
      ],
      limitations: [...resistance.limitations,
        'Współczynniki γ i ψ oraz załącznik krajowy muszą być potwierdzone dla właściwego projektu; wartości nie są dobierane automatycznie.',
        'Model obsługuje jedno zmienne oddziaływanie wiodące. Wiele działań i alternatywne kombinacje pozostają DO SPRAWDZENIA.',
        'Wynik dotyczy granicy zginania SGN; ścinanie, przebicie, zakotwienie i pozostałe kontrole nie są zastąpione.'
      ]
    };
  }

  const api = { calculateReverseResistance, calculateReverseLoad };
  if (typeof module !== 'undefined') module.exports = api;
  else root.EC2ReverseLoad = api;
})(globalThis);
