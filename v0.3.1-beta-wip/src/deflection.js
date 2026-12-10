'use strict';

// Stage B is intentionally self-contained. Shared core/UI integration belongs
// to Agent 1; this file must remain a pure CommonJS module.
const PASS = 'SPEŁNIA';
const FAIL = 'NIE SPEŁNIA';
const REVIEW = 'DO SPRAWDZENIA';
const NA = 'NIE DOTYCZY';
const known = value => Number.isFinite(value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function operation(title, formula, substitution, value, unit, source, status = REVIEW, conclusion = '') {
  return { title, formula, substitution, value, unit, source, status, conclusion };
}

function empty(input, errors = [], limitations = [], model = null) {
  return {
    valid: errors.length === 0,
    status: errors.length ? FAIL : REVIEW,
    errors, limitations, model,
    input: null, phaseI: null, phaseII: null, cracking: null, curvature: null,
    shrinkage: null, integration: null,
    deflection: { mechanical: null, shrinkage: null, total: null },
    limits: { l250: null, l500Increment: null },
    slenderness: { status: REVIEW, actual: null, limit: null },
    operations: []
  };
}

function modelStatus(model) {
  if (!model || typeof model !== 'object') return 'Brak jawnego modelu statycznego.';
  if (model.kind !== 'one-way-simply-supported') return 'Etap B obsługuje tylko pas jednokierunkowy swobodnie podparty.';
  if (model.uniformlyDistributed !== true) return 'Etap B wymaga jawnie potwierdzonego obciążenia równomiernego.';
  if (!['X', 'Y'].includes(model.direction)) return 'Wybierz jawny kierunek X albo Y.';
  if (model.zone !== 'span') return 'Etap B wymaga zbrojenia rzeczywistego przęsła, nie strefy krawędziowej lub podporowej.';
  if (model.confirmed !== true) return 'Potwierdź model jednoprzęsłowej płyty swobodnie podpartej.';
  return null;
}

function positive(errors, value, name, zero = false) {
  if (!known(value) || (zero ? value < 0 : value <= 0)) {
    errors.push(name + (zero ? ' musi być nieujemne.' : ' musi być dodatnie.'));
    return null;
  }
  return value;
}

function serviceData(errors, service, label = '') {
  const pqp = positive(errors, service?.pqp, 'p_qp' + label, true);
  const phi = positive(errors, service?.phi, 'φ(t,t₀)' + label, true);
  const duration = service?.duration;
  if (!['long-term', 'short-term'].includes(duration)) errors.push('Czas działania' + label + ' musi być long-term albo short-term.');
  return { pqp, phi, duration, beta: duration === 'long-term' ? 0.5 : duration === 'short-term' ? 1 : null };
}

function sectionProperties(section, eceff, errors) {
  const { b, h, d, dCompression: dc, asTension: ast, asCompression: asc, Es, fctEff } = section;
  const alpha = Es / eceff;
  const equivalentTension = (alpha - 1) * ast;
  const equivalentCompression = (alpha - 1) * asc;
  const grossArea = b * h;
  const areaI = grossArea + equivalentTension + equivalentCompression;
  const centroidI = (grossArea * h / 2 + equivalentTension * d + equivalentCompression * dc) / areaI;
  const iI = b * h ** 3 / 12 + grossArea * (h / 2 - centroidI) ** 2 +
    equivalentTension * (d - centroidI) ** 2 + equivalentCompression * (dc - centroidI) ** 2;
  const yTension = h - centroidI;
  const mcr = fctEff * iI / yTension;
  const qa = b / 2;
  const qb = alpha * (ast + asc);
  const qc = -alpha * (ast * d + asc * dc);
  const discriminant = qb ** 2 - 4 * qa * qc;
  const xII = discriminant > 0 ? (-qb + Math.sqrt(discriminant)) / (2 * qa) : null;
  if (!known(xII) || xII <= 0 || xII >= d) {
    errors.push('Nie można wyznaczyć dodatniej osi obojętnej przekroju zarysowanego.');
    return null;
  }
  const iII = b * xII ** 3 / 3 + alpha * asc * (xII - dc) ** 2 + alpha * ast * (d - xII) ** 2;
  if (![alpha, centroidI, iI, yTension, mcr, iII].every(value => known(value) && value > 0)) {
    errors.push('Właściwości przekroju I/II są poza zakresem liczbowym.');
    return null;
  }
  return { alpha, centroidI, iI, yTension, mcr, xII, iII };
}

function shrinkageCurvature(section, eceff, epsilonCs) {
  if (!known(epsilonCs)) return null;
  const { b, h, d, dCompression: dc, asTension: ast, asCompression: asc, Es } = section;
  const concreteArea = b * h;
  const steelDelta = Es - eceff;
  const stiffnessArea = eceff * concreteArea + steelDelta * (ast + asc);
  const centroid = (eceff * concreteArea * h / 2 + steelDelta * ast * d + steelDelta * asc * dc) / stiffnessArea;
  const stiffnessI = eceff * (b * h ** 3 / 12 + concreteArea * (h / 2 - centroid) ** 2) +
    steelDelta * ast * (d - centroid) ** 2 + steelDelta * asc * (dc - centroid) ** 2;
  const freeShrinkageMoment = eceff * concreteArea * epsilonCs * (h / 2 - centroid);
  if (!known(stiffnessI) || stiffnessI <= 0) return null;
  const curvature = freeShrinkageMoment / stiffnessI;
  return Object.is(curvature, -0) ? 0 : curvature;
}

function simpsonMidspan(curvatureAt, length, segments) {
  const dx = length / segments;
  let sum = 0;
  for (let i = 0; i <= segments; i += 1) {
    const x = i * dx;
    const unitMoment = x <= length / 2 ? x / 2 : (length - x) / 2;
    const factor = i === 0 || i === segments ? 1 : i % 2 ? 4 : 2;
    sum += factor * curvatureAt(x) * unitMoment;
  }
  return sum * dx / 3;
}

function response(section, length, service, shrinkage, segments, errors) {
  const eceff = section.Ecm / (1 + service.phi);
  if (!known(eceff) || eceff <= 0) { errors.push('E_c,eff musi być dodatnie.'); return null; }
  const properties = sectionProperties(section, eceff, errors);
  if (!properties) return null;
  const q = service.pqp * section.b / 1000;
  const momentAt = x => q * x * (length - x) / 2;
  const curvatureAtMoment = moment => {
    const kappaI = moment / (eceff * properties.iI);
    if (moment <= properties.mcr || moment === 0) return { kappaI, kappaII: null, zeta: 0, kappa: kappaI, sigmaS: 0, sigmaSr: 0 };
    const kappaII = moment / (eceff * properties.iII);
    const sigmaS = section.Es * kappaII * (section.d - properties.xII);
    const sigmaSr = section.Es * (properties.mcr / (eceff * properties.iII)) * (section.d - properties.xII);
    const zeta = clamp(1 - service.beta * (sigmaSr / sigmaS) ** 2, 0, 1);
    return { kappaI, kappaII, zeta, kappa: (1 - zeta) * kappaI + zeta * kappaII, sigmaS, sigmaSr };
  };
  const midMoment = momentAt(length / 2);
  const mid = curvatureAtMoment(midMoment);
  const mechanical = simpsonMidspan(x => curvatureAtMoment(momentAt(x)).kappa, length, segments);
  const kappaShrinkage = shrinkage ? shrinkageCurvature(section, eceff, shrinkage.epsilonCs) : null;
  if (shrinkage && !known(kappaShrinkage)) errors.push('Nie można wyznaczyć krzywizny skurczowej.');
  const shrinkageDeflection = kappaShrinkage === null ? null : kappaShrinkage * length ** 2 / 8;
  return {
    eceff, q, properties, midMoment, mid,
    mechanical, kappaShrinkage, shrinkageDeflection,
    total: shrinkage ? mechanical + shrinkageDeflection : null
  };
}

function optionalShrinkage(value, label, errors, limitations) {
  if (value === null || value === undefined) {
    limitations.push('Brak ε_cs' + label + ': pełne ugięcie ze skurczem pozostaje DO SPRAWDZENIA.');
    return null;
  }
  if (!known(value.epsilonCs) || !String(value.source || '').trim()) {
    errors.push('ε_cs' + label + ' wymaga liczby i źródła/uzasadnienia.');
    return null;
  }
  return { epsilonCs: value.epsilonCs, source: String(value.source) };
}

function incrementalHistory(history, limitations) {
  if (history === null || history === undefined) return { status: NA, reason: 'Brak historii po wykonaniu elementów wrażliwych.' };
  if (history.confirmed !== true || !String(history.source || '').trim()) {
    limitations.push('Historia do L/500 nie została potwierdzona.');
    return { status: REVIEW, reason: 'Potwierdź historię i źródło danych.' };
  }
  const historyErrors = [];
  const service = serviceData(historyErrors, { pqp: history.incrementalPqp, phi: history.phi, duration: history.duration }, ' przyrostu');
  const shrinkage = optionalShrinkage({ epsilonCs: history.epsilonCs, source: history.source }, ' przyrostu', historyErrors, []);
  if (historyErrors.length) {
    const reason = historyErrors.join(' ');
    limitations.push(`L/500 nie wyznaczono: ${reason}`);
    return { status: REVIEW, reason };
  }
  return { status: REVIEW, service, shrinkage, source: history.source };
}

function slendernessCheck(input, section, length, limitations) {
  const actual = length / section.d;
  const data = input?.slenderness;
  if (!data) return { status: REVIEW, actual, limit: null, reason: 'Brak NA-zależnej granicy l/d oraz A_s,req.' };
  if (!known(data.limitLoverD) || data.limitLoverD <= 0 || !known(data.asRequired) || data.asRequired <= 0 ||
      !String(data.annex || '').trim() || !String(data.source || '').trim()) {
    limitations.push('Kontrola smukłości wymaga potwierdzonej granicy EC2/NA, A_s,req i źródła.');
    return { status: REVIEW, actual, limit: null, reason: 'Dane smukłości niepełne.' };
  }
  const status = actual <= data.limitLoverD ? PASS : FAIL;
  return { status, actual, limit: data.limitLoverD, asRequired: data.asRequired, source: data.source, annex: data.annex,
    reason: 'Porównanie z jawnie dostarczoną, zweryfikowaną granicą EC2/NA; granica nie jest domyślnie wyznaczana przez moduł.' };
}

function calculateDeflection(input = {}) {
  const errors = [], limitations = [];
  const modelReason = modelStatus(input.model);
  const model = { ...(input.model || {}), status: modelReason ? REVIEW : PASS, reason: modelReason };
  if (modelReason) return empty(input, [], [modelReason], model);
  const raw = input.section || {};
  const section = {
    b: positive(errors, raw.b, 'b'), h: positive(errors, raw.h, 'h'), d: positive(errors, raw.d, 'd'),
    dCompression: raw.asCompression === 0 ? (known(raw.dCompression) ? raw.dCompression : 0) : positive(errors, raw.dCompression, 'd\' dla zbrojenia ściskanego'),
    asTension: positive(errors, raw.asTension, 'A_s,t'), asCompression: positive(errors, raw.asCompression, 'A_s,c', true),
    Es: positive(errors, raw.Es, 'E_s'), Ecm: positive(errors, raw.Ecm, 'E_cm'), fctEff: positive(errors, raw.fctEff, 'f_ct,eff')
  };
  const length = positive(errors, input.span?.leff, 'l_eff');
  const service = serviceData(errors, input.service || {});
  if (section.h !== null && section.d !== null && section.d >= section.h) errors.push('d musi leżeć wewnątrz przekroju h.');
  if (section.asCompression > 0 && (section.dCompression <= 0 || section.dCompression >= section.d)) errors.push('d\' musi leżeć nad zbrojeniem rozciąganym i wewnątrz przekroju.');
  if (errors.length) return empty(input, errors, limitations, model);
  const shrinkage = optionalShrinkage(input.shrinkage, '', errors, limitations);
  const segments = input.integrationSegments === undefined ? 200 : input.integrationSegments;
  if (!Number.isInteger(segments) || segments < 20 || segments % 2) errors.push('Liczba podziałów całkowania musi być parzysta i nie mniejsza niż 20.');
  if (errors.length) return empty(input, errors, limitations, model);
  const main = response(section, length, service, shrinkage, segments, errors);
  if (!main || errors.length) return empty(input, errors, limitations, model);

  const limitLength = input.limits?.referenceLength;
  const limitConfirmed = input.limits?.confirmed === true;
  const w250 = known(limitLength) && limitLength > 0 ? limitLength / 250 : null;
  const l250Status = main.total === null || w250 === null || !limitConfirmed ? REVIEW : Math.abs(main.total) <= w250 ? PASS : FAIL;
  if (!limitConfirmed || w250 === null) limitations.push('L/250 wymaga potwierdzonej rzeczywistej długości odniesienia.');

  const history = incrementalHistory(input.history, limitations);
  let increment = null;
  if (history.service && history.shrinkage && !errors.length) increment = response(section, length, history.service, history.shrinkage, segments, errors);
  const w500 = known(limitLength) && limitLength > 0 ? limitLength / 500 : null;
  const l500Status = increment?.total === undefined || increment?.total === null || w500 === null || history.status !== REVIEW ?
    (history.status === NA ? NA : REVIEW) : Math.abs(increment.total) <= w500 ? PASS : FAIL;
  const slenderness = slendernessCheck(input, section, length, limitations);
  const exceeded = l250Status === FAIL || l500Status === FAIL || slenderness.status === FAIL;

  const phaseI = { neutralAxis: main.properties.centroidI, inertia: main.properties.iI, alphaE: main.properties.alpha };
  const phaseII = { neutralAxis: main.properties.xII, inertia: main.properties.iII };
  const operations = [
    operation('Efektywny moduł betonu', 'E_c,eff = E_cm/(1+φ)', `${section.Ecm}/(1+${service.phi})`, main.eceff, 'MPa', 'EN 1992-1-1:2004, §7.4.3, (7.20)', REVIEW, 'Pełzanie jest jawnie ujęte przez φ(t,t₀).'),
    operation('Przekrój niezarysowany I', 'I_I = I_c + (α_e−1)ΣA_s(y_s−x_I)²', `x_I=${main.properties.centroidI}; α_e=${main.properties.alpha}`, main.properties.iI, 'mm⁴', 'EN 1992-1-1:2004, §7.4.3', REVIEW, 'Użyto rzeczywistych osi i pól zbrojenia.'),
    operation('Przekrój zarysowany II', 'I_II = bx³/3 + α_e A_s,c(x−d\')² + α_e A_s,t(d−x)²', `x=${main.properties.xII}`, main.properties.iII, 'mm⁴', 'EN 1992-1-1:2004, §7.4.3', REVIEW, 'Beton rozciągany pominięto w fazie II.'),
    operation('Moment zarysowania', 'M_cr = f_ct,eff I_I/y_t', `${section.fctEff}×${main.properties.iI}/${main.properties.yTension}`, main.properties.mcr / 1e6, 'kN·m', 'EN 1992-1-1:2004, §7.4.3', REVIEW, 'Porównanie prowadzone z momentem pasa, nie z M_Rd.'),
    operation('Krzywizna w środku przęsła', 'κ_m=(1−ζ)κ_I+ζκ_II', `M=${main.midMoment / 1e6}; ζ=${main.mid.zeta}`, main.mid.kappa, '1/mm', 'EN 1992-1-1:2004, §7.4.3, (7.18)–(7.19)', REVIEW, main.mid.zeta === 0 ? 'Przekrój niezarysowany w tej stacji.' : 'Uwzględniono interpolację zarysowania.'),
    operation('Ugięcie mechaniczne', 'w = ∫κ(x)m_1(x)dx', `Simpson; n=${segments}; p_qp=${service.pqp}; q=${main.q}`, main.mechanical, 'mm', 'Model belki swobodnie podpartej; EN 1992-1-1:2004, §7.4.3', REVIEW, 'Wynik dotyczy wyłącznie potwierdzonego pasa jednokierunkowego.'),
    operation('Krzywizna skurczowa', 'κ_cs = M_cs/(EI)_tr', shrinkage ? `ε_cs=${shrinkage.epsilonCs}` : 'brak ε_cs', main.kappaShrinkage, '1/mm', 'EN 1992-1-1:2004, §7.4.3, (7.21)', shrinkage ? REVIEW : REVIEW, shrinkage ? 'Krzywizna wynika z jawnie podanego skurczu.' : 'Bez ε_cs nie wyznaczono pełnego ugięcia.'),
    operation('Granica całkowitego ugięcia', 'w_lim = L_ref/250', `L_ref=${limitLength ?? 'brak danych'}; w=${main.total ?? 'brak danych'}`, w250, 'mm', 'EN 1992-1-1:2004, §7.4.1', l250Status, 'L/250 jest lokalną kontrolą, nie ogólnym PASS konstrukcji.'),
    operation('Granica przyrostu po zabudowie', 'Δw_lim = L_ref/500', `L_ref=${limitLength ?? 'brak danych'}; Δw=${increment?.total ?? 'brak danych'}`, w500, 'mm', 'EN 1992-1-1:2004, §7.4.1', l500Status, 'Tylko potwierdzona historia obciążenia pozwala ocenić przyrost.')
  ];
  return {
    valid: errors.length === 0,
    status: exceeded ? FAIL : REVIEW,
    errors, limitations, model,
    input: { span: length, section: { ...section }, service: { ...service }, integrationSegments: segments },
    phaseI, phaseII,
    cracking: { mcr: main.properties.mcr, moment: main.midMoment, crackedAtMidspan: main.midMoment > main.properties.mcr, sigmaS: main.mid.sigmaS, sigmaSr: main.mid.sigmaSr },
    curvature: { kappaI: main.mid.kappaI, kappaII: main.mid.kappaII, zeta: main.mid.zeta, mean: main.mid.kappa },
    shrinkage: { epsilonCs: shrinkage?.epsilonCs ?? null, curvature: main.kappaShrinkage, deflection: main.shrinkageDeflection, source: shrinkage?.source ?? null },
    integration: { method: 'Simpson + mid-span unit load', segments, boundaryConditions: 'simply-supported', load: 'uniformly distributed' },
    deflection: { mechanical: main.mechanical, shrinkage: main.shrinkageDeflection, total: main.total },
    limits: {
      referenceLength: known(limitLength) ? limitLength : null,
      l250: { limit: w250, status: l250Status, utilization: main.total !== null && w250 !== null ? Math.abs(main.total) / w250 : null },
      l500Increment: { limit: w500, deflection: increment?.total ?? null, status: l500Status, utilization: increment && increment.total !== null && w500 !== null ? Math.abs(increment.total) / w500 : null, history: history.reason ?? history.source ?? null }
    },
    slenderness,
    operations
  };
}

const api = { calculateDeflection, PASS, FAIL, REVIEW, NA };

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof globalThis !== 'undefined') globalThis.EC2Deflection = api;
