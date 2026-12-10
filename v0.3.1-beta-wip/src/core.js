(function (root) {
  'use strict';
  const PASS = 'SPEŁNIA', FAIL = 'NIE SPEŁNIA', REVIEW = 'DO SPRAWDZENIA', NA = 'NIE DOTYCZY';
  const known = Number.isFinite;
  const area = phi => Math.PI * phi ** 2 / 4;
  const density = spacing => 1000 / spacing;
  const steelArea = bar => density(bar.spacing) * area(bar.phi);
  const number = value => known(value) ? new Intl.NumberFormat('pl-PL', { maximumSignificantDigits: 9, useGrouping: false }).format(value) : 'brak danych';
  const ec = clause => 'EN 1992-1-1:2004, ' + clause;
  const barAxisMode = bar => bar.axisMode ?? (known(bar.axis) ? 'manual' : 'auto');
  const barAxis = (p, bar) => barAxisMode(bar) === 'manual' ? (known(bar.axis) ? bar.axis : null) :
    known(p.cover) && known(bar.phi) ? p.cover + bar.phi / 2 : null;
  const defaults = {
    edges: ['free', 'support'], mode: 'actions', annex: '', direction: 'X', concrete: 'C25/30', steel: 'B500',
    reverseLoad: {
      mode: 'reverse', zone: '', loadModel: '', category: '', gk: null,
      gkIncludesSelfWeight: null, gsw: null, gammaG: null, gammaQ: null,
      psi2: null, combination: '', nationalAnnex: ''
    },
    stageB: {
      enabled: false, confirmed: false, duration: '',
      shrinkage: { epsilonCs: null, source: '' },
      history: { confirmed: false, source: '', incrementalPqp: null, phi: null, duration: '', epsilonCs: null },
      slenderness: { limitLoverD: null, annex: '', source: '', asRequired: null }
    },
    h: 240, b: 1000, ringWidth: 250, ringHeight: null, wall: null, wallOffset: 0, stirrupDiameter: null, cover: 25, ln: null, leff: null, leffMode: 'auto', bearing1: null, bearing2: null, bearing2Mode: 'manual', secondSupportConfirmed: false, otherSupport: null,
    lx: null, ly: null, plateWork: 'perimeter', lGeom: null, freeLd: null, freeExtension: null,
    fck: 25, fctm: 2.6, fctk: 1.8, fyk: 500, Es: 200000, gc: 1.5, gs: 1.15, acc: 1, act: 1,
    eta1: 1, alphas: [1, 1, 1, 1, 1], aggregate: 16, round: 10, unify: true,
    top: { phi: 8, spacing: 400, axis: null, present: true },
    bottom: { phi: 12, spacing: 200, axis: null, present: true },
    diameters: [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32],
    kA: 0.5, kM: 0.25, freeModel: false, partial: false, reduction: false,
    simple: false, reference: false, udl: false, fullSteel: false, spanAreaProxy: false,
    noShearSteel: false, sameStress: false, useBlockZ: false, peak: true,
    Mspan: null, Msupport: null, V: null, N: null, T: null, spanArea: null,
    FfreeTop: null, FfreeBottom: null, FsupportTop: null, FsupportBottom: null, zTop: null, zBottom: null,
    dTop: null, dMin: null, shift: null, extension: null, extensionMode: 'proposal', extensionConfirmationFor: null, transverse: '',
    geometry: {
      free: { top: {}, bottom: {} },
      support: { top: {}, bottom: {} }
    }
  };

  function validation(p) {
    const errors = [];
    const check = (condition, label) => { if (!condition) errors.push(label); };
    check(Array.isArray(p.edges) && p.edges.length && p.edges.every(x => ['free', 'support'].includes(x)) &&
      new Set(p.edges).size === p.edges.length, 'Wybierz rodzaj krawędzi.');
    check(['actions', 'resistance'].includes(p.mode), 'Nieznany tryb obliczeń.');
    check(p.b === 1000, 'Obsługiwane jest pasmo b = 1000 mm.');
    check(['one-way','perimeter','corners'].includes(p.plateWork ?? 'perimeter'), 'Wybierz prawidłowy schemat płyty.');
    check(['auto','manual'].includes(p.leffMode ?? 'manual'), 'Tryb l_eff musi być automatyczny lub ręczny.');
    check(['auto-overlap','manual'].includes(p.bearing2Mode ?? 'manual'), 'Źródło t₂ musi być automatyczne lub ręczne.');
    check(p.secondSupportConfirmed === undefined || typeof p.secondSupportConfirmed === 'boolean', 'Potwierdzenie tożsamości drugiego oparcia musi być logiczne.');
    check(['proposal','manual'].includes(p.extensionMode ?? 'manual'), 'Źródło zasięgu B musi być propozycją lub ręczne.');
    check(p.extensionConfirmationFor === undefined || p.extensionConfirmationFor === null || typeof p.extensionConfirmationFor === 'string', 'Potwierdzenie propozycji zasięgu B ma nieprawidłowy format.');
    for (const key of ['h', 'cover', 'fck', 'fctm', 'fctk', 'fyk', 'Es', 'gc', 'gs', 'acc', 'act', 'round', 'aggregate']) {
      check(known(p[key]) && p[key] > 0, key + ' musi być dodatnie.');
    }
    check(p.fck <= 50 && p.fck >= 12 && p.fctk <= p.fctm && p.fctm < p.fck &&
      p.gc >= 1 && p.gs >= 1 && p.acc <= 1 && p.act <= 1 && p.fyk >= 400 && p.fyk <= 600,
      'Parametry poza zakresem modelu C12–C50, stali 400–600 MPa lub współczynników materiałowych.');
    check(p.h > 2 * p.cover, 'Sprawdź otulinę względem grubości płyty.');
    check([0.7, 1].includes(p.eta1), 'η₁ musi wynosić 0,7 lub 1.');
    check(Array.isArray(p.alphas) && p.alphas.length === 5 &&
      p.alphas.every(a => known(a) && a >= 0.7 && a <= 1) &&
      [0.7, 1].includes(p.alphas[0]) && [0.7, 1].includes(p.alphas[3]) &&
      p.alphas[1] * p.alphas[2] * p.alphas[4] >= 0.7,
      'Sprawdź α wg tab. 8.2, w tym α₂α₃α₅ ≥ 0,7.');
    check(known(p.kA) && p.kA > 0 && p.kA <= 1, 'kA musi należeć do (0, 1].');
    check(p.kM === 0.25 || (p.kM === 0.15 && p.reduction), 'kM = 0,15 wymaga potwierdzenia dopuszczalności.');
    for (const key of ['Mspan', 'FfreeTop', 'FfreeBottom', 'FsupportTop', 'FsupportBottom', 'spanArea', 'extension', 'freeExtension']) {
      check(p[key] === undefined || p[key] === null || (known(p[key]) && p[key] >= 0), key + ' musi być nieujemne lub puste.');
    }
    for (const key of ['Msupport', 'V', 'N', 'T']) check(p[key] === null || known(p[key]), 'Nieprawidłowe ' + key + '.');
    for (const key of ['ln', 'leff', 'bearing1', 'bearing2', 'otherSupport', 'ringWidth', 'ringHeight', 'wall', 'dTop', 'dMin', 'zTop', 'zBottom', 'shift', 'lx', 'ly', 'lGeom', 'freeLd']) {
      check(p[key] === undefined || p[key] === null || (known(p[key]) && p[key] > 0), key + ' musi być dodatnie lub puste.');
    }
    check(p.stirrupDiameter === null || (known(p.stirrupDiameter) && p.stirrupDiameter >= 0 && p.stirrupDiameter <= 40), 'Średnica strzemion musi wynosić 0–40 mm lub być pusta.');
    check(p.wallOffset === null || known(p.wallOffset), 'Przesunięcie ściany względem wieńca musi być liczbą lub być puste.');
    for (const key of ['dTop', 'dMin', 'zTop', 'zBottom']) check(p[key] === null || p[key] < p.h - p.cover, key + ' poza przekrojem.');
    check(p.leffMode === 'auto' || p.ln === null || p.leff === null || p.leff >= p.ln, 'l_eff nie może być mniejsze od l_n w trybie ręcznym.');
    const routeNumeric = ['startOffset','centerY','straight','tail','mandrel','coverRequired','coverActual','ab','forceAtBend'];
    for (const [edge, sides] of Object.entries(p.geometry || {})) for (const [layer, families] of Object.entries(sides || {})) for (const [family, route] of Object.entries(families || {})) {
      if (!route || typeof route !== 'object' || Array.isArray(route)) { check(false, 'Nieprawidłowa trasa (' + edge + ', ' + layer + ', ' + family + ').'); continue; }
      const where = '(' + edge + ', ' + layer + ', ' + family + ')';
      for (const key of routeNumeric) check(route[key] === undefined || route[key] === null || known(route[key]), key + ' musi być liczbą lub być pusty ' + where + '.');
      check(route.startOffset === undefined || route.startOffset === null || Math.abs(route.startOffset) <= 10000,
        'Położenie początku zakotwienia musi być współrzędną względną w zakresie ±10000 mm ' + where + '.');
      check(route.shape === undefined || route.shape === null || route.shape === '' || ['straight','bend90'].includes(route.shape), 'Nieznany kształt trasy ' + where + '.');
      check(route.direction === undefined || route.direction === null || route.direction === '' || ['up','down'].includes(route.direction), 'Nieznany kierunek zagięcia ' + where + '.');
      check(route.envelope === undefined || route.envelope === null || route.envelope === '' || ['pass','fail'].includes(route.envelope), 'Nieznany status obwiedni trasy ' + where + '.');
      check(route.stirrupEnvelopeConfirmed === undefined || typeof route.stirrupEnvelopeConfirmed === 'boolean', 'Status potwierdzenia strzemion musi być logiczny ' + where + '.');
      check(route.straight === undefined || route.straight === null || route.straight >= 0, 'L₁ nie może być ujemne ' + where + '.');
      check(route.tail === undefined || route.tail === null || route.tail >= 0, 'L₂ nie może być ujemne ' + where + '.');
      check(route.mandrel === undefined || route.mandrel === null || route.mandrel > 0, 'Średnica trzpienia D musi być dodatnia ' + where + '.');
      check(route.ab === undefined || route.ab === null || route.ab > 0, 'Wymiar a_b musi być dodatni ' + where + '.');
      check(route.forceAtBend === undefined || route.forceAtBend === null || route.forceAtBend >= 0, 'F_bt nie może być ujemne ' + where + '.');
    }
    for (const name of ['top', 'bottom']) {
      const bar = p[name];
      const axisMode=bar ? barAxisMode(bar) : null;
      const axis=bar ? barAxis(p,bar) : null;
      check(['auto','manual'].includes(axisMode), 'Tryb osi zbrojenia musi być automatyczny lub ręczny ('+name+').');
      check(bar && known(bar.phi) && bar.phi > 0 && bar.phi <= 40 &&
        known(bar.spacing) && bar.spacing > bar.phi && bar.spacing <= 10000 &&
        (axis === null || axis >= p.cover + bar.phi / 2) &&
        (axis === null || axis + bar.phi / 2 + p.cover < p.h), 'Sprawdź położenie, Ø i rozstaw ' + name + '.');
    }
    if (!errors.length) {
      const topAxis=barAxis(p,p.top), bottomAxis=barAxis(p,p.bottom);
      if(known(topAxis)&&known(bottomAxis)) check(p.h - topAxis - bottomAxis - (p.top.phi + p.bottom.phi) / 2 >=
        Math.max(20, p.aggregate + 5, p.top.phi, p.bottom.phi), 'Za mały prześwit między warstwami.');
    }
    check(Array.isArray(p.diameters) && p.diameters.every(x => known(x) && x >= 6 && x <= 40), 'Nieprawidłowa lista średnic.');
    return errors;
  }

  function recorder() {
    const entries = [];
    function step(title, formula, substitution, value, unit, source, symbols, options = {}) {
      entries.push({ title, formula, substitution, value, unit, source, symbols, ...options });
      return value;
    }
    function check(title, left, op, right, a, b, unit, source, conclusion, symbols = '') {
      const valid = known(a) && known(b);
      const pass = valid && ({
        '≥': a >= b,
        '≤': a <= b,
        '=': Math.abs(a - b) <= 1e-10 * Math.max(1, Math.abs(b))
      }[op] ?? false);
      const status = valid ? (pass ? PASS : FAIL) : REVIEW;
      const relation = !valid ? '↔' : pass ? op : op === '≥' ? '<' : op === '≤' ? '>' : '≠';
      step(title, left + ' ' + op + ' ' + right, number(a) + ' ' + relation + ' ' + number(b), null,
        unit, source, symbols || left + ' i ' + right + ' w jednostkach porównania.', {
          status, conclusion: pass ? conclusion : valid ? 'Warunek niespełniony. Skoryguj dane lub detal.' : 'Uzupełnij dane do porównania.'
        });
      return status;
    }
    return { entries, step, check };
  }

  const n = number;
  function materials(p, r) {
    const fcd = r.step('Wytrzymałość betonu na ściskanie', 'f_cd = α_cc f_ck / γ_c', n(p.acc) + ' × ' + n(p.fck) + ' / ' + n(p.gc),
      p.acc * p.fck / p.gc, 'MPa', ec('3.1.6 (3.15)'), 'f_ck — wytrzymałość charakterystyczna [MPa]; α_cc, γ_c — dane załącznika lub nadpisania.');
    const fctd = r.step('Wytrzymałość betonu na rozciąganie', 'f_ctd = α_ct f_ctk,0.05 / γ_c',
      n(p.act) + ' × ' + n(p.fctk) + ' / ' + n(p.gc), p.act * p.fctk / p.gc, 'MPa',
      ec('3.1.6 (3.16)'), 'f_ctk,0.05 — kwantyl 5% [MPa]; α_ct, γ_c — bezwymiarowe.');
    const fyd = r.step('Granica plastyczności stali', 'f_yd = f_yk / γ_s', n(p.fyk) + ' / ' + n(p.gs),
      p.fyk / p.gs, 'MPa', ec('3.2.7 i 2.4.2.4'), 'f_yk — granica charakterystyczna [MPa]; γ_s — współczynnik częściowy.');
    return { fcd, fctd, fyd };
  }

  function bending(p, m, d, input, inverse, r) {
    const source = ec('3.1.7 (3.19)–(3.22), 6.1');
    const { fcd, fyd } = m;
    const mu = inverse ? input / (p.b * d ** 2 * fcd) : null;
    if (inverse) r.step('Moment względny', 'μ = |M| / (b d² f_cd)',
      n(input) + ' / (' + n(p.b) + ' × ' + n(d) + '² × ' + n(fcd) + ')', mu, '', source,
      'M [N·mm/m], b i d [mm]; d jest przyjętą wysokością użyteczną.');
    const x = inverse ? d * (2 * mu / (1 + Math.sqrt(1 - 2 * mu))) / 0.8 : input * fyd / (0.8 * p.b * fcd);
    const limit = d * 0.0035 / (0.0035 + fyd / p.Es);
    r.step('Oś obojętna', inverse ? 'x = d (1 − √(1 − 2μ)) / λ' : 'x = A_s f_yd / (η λ b f_cd)',
      inverse ? n(d) + ' × (1 − √(1 − 2 × ' + n(mu) + ')) / 0,8' : n(input) + ' × ' + n(fyd) + ' / (1 × 0,8 × ' + n(p.b) + ' × ' + n(fcd) + ')',
      known(x) ? x : null, 'mm', source, 'η = 1, λ = 0,8 dla f_ck ≤ 50 MPa.');
    r.step('Granica modelu z uplastycznieniem', 'x_lim = d ε_cu3 / (ε_cu3 + f_yd / E_s)',
      n(d) + ' × 0,0035 / (0,0035 + ' + n(fyd) + ' / ' + n(p.Es) + ')', limit, 'mm',
      source, 'ε_cu3 = 3,5‰; E_s [MPa]. Ograniczenia redystrybucji sprawdza się osobno.');
    if (!known(x)) {
      r.step('Dziedzina modelu zginania', '1 − 2μ ≥ 0', n(1 - 2 * mu) + ' < 0', null, '', source,
        'Pierwiastek musi być rzeczywisty.', { status: FAIL, conclusion: 'Zmień przekrój lub model zginania.' });
      return null;
    }
    if (r.check('Zgodność odkształceń', 'x_lim', '≥', 'x', limit, x, 'mm', source,
      'Można użyć modelu jednokrotnie zbrojonego w zakresie tej kontroli.') !== PASS) return null;
    const z = r.step('Ramię sił wewnętrznych', 'z = d − λ x/2', n(d) + ' − 0,8 × ' + n(x) + '/2', d - 0.4 * x,
      'mm', source, 'd i x [mm]. Blok ULS nie jest analizą naprężeń sprężystych.');
    const result = inverse ? input / (z * fyd) : input * fyd * z;
    r.step(inverse ? 'Pole z momentu' : 'Nośność przekroju przęsłowego', inverse ? 'A_s,M = |M|/(z f_yd)' : 'M_Rd = A_s f_yd z',
      inverse ? n(input) + '/(' + n(z) + ' × ' + n(fyd) + ')' : n(input) + ' × ' + n(fyd) + ' × ' + n(z),
      result, inverse ? 'mm²/m' : 'N·mm/m', source, 'Pole i moment odniesione do pasma 1 m.');
    return { x, z, result };
  }

  function layout(p, bar, req, r) {
    const existing = bar.present ? steelArea(bar) : 0;
    const s = bar.spacing, phi = bar.phi;
    const source = ec('8.2(2), 9.3.1.1(3)');
    r.step('Pole prętów podstawowych w przekroju', 'A_s,istn = (1000/s) πφ²/4',
      bar.present ? '1000/' + n(s) + ' × π × ' + n(phi) + '²/4' : '0 (pręty nieobecne)',
      existing, 'mm²/m', source, 's i φ [mm]; pole geometryczne przed sprawdzeniem zakotwienia.');
    const gap = (other, spacing) => spacing - (phi + other) / 2;
    const clearMin = other => Math.max(20, p.aggregate + 5, phi, other);
    const maxSpacing = p.peak ? Math.min(2 * p.h, 250) : Math.min(3 * p.h, 400);
    r.step('Maksymalny rozstaw prętów głównych', p.peak ? 's_lim = min(2h; 250)' : 's_lim = min(3h; 400)',
      'min(' + (p.peak ? '2' : '3') + ' × ' + n(p.h) + '; ' + (p.peak ? '250' : '400') + ')', maxSpacing, 'mm',
      source, 'h [mm]; zalecane wartości EC2, potwierdzić załącznik krajowy.');
    const delta = req === null ? null : Math.max(0, req - existing);
    if (delta !== null) r.step('Niedobór pola', 'ΔA_s = max(0; A_s,req − A_s,istn)',
      'max(0; ' + n(req) + ' − ' + n(existing) + ')', delta, 'mm²/m', 'Bilans pola', 'Pola w mm²/m.');
    const attempts = [];
    const chosen = bar.present && delta > 0 ? [...new Set(p.diameters)].sort((a, b) => a - b).filter(x => x >= phi).find(candidate => {
      const smax = 1000 * area(candidate) / delta;
      const clear = gap(candidate, s / 2);
      const opposite = bar === p.top ? p.bottom : p.top;
      const axis = barAxisMode(bar)==='manual' ? bar.axis : p.cover + candidate / 2;
      const otherAxis = barAxis(p,opposite);
      const vertical = known(axis)&&known(otherAxis) ? p.h - axis - otherAxis - (candidate + opposite.phi) / 2 : null;
      const minimumAxis = p.cover + candidate / 2;
      const minimumVertical = Math.max(20, p.aggregate + 5, candidate, opposite.phi);
      const fits = known(axis) && known(vertical) && axis >= minimumAxis && vertical >= minimumVertical;
      r.check('Otulina kandydata Ø' + candidate, 'y_dod', '≥', 'c_nom + φ_dod/2', axis, minimumAxis,
        'mm', source, 'Oś kandydata zachowuje nominalną otulinę.');
      r.check('Prześwit pionowy dla Ø' + candidate, 'a_v', '≥', 'a_min', vertical, minimumVertical,
        'mm', source, 'Prześwit względem przeciwległej warstwy jest wystarczający.');
      attempts.push({ phi: candidate, smax, clear, fits });
      r.step('Kandydat dodatkowy Ø' + candidate, 's_dod,max = 1000 πφ_dod²/(4 ΔA_s)',
        '1000 × π × ' + n(candidate) + '²/(4 × ' + n(delta) + ')', smax, 'mm',
        'Bilans pola', 'ΔA_s [mm²/m]; jeden pręt w połowie rozstawu podstawowego.');
      const spacing = r.check('Rozstaw kandydata Ø' + candidate, 's_dod,max', '≥', 's_dod', smax, s, 'mm', source, 'Kandydat zapewnia pole.');
      const clearance = r.check('Prześwit kandydata Ø' + candidate, 'a', '≥', 'a_min', clear, clearMin(candidate), 'mm', source, 'Prześwit poziomy jest wystarczający.');
      const pitch = r.check('Rozstaw wynikowy dla Ø' + candidate, 's_lim', '≥', 's/2', maxSpacing, s / 2, 'mm', source, 'Rozstaw wynikowy jest dopuszczalny.');
      return spacing === PASS && clearance === PASS && pitch === PASS && fits;
    }) : undefined;
    const bars = bar.present ? [{ ...bar, type: 'podstawowe' }] : [];
    if (chosen) bars.push({ phi: chosen, spacing: s, type: 'dodatkowe' });
    const provided = bars.reduce((sum, item) => sum + steelArea(item), 0);
    const pitch = !bar.present ? null : chosen ? s / 2 : s;
    r.step('Pole ułożone', 'A_s,prov = Σ (1000/s_i) A_φ,i',
      bars.length ? bars.map(item => '1000/' + n(item.spacing) + ' × π × ' + n(item.phi) + '²/4').join(' + ') : '0',
      provided, 'mm²/m', 'Bilans pola', 'Pole geometryczne. Udział prętów wymaga przeniesienia siły i zakotwienia.',
      { conclusion: chosen ? 'Ze względów wykonawczych pręty dodatkowe rozmieszczono w połowie rozstawu prętów podstawowych. Takie rozwiązanie zapewnia równomierny rozstaw zbrojenia i ułatwia jego montaż na budowie.' : delta === 0 ? 'Dodatkowe pręty ze względu na pole nie są potrzebne.' : 'Sprawdź inną rozkładkę lub uzupełnij dane.' });
    const checks = [r.check('Sprawdzenie pola', 'A_s,prov', '≥', 'A_s,req', provided, req, 'mm²/m', source, 'Ułożone pole spełnia lokalny warunek pola.')];
    if (pitch !== null) checks.push(
      r.check('Sprawdzenie rozstawu', 's_lim', '≥', 's_prov', maxSpacing, pitch, 'mm', source, 'Lokalny warunek rozstawu spełniony.'),
      r.check('Sprawdzenie odległości w świetle', 'a', '≥', 'a_min', gap(chosen || phi, pitch), clearMin(chosen || phi), 'mm', source, 'Prześwit w warstwie wystarczający.')
    );
    return { existing, req, delta, attempts, chosen: chosen ?? null, bars, provided, pitch, checks };
  }

  function anchorage(p, m, layer, force, r) {
    if (!known(force) || force < 0 || !layer.provided || (layer.bars.length > 1 && !p.sameStress)) {
      r.step('Rozdział siły na pręty', 'σ_sd = F/A_s,prov', '—', null, 'MPa', ec('8.4.3'),
        'Wymagana nieujemna siła rozciągająca, czynne pręty i uzasadnienie zgodności odkształceń.',
        { status: REVIEW, conclusion: 'Ustal siłę lub zgodność odkształceń w przekroju początku zakotwienia.' });
      return { bars: [], sigma: null, status: REVIEW };
    }
    const source = ec('8.4.2–8.4.4 (8.2)–(8.6), tab. 8.2');
    const singleDiameter = layer.bars.length === 1;
    let sigma = null;
    let status = REVIEW;
    if (singleDiameter) {
      const bar = layer.bars[0];
      const count = r.step(bar.type + ' Ø' + bar.phi + ' · liczba prętów na metr', 'n = 1000/s',
        '1000/' + n(bar.spacing), density(bar.spacing), 'szt./m', ec('8.4.3'),
        's — rozstaw prętów [mm]; n jest gęstością prętów w paśmie 1 m.');
      const forcePerBar = r.step(bar.type + ' Ø' + bar.phi + ' · siła w pojedynczym pręcie', 'F_1 = F/n',
        n(force) + ' / ' + n(count), force / count, 'N', ec('8.4.3'),
        'F [N/m] i n [szt./m]; wynik N/pręt.');
      const stress = r.step(bar.type + ' Ø' + bar.phi + ' · naprężenie w pojedynczym pręcie', 'σ_sd = F_1/A_φ',
        n(forcePerBar) + ' / (π × ' + n(bar.phi) + '²/4)', forcePerBar / area(bar.phi), 'MPa', ec('8.4.3'),
        'F_1 [N/pręt]; A_φ = πφ²/4 [mm²].');
      sigma = stress;
      status = r.check('Granica plastyczności', 'f_yd', '≥', 'σ_sd', m.fyd, sigma, 'MPa', ec('8.4.3'),
        'Naprężenie w pojedynczym pręcie mieści się w granicy obliczeniowej.');
    } else {
      sigma = r.step('Naprężenie wspólne w warstwie', 'σ_sd = F/A_s,prov', n(force) + '/' + n(layer.provided),
        force / layer.provided, 'MPa', ec('8.4.3'), 'F [N/m]; przy różnych średnicach wymagane uzasadnienie zgodności odkształceń.');
      status = r.check('Granica plastyczności', 'f_yd', '≥', 'σ_sd', m.fyd, sigma, 'MPa', ec('8.4.3'), 'Naprężenie mieści się w granicy obliczeniowej.');
    }
    const alpha = p.alphas.reduce((prod, a) => prod * a, 1);
    const singleCount = singleDiameter ? density(layer.bars[0].spacing) : null;
    const bars = layer.bars.map(bar => {
      const name = bar.type + ' Ø' + bar.phi;
      const eta2 = Math.min(1, (132 - bar.phi) / 100);
      const count = singleDiameter ? singleCount : r.step(name + ' · liczba prętów na metr', 'n = 1000/s', '1000/' + n(bar.spacing), density(bar.spacing), 'szt./m', ec('8.4.3'), 's — rozstaw prętów [mm]; n jest gęstością prętów w paśmie 1 m.');
      const F1 = singleDiameter ? force / singleCount : r.step(name + ' · siła w pręcie', 'F_1,i = σ_sd A_φ,i', n(sigma) + ' × π × ' + n(bar.phi) + '²/4', sigma * area(bar.phi), 'N', source, 'A_φ,i = πφ_i²/4 [mm²]; zgodność odkształceń przyjęta jawnie.');
      const fbd = r.step(name + ' · przyczepność', 'f_bd = 2,25 η₁ η₂ f_ctd',
        '2,25 × ' + n(p.eta1) + ' × ' + n(eta2) + ' × ' + n(m.fctd), 2.25 * p.eta1 * eta2 * m.fctd, 'MPa', source,
        'η₁ — warunki przyczepności; η₂ = min(1; (132 − φ)/100).');
      const basic = r.step(name + ' · długość podstawowa', 'l_b,rqd = φ σ_sd / (4 f_bd)',
        n(bar.phi) + ' × ' + n(sigma) + ' / (4 × ' + n(fbd) + ')', bar.phi * sigma / (4 * fbd), 'mm', source, 'φ [mm]; σ_sd i f_bd [MPa].');
      const min = r.step(name + ' · długość minimalna', 'l_b,min = max(0,3 l_b,rqd; 10φ; 100)',
        'max(0,3 × ' + n(basic) + '; 10 × ' + n(bar.phi) + '; 100)', Math.max(0.3 * basic, 10 * bar.phi, 100),
        'mm', source, 'Zakotwienie prętów rozciąganych; wszystkie długości w mm.');
      const multiplied = r.step(name + ' · długość ze współczynnikami', 'l_b,obl = (α₁ α₂ α₃ α₄ α₅) l_b,rqd',
        p.alphas.map(n).join(' × ') + ' × ' + n(basic), alpha * basic, 'mm', source,
        'α₁ — kształt, α₂ — otulina, α₃ — zbrojenie poprzeczne, α₄ — pręty poprzeczne spawane, α₅ — docisk. Redukcje podlegają weryfikacji detalu.');
      const governing = Math.max(min, multiplied);
      r.step(name + ' · długość wymagana', 'l_bd = max(l_b,obl; l_b,min)', 'max(' + n(multiplied) + '; ' + n(min) + ')',
        governing, 'mm', source, 'Porównanie l_b,obl ' + (multiplied >= min ? '≥' : '<') + ' l_b,min odpowiada ' +
        n(multiplied) + (multiplied >= min ? ' ≥ ' : ' < ') + n(min) + ' mm.');
      const rounded = r.step(name + ' · długość przyjęta', 'l_bd,przyj = q ⌈l_bd/q⌉',
        n(p.round) + ' × ⌈' + n(governing) + '/' + n(p.round) + '⌉', Math.ceil(governing / p.round) * p.round, 'mm',
        'Decyzja wykonawcza', 'q [mm] — krok zaokrąglenia w górę.');
      return { ...bar, count, F1, fbd, basic, min, governing, rounded };
    });
    r.check('Zachowanie siły w warstwie', 'Σ n_i F_1,i', '=', 'F', bars.reduce((sum, b) => sum + b.count * b.F1, 0), force,
      'N/m', 'Równowaga sił', 'Suma sił wszystkich rodzin prętów odpowiada sile warstwy.');
    const unified = Math.max(...bars.map(b => b.rounded));
    if (p.unify && bars.length > 1) r.step('Ujednolicenie długości w warstwie', 'l_bd,wsp = max(l_bd,i)',
      'max(' + bars.map(b => n(b.rounded)).join('; ') + ')', unified, 'mm', 'Decyzja wykonawcza',
      'Większa średnica przy takim samym naprężeniu i przyczepności zwiększa długość podstawową. Wspólna długość ułatwia montaż.');
    return { sigma, bars: bars.map(b => ({ ...b, adopted: p.unify ? unified : b.rounded })), status };
  }

  function geometry(p, detail, bar, force, r) {
    const source = ec('8.2, 8.3 (8.1), 8.4.4 i 4.4.1');
    const label = bar.type + ' Ø' + bar.phi;
    const { straight, tail, mandrel, coverRequired, coverActual, ab, envelope } = detail || {};
    const bent = detail?.shape === 'bend90';
    if (bent) {
      const start = detail.startOffset, y = detail.centerY;
      const radius = known(mandrel) && mandrel > 0 ? (mandrel + bar.phi) / 2 : null;
      const validLengths = known(straight) && straight >= 0 && known(tail) && tail >= 0;
      const lengthKnown = validLengths && known(radius);
      const trajectoryKnown = known(start) && known(y) && lengthKnown && ['up','down'].includes(detail.direction);
      const length = lengthKnown ? straight + Math.PI * radius / 2 + tail : null;
      const pathModel = trajectoryKnown ? {
        shape:'bend90', start, y, direction:detail.direction, radius, barRadius:bar.phi/2, stirrupDiameter:p.stirrupDiameter,
        l1:straight,l2:tail,mandrel,available:length,tangentX:start+straight, endX:start+straight+radius,
        endY:y+(detail.direction==='down'?1:-1)*(radius+tail),
        minX:start-bar.phi/2, maxX:start+straight+radius+bar.phi/2,
        minY:detail.direction==='down'?y-bar.phi/2:y-radius-tail-bar.phi/2,
        maxY:detail.direction==='down'?y+radius+tail+bar.phi/2:y+bar.phi/2,
        ringWidth:p.ringWidth,ringHeight:p.ringHeight,concreteMargins:null,stirrupMargins:null
      } : null;
      const failures=[];
      let needsReview=!trajectoryKnown;
      if(lengthKnown) {
        r.step(label+' · promień osi łuku','R=(D+φ)/2','('+n(mandrel)+'+'+n(bar.phi)+')/2',radius,'mm',source,'D i φ są średnicami.');
        r.step(label+' · długość osi zakotwienia','l_dost=L₁+πR/2+L₂',n(straight)+'+π×'+n(radius)+'/2+'+n(tail),length,'mm',source,'L₁,L₂,R w mm.');
        if(known(bar.adopted)) {
          if(length < bar.adopted) failures.push(FAIL);
          r.check(label+' · długość wymagana','l_dost','≥','l_bd,przyj',length,bar.adopted,'mm',source,'Długość geometryczna spełnia wymaganą długość zakotwienia.');
        } else needsReview=true;
      }
      if (pathModel) {
        const cover=known(detail.coverRequired)?Math.max(p.cover,detail.coverRequired):p.cover;
        const radiusBar=bar.phi/2;
        pathModel.concreteCover=cover;
        pathModel.stirrupClear=known(p.stirrupDiameter)?cover+p.stirrupDiameter+radiusBar:null;
        const margin=(name,value)=>{
          if(value===null){needsReview=true;return;}
          const state=value<0?FAIL:PASS;
          r.check(label+' · '+name,'m','≥','0',value,0,'mm',source,'Sprawdzenie obwiedni pręta z otuliną.');
          if(state===FAIL) failures.push(FAIL);
        };
        const innerMargin=start<=0 || pathModel.minX<cover ? null : pathModel.minX-cover;
        pathModel.concreteMargins=[innerMargin,known(p.ringWidth)?p.ringWidth-cover-pathModel.maxX:null, pathModel.minY-cover,known(p.ringHeight)?p.ringHeight-cover-pathModel.maxY:null];
        if(known(p.ringWidth)) {
          if(innerMargin===null) { needsReview=true; r.step(label+' · otulina przy styku z płytą','ciągłość monolityczna przy x=0',n(start),null,'mm',source,'Lico wewnętrzne nie jest domyślnie odsłoniętą powierzchnią wieńca; potwierdź ciągłość betonu.',{status:REVIEW,conclusion:'Wymaga potwierdzenia ciągłość monolityczna przy styku z płytą.'}); }
          else margin('otulina od wewnętrznego lica wieńca',innerMargin);
          margin('otulina od zewnętrznego lica wieńca',p.ringWidth-cover-pathModel.maxX);
          if(start>p.ringWidth) failures.push(FAIL);
        } else needsReview=true;
        margin('otulina od górnego lica',pathModel.minY-cover);
        if(known(p.ringHeight)) {
          margin('otulina od dolnego lica',p.ringHeight-cover-pathModel.maxY);
        } else needsReview=true;
        if(known(p.stirrupDiameter)) {
          // Swept path bounds already include φ/2, so only cover and full stirrup diameter remain.
          const cageClear=cover+p.stirrupDiameter;
          const margins=[
            start<=0 || pathModel.minX<cageClear?null:pathModel.minX-cageClear,
            known(p.ringWidth)?p.ringWidth-cageClear-pathModel.maxX:null,
            pathModel.minY-cageClear,
            known(p.ringHeight)?p.ringHeight-cageClear-pathModel.maxY:null
          ];
          pathModel.stirrupMargins=margins;
          for(let i=0;i<margins.length;i++) {
            const value=margins[i];
            if(value===null){needsReview=true;continue;}
            const confirmed=detail.stirrupEnvelopeConfirmed===true;
            const state=value<0?(confirmed?FAIL:REVIEW):REVIEW;
            r.step(label+' · luz strzemion '+['wewnętrzny','zewnętrzny','górny','dolny'][i],'m_strz ≥ 0',n(value),value,'mm',source,
              'Założono położenie zewnętrznej powierzchni klatki w odległości c_nom od lica. Użyto pełnej średnicy strzemienia.',
              {status:state,conclusion:value<0?(confirmed?'Potwierdzona obwiednia strzemion koliduje z prętem.':'Założona obwiednia koliduje, lecz położenie klatki nie jest potwierdzone.'):'Położenie rzeczywistej klatki strzemion wymaga potwierdzenia.'});
            if(value<0&&confirmed) failures.push(FAIL); else needsReview=true;
          }
        } else needsReview=true;
        if(detail.envelope==='fail') failures.push(FAIL);
        if(start<0 || pathModel.endX<0) needsReview=true;
      }
      const minSteel=(bar.phi<=16?4:7)*bar.phi;
      if(known(mandrel)&&mandrel>0) {
        if(mandrel<minSteel) failures.push(FAIL);
        r.check(label+' · średnica trzpienia dla stali','D','≥','D_min',mandrel,minSteel,'mm',source,'Spełniono minimalną średnicę gięcia stali.');
      } else needsReview=true;
      const fb=known(detail.forceAtBend)&&detail.forceAtBend>=0?detail.forceAtBend*1000:null;
      const fcd=Math.min(p.fck,55)*p.acc/p.gc;
      const bearing=known(ab)&&ab>0&&known(fb)?fb*(1/ab+1/(2*bar.phi))/fcd:null;
      if(known(bearing)) {
        r.step(label+' · średnica trzpienia od docisku betonu','D_c = F_bt(1/a_b+1/(2φ))/f_cd',n(fb)+'×(1/'+n(ab)+'+1/(2×'+n(bar.phi)+'))/'+n(fcd),bearing,'mm',source,'F_bt [N/pręt], a_b [mm], f_cd [MPa].');
        if(known(mandrel)&&mandrel>0) {
          if(mandrel<Math.max(minSteel,bearing)) failures.push(FAIL);
          r.check(label+' · trzpień z uwzględnieniem betonu','D','≥','max(D_min;D_c)',mandrel,Math.max(minSteel,bearing),'mm',source,'Średnica trzpienia spełnia sprawdzenia stali i betonu.');
        } else needsReview=true;
      } else {
        needsReview=true;
        r.step(label+' · siła do sprawdzenia docisku betonu','F_bt ≥ 0','brak niezależnej siły w pręcie przy łuku',null,'kN/pręt',source,
          'Nie podstawia się siły z początku zakotwienia ani umownego pełnego wykorzystania stali za siłę przy łuku.',
          {status:REVIEW,conclusion:'Podaj F_bt w miejscu zagięcia z uzasadnionego modelu.'});
      }
      if(detail.envelope==='fail') failures.push(FAIL);
      return {status:failures.length?FAIL:REVIEW,available:length,pathModel};
    }
    if (detail?.shape === 'straight') {
      const start = detail.startOffset, ringWidth = p.ringWidth, ringHeight = p.ringHeight;
      const lengthStatus = known(straight) && known(bar.adopted)
        ? r.check(label + ' · długość wymagana', 'L', '≥', 'l_bd,przyj', straight, bar.adopted, 'mm', source,
          'Długość geometryczna zapewnia wymaganą długość zakotwienia.') : REVIEW;
      const lengthFailed = lengthStatus === FAIL;
      if (![start, straight, ringWidth, ringHeight, detail.centerY].every(known) || straight < 0) {
        const radius=bar.phi/2;
        const cover=known(detail.coverRequired)?Math.max(p.cover,detail.coverRequired):p.cover;
        const concreteClear=cover+radius;
        const stirrupClear=known(p.stirrupDiameter)?cover+p.stirrupDiameter+radius:null;
        const end=known(start)&&known(straight)?start+straight:null;
        let failed=lengthFailed || detail.envelope==='fail';
        if(known(start)&&known(straight)&&known(ringWidth)&&straight>=0) {
          const margin=ringWidth-concreteClear-end;
          r.check(label+' · otulina betonu wzdłużna','b_w − c_req − φ/2 − x_pocz − L','≥','0',margin,0,'mm',source,'Pręt mieści się w betonie z wymaganą otuliną.');
          if(margin<0) failed=true;
          if(known(stirrupClear)) {
            const cageMargin=ringWidth-stirrupClear-end;
            const confirmed=detail.stirrupEnvelopeConfirmed===true;
            r.step(label+' · obwiednia założonych strzemion wzdłużna','m_x,strz ≥ 0',n(cageMargin),cageMargin,'mm',source,'Założono powierzchnię zewnętrzną klatki w odległości c_req od lica; potwierdź jej położenie.',{status:cageMargin<0&&confirmed?FAIL:REVIEW});
            if(cageMargin<0&&confirmed) failed=true;
          }
        }
        if(known(detail.centerY)&&known(ringHeight)) {
          const margin=Math.min(detail.centerY-concreteClear,ringHeight-concreteClear-detail.centerY);
          r.check(label+' · otulina betonu pionowa','min(y−c_req−φ/2; h_w−c_req−φ/2−y)','≥','0',margin,0,'mm',source,'Pręt mieści się w betonie z wymaganą otuliną.');
          if(margin<0) failed=true;
          if(known(stirrupClear)) {
            const cageMargin=Math.min(detail.centerY-stirrupClear,ringHeight-stirrupClear-detail.centerY);
            const confirmed=detail.stirrupEnvelopeConfirmed===true;
            r.step(label+' · obwiednia założonych strzemion pionowa','m_y,strz ≥ 0',n(cageMargin),cageMargin,'mm',source,'Położenie rzeczywistej klatki strzemion wymaga potwierdzenia.',{status:cageMargin<0&&confirmed?FAIL:REVIEW});
            if(cageMargin<0&&confirmed) failed=true;
          }
        }
        r.step(label + ' · automatyczne sprawdzenie prostej trasy', 'x_pocz + L ≤ b_w − c_nom − φ/2', 'brak wymaganych danych', null, 'mm', source,
          'Wymagane b_w, h_w, x_pocz względem wewnętrznego lica, y osi pręta i c_req.',
          {status: failed?FAIL:REVIEW, conclusion: 'Podaj brakujące wymiary i położenie osi zakotwienia.'});
        return { status: failed ? FAIL : REVIEW, available: straight, pathModel: known(start) && known(straight) && known(detail.centerY) ? {shape:'straight',start,end,y:detail.centerY,l1:straight,available:straight,radius,barRadius:radius,ringWidth,ringHeight,stirrupDiameter:p.stirrupDiameter,concreteCover:cover,concreteClear,stirrupClear,minX:Math.min(start,end)-radius,maxX:Math.max(start,end)+radius,minY:detail.centerY-radius,maxY:detail.centerY+radius} : null };
      }
      const radius = bar.phi / 2;
      const requiredCover = known(detail.coverRequired) ? Math.max(p.cover, detail.coverRequired) : p.cover;
      const concreteClear = requiredCover + radius;
      const stirrupClear = known(p.stirrupDiameter) ? requiredCover + p.stirrupDiameter + radius : null;
      const end = start + straight;
      const maxEnd = known(stirrupClear) ? ringWidth-stirrupClear : null;
      const y = detail.centerY;
      const concreteVerticalMargin = Math.min(y - concreteClear, ringHeight - concreteClear - y);
      const stirrupVerticalMargin = known(stirrupClear) ? Math.min(y - stirrupClear, ringHeight - stirrupClear - y) : null;
      const verticalFits = stirrupVerticalMargin === null ? null : stirrupVerticalMargin >= 0;
      const longitudinalFits = maxEnd === null ? null : end <= maxEnd;
      const pathModel = { shape: 'straight', start, end, y, l1:straight, available:straight, radius,barRadius:radius,ringWidth,ringHeight,stirrupDiameter:p.stirrupDiameter,concreteCover:requiredCover,concreteClear,stirrupClear,minX:Math.min(start,end)-radius,maxX:Math.max(start,end)+radius,minY:y-radius,maxY:y+radius,longitudinalFits,verticalFits };
      r.step(label + ' · obwiednia prostej trasy', 'm_x = b_w − c_req − φ_str − φ/2 − x_pocz − L',
        known(stirrupClear) ? n(ringWidth) + ' − ' + n(requiredCover) + ' − ' + n(p.stirrupDiameter) + ' − ' + n(radius) + ' − ' + n(start) + ' − ' + n(straight) : 'brak średnicy strzemion',
        maxEnd === null ? null : maxEnd - end, 'mm', source, 'x_pocz liczony od wewnętrznego lica; wymagane dane obwiedni klatki strzemion.');
      const concreteMarginX = ringWidth - concreteClear - start - straight;
      r.check(label + ' · otulina betonu wzdłużna', 'b_w − c_req − φ/2 − x_pocz − L', '≥', '0', concreteMarginX, 0, 'mm', source, 'Pręt mieści się w betonie z wymaganą otuliną, bez uwzględnienia strzemion.');
      const cageMarginX=maxEnd===null?null:maxEnd-end;
      const cageConfirmed=detail.stirrupEnvelopeConfirmed===true;
      const longitudinal=known(stirrupClear)?(cageMarginX<0&&cageConfirmed?FAIL:REVIEW):REVIEW;
      r.step(label+' · obwiednia założonych strzemion wzdłużna','m_x,strz ≥ 0',known(cageMarginX)?n(cageMarginX):'brak średnicy strzemion',cageMarginX,'mm',source,'Założono powierzchnię zewnętrzną klatki w odległości c_req od lica i użyto pełnej średnicy strzemienia.',{status:longitudinal,conclusion:cageMarginX!==null&&cageMarginX<0?(cageConfirmed?'Potwierdzona obwiednia strzemion koliduje z prętem.':'Założona obwiednia nie mieści się, lecz położenie klatki wymaga potwierdzenia.'):'Położenie rzeczywistej klatki wymaga potwierdzenia.'});
      const vertical = r.check(label + ' · otulina betonu pionowa', 'm_y = min(y − c_req − φ/2; h_w − c_req − φ/2 − y)', '≥', '0', concreteVerticalMargin, 0, 'mm', source, 'Pręt mieści się w betonie z wymaganą otuliną.');
      const stirrupVertical=known(stirrupVerticalMargin)?(stirrupVerticalMargin<0&&cageConfirmed?FAIL:REVIEW):REVIEW;
      r.step(label+' · obwiednia założonych strzemion pionowa','m_y,strz ≥ 0',n(stirrupVerticalMargin),stirrupVerticalMargin,'mm',source,'Założono powierzchnię zewnętrzną klatki w odległości c_req od lica i użyto pełnej średnicy strzemienia.',{status:stirrupVertical,conclusion:stirrupVerticalMargin<0?(cageConfirmed?'Potwierdzona obwiednia strzemion koliduje z prętem.':'Założona obwiednia nie mieści się, lecz położenie klatki wymaga potwierdzenia.'):'Położenie rzeczywistej klatki wymaga potwierdzenia.'});
      const concreteFails = vertical === FAIL || concreteMarginX < 0;
      const assumedFails = (longitudinal === FAIL || stirrupVertical === FAIL) && detail.stirrupEnvelopeConfirmed;
      const status = concreteFails || assumedFails || lengthFailed || detail.envelope==='fail' ? FAIL : REVIEW;
      if ((start < 0 || end <= 0 || start >= ringWidth) && status !== FAIL) r.step(label + ' · ciągłość przy początku poza wieńcem', 'x_pocz ≥ 0 albo sprawdzona ciągłość z płytą', n(start), null, 'mm', source, 'Długość poza wieńcem nie została zweryfikowana jako zakotwienie w płycie.', {status: REVIEW, conclusion:'Sprawdź zakotwienie odcinka przed licem wieńca i jego ciągłość z płytą.'});
      if (status === REVIEW) r.step(label + ' · kolizje ze strzemionami', 'odstęp od rzeczywistej klatki strzemion ≥ 0', 'brak położenia klatki i rozstawu strzemion', null, 'mm', source,
        'Znana średnica strzemion nie określa ich rzeczywistego przebiegu ani położenia. Wykazana obwiednia jest założeniem, nie potwierdza braku kolizji.',
        {status: REVIEW, conclusion: 'Potwierdź przebieg i położenie strzemion na detalu.'});
      return { status, available: straight, pathModel };
    }
    r.check(label+' · geometria trasy', 'dane wymagane', '≥', 'dane dostępne', null, null, '', source, 'Uzupełnij kształt i wymiary trasy.');
    return {status:REVIEW,available:null,pathModel:null};
  }

  const mergeStatus = list => list.includes(FAIL) ? FAIL : list.includes(REVIEW) ? REVIEW : PASS;
  function extensionConfirmationKey(input) {
    const fields = ['edges','direction','simple','partial','h','ln','leffMode','leff','bearing1','bearing2','bearing2Mode',
      'secondSupportConfirmed','ringWidth','wall','wallOffset','lGeom','round'];
    return JSON.stringify(fields.map(key => key === 'edges' ? [...(input.edges || [])].sort() : input[key] ?? null));
  }

  const CHODOR = {
    perimeter: [[1,.712],[1.5,.878],[2,.932],[2.5,.969],[3,.985],[3.5,.992],[4,.996],[4.5,.998],[5,.999],[100,1]],
    corners: [[1,1.137],[1.1,1.197],[1.2,1.266],[1.3,1.341],[1.4,1.419],[1.5,1.503],[1.6,1.587],[1.7,1.676],[1.8,1.766],[1.9,1.856],[2,1.948]]
  };
  function chodor(input) {
    if (input.plateWork === 'one-way') return { status: NA, leff: null, reason: 'Obliczenie Chodora nie dotyczy płyty jednokierunkowej.' };
    if (!known(input.lx) || !known(input.ly) || input.lx <= 0 || input.ly <= 0) return { status: REVIEW, leff: null, reason: 'Brak lx lub ly; dane Chodora wymagają uzupełnienia.' };
    const min = Math.min(input.lx,input.ly), ratio = Math.max(input.lx,input.ly)/min;
    const table = input.plateWork === 'corners' ? CHODOR.corners : CHODOR.perimeter;
    let s;
    if (input.plateWork === 'corners' && ratio > 2) s = ratio;
    else {
      const bounded = input.plateWork === 'perimeter' ? Math.min(ratio,100) : Math.min(ratio,2);
      let i = table.findIndex(([r]) => r >= bounded);
      if (i <= 0) s = table[0][1];
      else { const [r0,s0]=table[i-1],[r1,s1]=table[i]; s=s0+(s1-s0)*(bounded-r0)/(r1-r0); }
    }
    return { status: PASS, min, ratio, coefficient:s, leff:s*min, reason:'Interpolacja liniowa między wierszami tabeli Chodor; wartość informacyjna.' };
  }

  function calculate(input) {
    const raw = input;
    const errors = validation(raw);
    if (errors.length) return { errors };
    const supportOverlap = [raw.wall, raw.ringWidth, raw.wallOffset].every(known)
      ? Math.max(0, Math.min(raw.ringWidth, raw.wallOffset + raw.wall) - Math.max(0, raw.wallOffset)) : null;
    const bearing2Mode = raw.bearing2Mode ?? 'manual';
    const identityConfirmed = raw.secondSupportConfirmed === true;
    const derivedBearing2 = bearing2Mode === 'auto-overlap' && identityConfirmed && supportOverlap > 0 ? supportOverlap : null;
    const appliedBearing2 = bearing2Mode === 'auto-overlap' ? derivedBearing2 : raw.bearing2;
    const supportBearingStatus = supportOverlap === null || supportOverlap <= 0 || !known(appliedBearing2) ? (supportOverlap === 0 ? FAIL : REVIEW) :
      Math.abs(appliedBearing2 - supportOverlap) <= 1e-10 * Math.max(1, Math.abs(supportOverlap)) ? PASS : FAIL;
    const legacyOtherSupportStatus = !known(raw.otherSupport) || !known(appliedBearing2) ? NA :
      Math.abs(raw.otherSupport - appliedBearing2) <= 1e-10 * Math.max(1, Math.abs(appliedBearing2)) ? NA : REVIEW;
    const supportOverlapResult={value:supportOverlap,formula:'b_overlap = max(0; min(b_w; x_s + b_s) − max(0; x_s))',
      substitution:'max(0; min('+n(raw.ringWidth)+'; '+n(raw.wallOffset)+' + '+n(raw.wall)+') − max(0; '+n(raw.wallOffset)+')) = '+n(supportOverlap),
      status:supportOverlap===null?REVIEW:supportOverlap>0?PASS:FAIL,unit:'mm'};
    const a1Candidate=known(raw.h)&&known(raw.bearing1)?Math.min(raw.h/2,raw.bearing1/2):null;
    const a2Candidate=known(raw.h)&&known(appliedBearing2)?Math.min(raw.h/2,appliedBearing2/2):null;
    const a1={value:a1Candidate,formula:'a₁ = min(h/2; t₁/2)',
      substitution:'min('+n(raw.h)+'/2; '+n(raw.bearing1)+'/2) = '+n(a1Candidate),status:a1Candidate===null?REVIEW:PASS,unit:'mm'};
    const a2Value=supportBearingStatus===FAIL?null:a2Candidate;
    const a2={value:a2Value,formula:'a₂ = min(h/2; t₂/2)',
      substitution:supportBearingStatus===FAIL?'geometria t₂ sprzeczna; składnik nieprzyjęty':
        'min('+n(raw.h)+'/2; '+n(appliedBearing2)+'/2) = '+n(a2Value),
      status:a2Value===null?(supportBearingStatus===FAIL?FAIL:REVIEW):supportBearingStatus,unit:'mm'};
    const autoSpanCandidate = raw.edges.includes('support') && raw.simple && supportBearingStatus === PASS && known(raw.ln) && known(a1.value) && known(a2.value)
      ? raw.ln + a1.value + a2.value : null;
    // A contradictory real support geometry must not be silently used as t₂.
    const autoSpan = supportBearingStatus === FAIL ? null : autoSpanCandidate;
    const automaticSpan={value:autoSpan,formula:'l_eff,auto = l_n + a₁ + a₂',
      substitution:n(raw.ln)+' + '+n(a1.value)+' + '+n(a2.value)+' = '+n(autoSpan),
      status:autoSpan===null?(supportBearingStatus===FAIL?FAIL:REVIEW):supportBearingStatus,unit:'mm'};
    const leffMode = raw.leffMode ?? 'manual';
    const appliedSpan = leffMode === 'manual' ? raw.leff : autoSpan;
    const extensionMode = raw.extensionMode ?? (known(raw.extension) ? 'manual' : 'proposal');
    const extensionRequired = raw.edges.includes('support') && raw.partial && known(appliedSpan) ? 0.2 * appliedSpan : null;
    const extensionProposal = known(extensionRequired) ? Math.ceil(extensionRequired / raw.round) * raw.round : null;
    const expectedExtensionConfirmation = extensionConfirmationKey({ ...raw, bearing2: appliedBearing2, leffMode, leff: appliedSpan });
    const extensionConfirmed = extensionMode === 'proposal' && known(extensionProposal) && raw.extensionConfirmationFor === expectedExtensionConfirmation;
    const adoptedExtension = extensionMode === 'manual' ? raw.extension : extensionConfirmed ? extensionProposal : null;
    const axes = {};
    const withAxes = {};
    for (const [key,symbol] of [['top','g'],['bottom','d']]) {
      const source=barAxisMode(raw[key]), value=barAxis(raw,raw[key]);
      axes[key]={value,source,formula:source==='auto'?'y_'+symbol+' = c_nom + φ_'+symbol+'/2':'y_'+symbol+' = y_'+symbol+',actual',
        substitution:source==='auto'?n(raw.cover)+' + '+n(raw[key].phi)+'/2 = '+n(value):known(value)?n(value)+' (dana ręczna)':'brak podanej osi ręcznej',
        status:known(value)?PASS:REVIEW,unit:'mm'};
      withAxes[key]={...raw[key],axisMode:source,axis:value};
    }
    const barGeometry = {};
    for (const [key,symbol] of [['top','g'],['bottom','d']]) {
      const bar=withAxes[key], y=axes[key].value;
      const d=known(raw.h)&&known(y)?raw.h-y:null;
      const As=known(bar.phi)&&bar.phi>0&&known(bar.spacing)&&bar.spacing>0?steelArea(bar):null;
      barGeometry[key]={axis:axes[key],d:{value:d,formula:'d_'+symbol+' = h − y_'+symbol,
        substitution:n(raw.h)+' − '+n(y)+' = '+n(d),status:known(d)?PASS:REVIEW,unit:'mm'},
        steelArea:{value:As,formula:'A_s,'+symbol+' = πφ_'+symbol+'²/4 · 1000/s_'+symbol,
          substitution:'π × '+n(bar.phi)+'²/4 × 1000/'+n(bar.spacing)+' = '+n(As),
          status:known(As)?PASS:REVIEW,unit:'mm²/m'}};
    }
    const p = { ...raw, bearing2Mode, bearing2: appliedBearing2, leffMode, leff: appliedSpan, extensionMode,
      extension: adoptedExtension, extensionProposal, extensionRequired, extensionConfirmed, top:withAxes.top, bottom:withAxes.bottom };
    const chord = chodor(raw);
    const common = recorder();
    let spanGeometry = REVIEW;
    for(const [key,name] of [['top','górne'],['bottom','dolne']]) common.step('Oś prętów '+name,
      axes[key].formula,axes[key].substitution,axes[key].value,'mm','Geometria zbrojenia',
      axes[key].source==='auto'?'Oś automatyczna od lica najbliższej powierzchni. Ø strzemion nie jest dodawana do osi pręta.':'Oś rzeczywista podana ręcznie; zachowuje wartość niezależnie od c_nom i średnicy.',
      {status:axes[key].status,conclusion:axes[key].status===PASS?(axes[key].source==='auto'?'Oś wyznaczono automatycznie.':'Użyto rzeczywistej osi ręcznej.'):'Brak ręcznej osi; wynik zależny od niej pozostaje DO SPRAWDZENIA.'});
    for(const [key,name] of [['top','górnego'],['bottom','dolnego']]) {
      common.step('Wysokość użyteczna d '+name,barGeometry[key].d.formula,barGeometry[key].d.substitution,
        barGeometry[key].d.value,'mm','Geometria zbrojenia','Wartość wyznaczona z grubości płyty i osi pręta z kanonicznego wyniku geometrii.',{status:barGeometry[key].d.status});
      common.step('Pole stali A_s '+name,barGeometry[key].steelArea.formula,barGeometry[key].steelArea.substitution,
        barGeometry[key].steelArea.value,'mm²/m','Geometria zbrojenia','Pole prętów w paśmie 1000 mm, wyznaczone z rzeczywistych φ i s.',{status:barGeometry[key].steelArea.status});
    }
    if (known(raw.otherSupport)) common.step('Legacyjne t₂ — pole zachowane, nieużywane',
      'otherSupport ≟ t₂', n(raw.otherSupport)+' ≟ '+n(appliedBearing2), null, 'mm', 'Dane JSON v1 / kontrola spójności',
      'Wartość legacy zachowana bez przypisania do geometrii t₂. Różnica wymaga sprawdzenia źródła; pola nie są utożsamiane.', {
        status: legacyOtherSupportStatus,
        conclusion: legacyOtherSupportStatus === REVIEW ? 'Legacyjne otherSupport różni się od przyjętego t₂; zweryfikuj dane. Pole legacy nie uczestniczy w obliczeniu.' :
          'Pole legacy zachowano dla zgodności wstecznej; nie uczestniczy w obliczeniu.'
      });
    if (p.edges.includes('support') && p.simple) {
      common.step('Tożsamość drugiego oparcia dla l_eff', 't₂ = b_overlap',
        supportOverlap === null ? 'brak potwierdzonej geometrii ściany i wieńca' : n(p.bearing2) + ' = ' + n(supportOverlap),
        supportOverlap, 'mm', 'Geometria przekroju',
        't₂ oznacza rzeczywistą szerokość oparcia B w rozpatrywanym kierunku. Szerokość ściany nie zastępuje tej wartości.', {
          status: supportBearingStatus,
          conclusion: supportBearingStatus === PASS ? 't₂ jest zgodne z geometrycznym nakładaniem ściany i wieńca.' :
            supportBearingStatus === FAIL ? 't₂ nie odpowiada geometrycznemu nakładaniu; automatyczne l_eff nie zostanie użyte.' :
              'Potwierdź geometrię drugiego oparcia lub podaj niezależny, uzasadniony model.'
        });
      common.step('Rozpiętość w schemacie swobodnie podpartym', automaticSpan.formula,
        automaticSpan.substitution, automaticSpan.value, 'mm', ec('5.3.2.2, rys. 5.4'),
        'Wymaga dwóch rzeczywistych swobodnych podpór oraz jawnych szerokości t₁ i t₂. Wolna krawędź A nie jest podporą.', {status:autoSpan===null ? (supportBearingStatus === FAIL ? FAIL : REVIEW) : supportBearingStatus});
      if (p.leffMode === 'manual') {
        common.step('Ręczna rozpiętość efektywna', 'l_eff,applied = l_eff,user', n(p.leff), p.leff, 'mm', 'Dane użytkownika',
          autoSpan===null ? 'Automatyczne porównanie wymaga ln oraz dwóch rzeczywistych szerokości oparcia.' : 'Porównaj z wartością automatyczną '+n(autoSpan)+' mm.', {status:autoSpan===null?REVIEW:NA});
        if (autoSpan !== null) spanGeometry = mergeStatus([supportBearingStatus, legacyOtherSupportStatus, common.check('Porównanie ręcznej i automatycznej l_eff', 'l_eff,user', '=', 'l_eff,auto', p.leff, autoSpan, 'mm', ec('5.3.2.2'), 'Rozbieżność wskazuje różne założenia geometryczne.')]);
        else if (supportBearingStatus === FAIL) spanGeometry = FAIL;
      } else {
        spanGeometry = autoSpan === null ? (supportBearingStatus === FAIL ? FAIL : REVIEW) : mergeStatus([supportBearingStatus, legacyOtherSupportStatus]);
      }
    } else if (p.leffMode === 'auto') {
      common.step('Automatyczne l_eff nie ma zastosowania', 'l_eff wg §5.3.2.2 dla dwóch swobodnych podpór',
        p.edges.includes('support') ? 'brak potwierdzonego prostego układu dwóch podpór' : 'brak krawędzi podpartej po dwóch stronach',
        null, 'mm', ec('5.3.2.2'), 'Nie zastosowano wzoru poza właściwym przypadkiem; wybierz uzasadniony model lub jawny tryb ręczny.', {status:REVIEW});
    }
    if (known(extensionProposal) && p.edges.includes('support')) common.step('PRAWA · propozycja przyjętego zasięgu',
      'l_s,prop = q ⌈l_s,req/q⌉', n(raw.round)+' × ⌈'+n(extensionRequired)+'/'+n(raw.round)+'⌉', extensionProposal, 'mm',
      'Propozycja wykonawcza; EN 1992-1-1:2004, §9.3.1.2(2)',
      'Wartość propozycji nie jest długością rzeczywiście ułożonego pręta. Wymaga jawnego potwierdzenia albo odrębnego ręcznego wymiaru.', {
        status: extensionMode === 'manual' ? REVIEW : extensionConfirmed ? PASS : REVIEW,
        conclusion: extensionMode === 'manual' ? 'Porównaj zasięg ręczny z propozycją i dostępną geometrią.' :
          extensionConfirmed ? 'Użytkownik potwierdził przyjęcie propozycji; nie potwierdza to rzeczywistego wykonania.' : 'Potwierdź propozycję, aby użyć jej jako przyjętego wymiaru.'
      });
    const m = materials(p, common);
    const dBottom = barGeometry.bottom.d.value;
    const spanAs = barGeometry.bottom.steelArea.value;
    for (const [label, bar] of [['górne', p.top], ['dolne', p.bottom]]) {
      const key=label==='górne'?'top':'bottom', steel=barGeometry[key].steelArea;
      common.step('Zbrojenie ' + label + ' podstawowe w przęśle', steel.formula,
        steel.substitution, steel.value, 'mm²/m', 'Geometria prętów',
        'φ i s [mm]. Dane przęsła niezależne od obecności pręta przy krawędzi.');
    }
    common.step('Wysokość użyteczna przęsła · zbrojenie dolne', 'd = h − y_d',
      barGeometry.bottom.d.substitution,
      dBottom, 'mm', ec('6.1'), 'y_d — oś od dolnego lica. Przy braku osi założono pręt bezpośrednio przy otulinie.');
    const span = bending(p, m, dBottom, spanAs, false, common);
    const Mref = p.mode === 'resistance' ? (p.reference && span ? span.result : null) : p.Mspan === null ? null : p.Mspan * 1e6;
    const spanSource = p.mode === 'resistance' ? 'Jawne założenie M_ref = M_Rd; wartość odniesienia' : 'Dane M_Ed,max z modelu użytkownika';
    common.step('Moment odniesienia w przęśle', p.mode === 'resistance' ? 'M_ref = M_Rd' : 'M_ref = M_Ed,max',
      p.mode === 'resistance' ? n(Mref) : n(p.Mspan) + ' × 10⁶', Mref, 'N·mm/m', spanSource,
      'Moment dodatni rozciąga dół. M_Rd jest nośnością, a M_Ed oddziaływaniem.', { status: Mref === null ? REVIEW : NA });
    let spanCapacityStatus = p.mode === 'actions' ? REVIEW : NA;
    if (p.mode === 'actions' && p.Mspan !== null) {
      if (span) {
        spanCapacityStatus = common.check('Nośność na zginanie w przęśle', 'M_Rd', '≥', 'M_Ed,max',
          span.result, p.Mspan * 1e6, 'N·mm/m', ec('6.1'),
          'Porównano nośność obliczoną z istniejącego zbrojenia z maksymalnym momentem obliczeniowym.');
      } else {
        common.step('Nośność na zginanie w przęśle', 'M_Rd ≥ M_Ed,max', 'nieważna dziedzina lub model przekroju', null,
          'N·mm/m', ec('6.1'), 'Wartość M_Rd nie może być przyjęta, gdy model przekroju nie spełnia warunków odkształceń lub dziedziny.',
          {status:FAIL, conclusion:'Nie można wykazać nośności przęsła; popraw dane lub przekrój.'});
        spanCapacityStatus = FAIL;
      }
    } else if (p.mode === 'resistance' && span === null) {
      common.step('Poprawność modelu nośności przęsła', 'M_Rd z ważnego modelu przekroju', 'nieważna dziedzina lub model przekroju', null,
        'N·mm/m', ec('3.1.7, 6.1'), 'W trybie opartym na M_Rd nie można użyć nieważnego modelu stali rozciąganej ani naprężeń przekroju.',
        {status:FAIL, conclusion:'Model nośności przęsła jest nieważny; nie używaj M_Rd jako wartości odniesienia.'});
      spanCapacityStatus = FAIL;
    }
    const edges = p.edges.map(id => {
      const free = id === 'free';
      const edgeChecks = recorder();
      const drawings = recorder();
      if (!free) {
        if ([p.wall, p.ringWidth, p.wallOffset].every(known)) {
          const overlap = Math.max(0, Math.min(p.ringWidth, p.wallOffset + p.wall) - Math.max(0, p.wallOffset));
          edgeChecks.step('Geometryczne oparcie wieńca na ścianie', 'b_overlap > 0', n(overlap) + ' > 0', overlap, 'mm',
            'Geometria przekroju', 'Dodatnie nakładanie ściany i wieńca istnieje; nośność oparcia wymaga osobnego sprawdzenia.',
            {status: overlap > 0 ? PASS : FAIL, conclusion: overlap > 0 ? 'Nakładanie geometryczne istnieje; nośność oparcia wymaga osobnego sprawdzenia.' : 'Brak geometrycznego nakładania ściany i wieńca.'});
          if (overlap > 0) edgeChecks.step('Szerokość geometrycznego nakładania', 'b_overlap = max(0; min(b_w; x_s+t_s) − max(0; x_s))',
            'max(0; min(' + n(p.ringWidth) + '; ' + n(p.wallOffset) + '+' + n(p.wall) + ') − max(0; ' + n(p.wallOffset) + '))', overlap, 'mm',
            'Geometria przekroju', 'x_s jest podpisanym położeniem ściany względem lica wieńca. To pole sprawdza samo nakładanie geometryczne.');
        } else edgeChecks.step('Geometryczne oparcie wieńca na ścianie', 'b_overlap > 0', 'brak szerokości ściany, wieńca lub przesunięcia', null, 'mm',
          'Geometria przekroju', 'Wymagane niezależne szerokości i podpisane przesunięcie.', {status: REVIEW, conclusion:'Uzupełnij geometrię, nośność oparcia nadal wymaga osobnego sprawdzenia.'});
      }
      const layers = ['top', 'bottom'].map(key => {
        const top = key === 'top';
        const r = recorder();
        const bar = p[key];
        let req = null;
        let force = null;
        let moment = null;
        let min = null;
        let inverse = null;
        const extra = [];
        if (free) {
          if (p.freeModel) {
            req = r.step('Pole wymagane według interpretacji Chodor', 'A_s,req = k_A A_s,d,prz,prov',
              n(p.kA) + ' × ' + n(spanAs), p.kA * spanAs, 'mm²/m', 'Chodor, rys. 5 — interpretacja warunkowa',
              'k_A — założona część przyjętego zbrojenia dolnego przęsła. Zapis źródłowy jest niejednoznaczny.');
          }
          const given = top ? p.FfreeTop : p.FfreeBottom;
          if (given !== null || req !== null) force = r.step('Siła przy początku zakotwienia', given !== null ? 'F = 1000 F_Ed' : 'F_ref = A_s,req f_yd',
            given !== null ? n(given) + ' × 1000' : n(req) + ' × ' + n(m.fyd),
            given !== null ? given * 1000 : req * m.fyd, 'N/m', given !== null ? 'Dane użytkownika' : 'Model warunkowy Chodor',
            given !== null ? 'F_Ed [kN/m] w przekroju początku zakotwienia.' : 'Siła umowna, bez modelu statycznego.');
        } else if (top) {
          const actual = p.Msupport === null ? null : Math.max(0, -p.Msupport * 1e6);
          const partial = p.partial && Mref !== null ? r.step('Nieuwzględnione częściowe zamocowanie', 'M_g,ref = k_M M_ref',
            n(p.kM) + ' × ' + n(Mref), p.kM * Mref, 'N·mm/m', ec('9.3.1.2(2)'),
            'k_M = 0,25 lub dla dopuszczonej podpory skrajnej 0,15; współczynnik momentu.') : null;
          if ((!p.partial || partial !== null) && (actual !== null || partial !== null)) {
            moment = r.step('Miary momentu dla zbrojenia górnego', 'M_g = max(M_g,Ed; M_g,ref)',
              'max(' + [actual, partial].filter(known).map(n).join('; ') + ')', Math.max(actual ?? 0, partial ?? 0),
              'N·mm/m', ec('6.1 i 9.3.1.2(2)'), 'M_g,Ed = max(0; −M_Ed,podp); dodatni moment wymaga osobnego sprawdzenia dołu. Brakująca składowa nie uczestniczy w maksimum.');
            const d = p.dTop ?? barGeometry[bar===p.top?'top':'bottom'].d.value;
            inverse = bending(p, m, d, moment, true, r);
            if (moment > 0) {
              const dMin = p.dMin ?? d;
              min = r.step('Minimalne pole głównego zbrojenia rozciąganego', 'A_s,min = max(0,26 f_ctm/f_yk; 0,0013) b_t d',
                'max(0,26 × ' + n(p.fctm) + '/' + n(p.fyk) + '; 0,0013) × ' + n(p.b) + ' × ' + n(dMin),
                Math.max(0.26 * p.fctm / p.fyk, 0.0013) * p.b * dMin, 'mm²/m', ec('9.2.1.1(1), 9.3.1.1(1)'),
                'b_t i d [mm]; d przyjęte do kontroli minimum.');
            }
            if (inverse) req = r.step('Wymagane pole górne', 'A_s,req = max(A_s,M; A_s,min)',
              'max(' + n(inverse.result) + '; ' + n(min ?? 0) + ')', Math.max(inverse.result, min ?? 0),
              'mm²/m', ec('6.1, 9.2.1.1'), 'Minimum w tym modelu dotyczy głównego zbrojenia rozciąganego.');
            else extra.push(FAIL);
          }
          const z = p.zTop ?? (p.useBlockZ ? inverse?.z : null);
          if (p.FsupportTop !== null || (known(moment) && (moment === 0 || known(z)))) {
            force = r.step(p.FsupportTop !== null ? 'Całkowita siła górna przy początku zakotwienia' : 'Siła górna przy początku zakotwienia', p.FsupportTop !== null ? 'F_sd = F_Ed,całk' : 'F = M_g/z',
              p.FsupportTop !== null ? n(p.FsupportTop) + ' × 1000' : moment === 0 ? '0 (jawny moment zerowy)' : n(moment) + '/' + n(z),
              p.FsupportTop !== null ? p.FsupportTop * 1000 : moment === 0 ? 0 : moment / z, 'N/m', p.FsupportTop !== null ? 'Dane użytkownika / model statyczny' : ec('6.1, 8.4.3'),
              p.FsupportTop !== null ? 'F_Ed,całk [kN/m] obejmuje wynikową siłę rozciągającą w górnych prętach na początku zakotwienia ze wszystkich oddziaływań.' :
                'z [mm] z modelu użytkownika lub jawnego przybliżenia blokiem ULS. Zweryfikuj inne oddziaływania w przekroju początku zakotwienia.');
          }
          if (p.partial) {
            const extension = p.leff === null ? null : r.step('Wymagany zasięg w przęśle', 'l_wym = 0,2 l_eff',
              '0,2 × ' + n(p.leff), 0.2 * p.leff, 'mm', ec('9.3.1.2(2)'),
              'Przyjęto l_eff sąsiedniego przęsła; odmierz od lica podpory do końca przedłużenia. Sprawdź epurę i obrywanie osobno.');
            extra.push(r.check('Kontrola zasięgu', 'l_wprow', '≥', 'l_wym', p.extension, extension, 'mm', ec('9.3.1.2(2)'), 'Zasięg spełnia przyjęty warunek długości.'));
          }
        } else {
          const proxyAllowed = spanCapacityStatus !== FAIL &&
            !(p.mode === 'actions' && p.Mspan !== null && spanCapacityStatus !== PASS);
          const base = p.spanArea ?? (p.spanAreaProxy && proxyAllowed ? spanAs : null);
          if (p.simple && base !== null) req = r.step('Pole dolne doprowadzone do podpory', 'A_s,req = 0,5 A_s,req,prz',
            '0,5 × ' + n(base), 0.5 * base, 'mm²/m', ec('9.3.1.2(1)'),
            p.spanArea === null ? 'Przyjęto A_s,prov zamiast A_s,req przy założeniu wystarczającej nośności przęsła.' :
              'A_s,req,prz — wymagane pole przęsłowe w modelu użytkownika.');
          let V = p.V === null ? null : p.V * 1000;
          if (V === null && p.simple && p.udl && Mref !== null && p.leff !== null &&
              (p.leffMode === 'manual' ? spanGeometry !== FAIL : spanGeometry === PASS)) V = r.step('Siła tnąca odniesienia', 'V_ref = 4 M_ref/l_eff',
            '4 × ' + n(Mref) + '/' + n(p.leff), 4 * Mref / p.leff, 'N/m', 'Statyka przyjętego schematu',
            'Jedno przęsło swobodnie podparte, obciążenie równomierne. V_ref jest wartością warunkową.');
          if (p.Msupport > 0) {
            moment = p.Msupport * 1e6;
            inverse = bending(p, m, dBottom, moment, true, r);
            if (inverse) {
              min = Math.max(0.26 * p.fctm / p.fyk, 0.0013) * p.b * dBottom;
              r.step('Minimalne pole dolnego zbrojenia na dodatni moment', 'A_s,min = max(0,26 f_ctm/f_yk; 0,0013) b_t d',
                'max(0,26 × ' + n(p.fctm) + '/' + n(p.fyk) + '; 0,0013) × ' + n(p.b) + ' × ' + n(dBottom),
                min, 'mm²/m', ec('9.2.1.1(1), 9.3.1.1(1)'), 'Dodatni moment rozciąga dół.');
              const values = [req, inverse.result, min].filter(known);
              req = r.step('Wymagane pole dolne', 'A_s,req = max(A_s,doprow; A_s,M; A_s,min)',
                'max(' + values.map(n).join('; ') + ')', Math.max(...values), 'mm²/m', ec('6.1 i 9.3.1.2(1)'),
                'Uwzględnij nośność dodatniego momentu i znane wymaganie doprowadzenia.');
            } else extra.push(FAIL);
            if (p.FsupportBottom === null) extra.push(REVIEW);
          }
          const shift = p.shift ?? (p.noShearSteel ? dBottom : null);
          const z = p.zBottom;
          if (p.FsupportBottom !== null) {
            force = r.step('Całkowita siła dolna przy początku zakotwienia', 'F_sd = F_Ed,całk',
              n(p.FsupportBottom) + ' × 1000', p.FsupportBottom * 1000, 'N/m', 'Dane użytkownika / model statyczny',
              'F_Ed,całk [kN/m] obejmuje wynikową siłę rozciągającą w dolnych prętach na początku zakotwienia, ze wszystkich oddziaływań. Nie jest sumą składników bez modelu przekroju.');
          } else if (p.Msupport !== null && p.Msupport > 0) {
            r.step('Całkowita siła dolna przy początku zakotwienia', 'F_sd = F_Ed,całk', 'brak całkowitej siły dla dodatniego M_Ed,podp', null,
              'N/m', ec('6.1, 8.4.3'), 'Przy dodatnim momencie dołem występuje rozciąganie zginające. Sam składnik |V|a_l/z + N_Ed go nie obejmuje.',
              {status:REVIEW, conclusion:'Podaj F_Ed,całk z uzasadnionego modelu dla początku zakotwienia; nie wyznaczono l_bd na podstawie samego ścinania.'});
          } else if (p.Msupport === null) {
            r.step('Całkowita siła dolna przy początku zakotwienia', 'F_sd = F_Ed,całk', 'brak momentu i całkowitej siły', null,
              'N/m', ec('6.1, 8.4.3'), 'Bez M_Ed,podp nie można wykluczyć dodatniego momentu rozciągającego dół.',
              {status:REVIEW, conclusion:'Podaj moment na podporze i pełny model siły w dolnej stali; nie wyznaczono l_bd.'});
          } else if (V !== null && p.N !== null && (V === 0 || (shift !== null && z !== null))) {
            force = r.step('Siła dolna przy początku zakotwienia', 'F_sd = |V| a_l/z + N_Ed',
              (V === 0 ? '0' : '|' + n(V) + '| × ' + n(shift) + '/' + n(z)) + ' + (' + n(1000 * p.N) + ')',
              (V === 0 ? 0 : Math.abs(V) * shift / z) + p.N * 1000, 'N/m', ec('9.2.1.4(2) (9.3), 9.2.1.3, 9.3.1.1(4)'),
              'N_Ed dodatnie przy rozciąganiu. a_l = d tylko przy zastosowaniu reguły bez zbrojenia na ścinanie. Ujemny wynik wymaga innego modelu.');
          }
        }
        const layoutResult = layout(p, bar, req, r);
        if (!free && !top && force === null && p.Msupport !== null && p.Msupport <= 0 && p.fullSteel && layoutResult.provided > 0) {
          force = r.step('Pełne wykorzystanie stali do obliczenia zakotwienia', 'F_ref = A_s,prov f_yd',
            n(layoutResult.provided) + ' × ' + n(m.fyd), layoutResult.provided * m.fyd, 'N/m', 'Jawne założenie wykonawcze',
            'Brak kompletnego modelu V i N. Założenie nie sprawdza ścinania ani nośności w przekroju.');
        }
        const anchor = anchorage(p, m, layoutResult, force, r);
        const detail = layoutResult.bars.map(layoutBar => {
          const item = anchor.bars.find(candidate => candidate.type === layoutBar.type && candidate.phi === layoutBar.phi);
          const geometryBar = item || { ...layoutBar, adopted: null };
          const family = layoutBar.type === 'podstawowe' ? 'basic' : 'added';
          const path = p.geometry?.[id]?.[key]?.[family];
          return { ...layoutBar, ...(item || {}), adopted: item?.adopted ?? null, path,
            ...geometry(p, path, geometryBar, item?.F1, drawings) };
        });
        const status = mergeStatus([...extra, ...(spanCapacityStatus === FAIL ? [FAIL] : p.mode === 'actions' ? [spanCapacityStatus] : []), ...layoutResult.checks, anchor.status, ...detail.map(item => item.status),
          ...(free || p.partial || p.udl || p.fullSteel || p.spanAreaProxy || p.mode === 'resistance' || !p.annex.trim() ||
            p.T !== 0 || p.alphas.some(a => a < 1) ? [REVIEW] : [])]);
        return { key, ...layoutResult, force, moment, min, inverse, anchor, detail, status, entries: r.entries };
      });
      const text = free ? 'Sprawdź zbrojenie podłużne i poprzeczne krawędzi, minima oraz lokalne skręcanie.' :
        'Sprawdź epurę momentów, przekroje początku zakotwienia, obrywanie prętów i wpływ pozostałych sił.';
      edgeChecks.step('Zakres oceny węzła', 'T_Ed = wartość z modelu', n(p.T), p.T, 'kN·m/m',
        free ? ec('9.3.1.4') : ec('9.3.1.2, 6.3'), text,
        { status: REVIEW, conclusion: text + ' Raport obejmuje lokalne kontrole, a nie pełny projekt konstrukcji.' });
      return { id, layers, geometry: drawings.entries, checks: edgeChecks.entries, status: mergeStatus([REVIEW, ...(!free && p.simple ? [spanGeometry] : []), ...edgeChecks.entries.map(item => item.status).filter(Boolean), ...layers.map(layer => layer.status)]) };
    });
    const chodorLog = common.step('Chodor · rozpiętość równoważna informacyjna', 'l_eff,Ch = s · l_min',
      chord.status === PASS ? n(chord.coefficient)+' × '+n(chord.min) : chord.reason, chord.leff, 'mm', 'Chodor-Projekt, tab. 1–2',
      chord.reason+' l_eff,Ch nie wpływa na EC2, M/V/F, zbrojenie, zakotwienie, l_s ani h.', {status:chord.status});
    const freeBase=known(p.freeLd)?0.2*p.freeLd:null;
    const freeAdopted=[freeBase,p.freeExtension].filter(known).reduce((max,value)=>Math.max(max,value),null);
    const freeEdgeExtension={
      base:{value:freeBase,formula:'l_s,free,base = 0,2 l_d',
        substitution:freeBase===null?'brak podanego l_d':'0,2 × '+n(p.freeLd)+' = '+n(freeBase),
        status:REVIEW,unit:'mm'},
      adopted:{value:freeAdopted,formula:'l_s,free,przyj = max(0,2 l_d; korekta)',
        substitution:'max('+n(freeBase)+'; '+n(p.freeExtension)+') = '+n(freeAdopted),
        status:REVIEW,unit:'mm'}
    };
    if(p.edges.includes('free')) {
      common.step('Swobodna krawędź · jawne założenie detalu dla l_s', 'l_s,free,base = 0,2 l_d',
        freeBase===null?'brak podanego l_d':'0,2 × '+n(p.freeLd), freeBase, 'mm', 'Założenie detalu; brak wymogu EC2 0,2 l_d dla wolnej krawędzi',
        'Wartość 0,2 l_d jest wyłącznie jawnym założeniem detalowania. Nie stanowi wymagania ani kontroli EC2.', {status:REVIEW,
          conclusion:freeBase===null?'Podaj l_d przyjęte do założenia lub zdefiniuj korektę; nie powstaje status SPEŁNIA.':'Założenie jest jawne i wymaga niezależnej weryfikacji.'});
      if(p.freeExtension!==null&&p.freeExtension!==undefined) common.step('Swobodna krawędź · korekta przyjętego zasięgu', 'l_s,free,przyj = max(0,2 l_d; korekta)',
        'max('+n(freeBase)+'; '+n(p.freeExtension)+')',freeAdopted,'mm','Założenie użytkownika',
        'Korekta jest propozycją detalu; wynik pozostaje DO SPRAWDZENIA i nie jest kontrolą normową.',{status:REVIEW});
    }
    const freeGeometryStatus = p.edges.includes('free') && freeAdopted !== null ? common.check('Geometria jawnego założenia l_s,free','l_s,free','≤','l_geom',freeAdopted,p.lGeom,'mm',
      'Geometria węzła','Sprawdza tylko, czy przyjęty zasięg mieści się między licem lewego wieńca i licem prawego muru; nie ustanawia wymogu normowego.') : NA;
    const supportExtensionProposalGeometryStatus = p.edges.includes('support') && extensionMode === 'proposal' && known(extensionProposal)
      ? common.check('Geometria propozycji zasięgu PRAWA','l_s,prop','≤','l_geom',extensionProposal,p.lGeom,'mm',
        'Geometria węzła','Oddzielna kontrola, czy propozycja mieści się w dostępnej odległości l_geom.') : NA;
    const supportExtensionGeometryStatus = p.edges.includes('support') && p.extension !== null ? common.check('Geometria przyjętego zasięgu PRAWA','l_s,przyj','≤','l_geom',p.extension,p.lGeom,'mm',
      'Geometria węzła','Sprawdza możliwość zmieszczenia zasięgu w podanej odległości do drugiego lica; wymagane minimum EC2 jest sprawdzane oddzielnie.') : NA;
    const finalEdges = edges.map(edge => ({ ...edge, status: mergeStatus([edge.status,
      ...(edge.id === 'free' ? [freeGeometryStatus] : []),
      ...(edge.id === 'support' ? [supportExtensionProposalGeometryStatus, supportExtensionGeometryStatus] : [])
    ]) }));
    const status = mergeStatus([spanCapacityStatus, ...finalEdges.map(edge => edge.status)]);
    return { input: p, materials: m, common: common.entries, axes, barGeometry, supportGeometry:{overlap:supportOverlapResult,a1,a2,automaticSpan}, freeEdgeExtension,
      span, spanAs, dBottom, Mref, spanCapacityStatus, spanGeometry, autoSpan, supportOverlap, derivedBearing2, supportBearingStatus, legacyOtherSupportStatus,
      supportExtension: { required: extensionRequired, proposal: extensionProposal, adopted: adoptedExtension, mode: extensionMode, confirmed: extensionConfirmed,
        available: p.lGeom, proposalGeometryStatus: supportExtensionProposalGeometryStatus, adoptedGeometryStatus: supportExtensionGeometryStatus },
      edges: finalEdges, chodor: chord, status };
  }

  const SGUSources = {
    combination: 'EN 1990:2002+A1:2005, §6.5.3, (6.16b)',
    creep: 'EN 1992-1-1:2004, §7.4.3, (7.20)',
    deflection: 'EN 1992-1-1:2004, §7.4.1, (7.16)–(7.18)',
    chod: 'Chodor, Płyty żelbetowe, §1.3, wzory (2)–(5), tab. 1–2'
  };
  const SGU_EXCEED = 'PRZEKRACZA LIMIT';
  const SGUEcmByFck = new Map([[12,27000],[16,29000],[20,30000],[25,31000],[30,33000],[35,34000],[40,35000],[45,36000],[50,37000],[55,38000],[60,39000],[70,41000],[80,42000],[90,44000]]);
  const sguEcmFromClass = fck => SGUEcmByFck.get(fck) ?? null;

  function calculateSgu(shared, data = {}) {
    const errors = [];
    const positiveOrNull = (v, label, allowZero = false) => {
      if (v === null || v === undefined || v === '') return null;
      if (!known(v) || (allowZero ? v < 0 : v <= 0)) { errors.push(label + (allowZero ? ' musi być nieujemne.' : ' musi być dodatnie.')); return null; }
      return v;
    };
    const h = positiveOrNull(shared.h, 'h');
    const b = 1000;
    let length = null, lengthSource = '', spanSubstitution = 'brak danych', chordResult = null;
    if (shared.plateWork === 'one-way') {
      length = positiveOrNull(shared.leff, 'l_eff');
      lengthSource = (shared.leffMode === 'manual' ? 'Ręczne l_eff — dane użytkownika; sprawdzić rzeczywiste podpory wg ' : 'l_eff wg ') +
        'EN 1992-1-1:2004, §5.3.2.2; kierunek ' + (shared.direction || 'brak danych');
      spanSubstitution = shared.leffMode === 'manual' ? 'ręczne l_eff' :
        [shared.ln,known(h)?Math.min(h/2,shared.bearing1/2):null,known(h)?Math.min(h/2,shared.bearing2/2):null].map(v=>known(v)?v:'brak danych').join(' + ');
    } else if (['perimeter','corners'].includes(shared.plateWork)) {
      chordResult = chodor(shared);
      length = chordResult.status === PASS ? chordResult.leff : null;
      lengthSource = SGUSources.chod + ' (szacunek globalny)';
      spanSubstitution = chordResult.status === PASS ? 's='+chordResult.coefficient+'; l_min='+chordResult.min+' mm' : 'brak wymiarów planu';
    } else lengthSource = 'Schemat podparcia poza zakresem';

    const gk = positiveOrNull(data.gk, 'g_k', true);
    const gsw = positiveOrNull(data.gsw, 'Dodatkowy ciężar własny', true);
    const phi = positiveOrNull(data.phi, 'φ(t,t₀)', true);
    let ecm = positiveOrNull(data.ecm ?? sguEcmFromClass(shared.fck), 'E_cm');
    const fct = positiveOrNull(data.fctEff, 'f_ct,eff');
    if (known(data.ecm) && !String(data.ecmReason || '').trim()) { errors.push('Korekta E_cm wymaga uzasadnienia.'); ecm = null; }
    let pqp = null, loadFormula = 'p_qp — brak danych', loadSubstitution='brak danych', loadReview = false;
    if (data.loadMode === 'direct') {
      pqp = positiveOrNull(data.pqp, 'p_qp', true);
      loadFormula = 'p_qp = ' + (pqp === null ? 'brak danych' : pqp + ' kN/m²');
      loadSubstitution=pqp===null?'brak danych':String(pqp);
      loadReview = pqp === null;
    } else if (data.loadMode === 'combination') {
      const doubleCountedSelfWeight = gk !== null && data.gkIncludesSelfWeight === true && gsw !== null;
      if (doubleCountedSelfWeight) { errors.push('Ciężar własny wpisano jako uwzględniony w g_k oraz dodatkowo — ryzyko podwójnego uwzględnienia.'); loadReview = true; }
      if (gk !== null && data.gkIncludesSelfWeight === false && gsw === null) loadReview = true;
      if (!doubleCountedSelfWeight && gk !== null && typeof data.gkIncludesSelfWeight === 'boolean' &&
          !(data.gkIncludesSelfWeight === false && gsw === null)) {
        const actions = Array.isArray(data.actions) ? data.actions : [];
        let variable = 0;
        for (const [i, rawAction] of actions.entries()) {
          const action = rawAction && typeof rawAction === 'object' ? rawAction : {};
          const q = positiveOrNull(action.qk, 'q_k,' + (i + 1), true);
          const psi = positiveOrNull(action.psi2, 'ψ₂,' + (i + 1), true);
          if (psi !== null && psi > 1) { errors.push('ψ₂,' + (i + 1) + ' nie może przekraczać 1.'); loadReview = true; }
          if (q === null || psi === null) loadReview = true;
          else variable += q * psi;
        }
        if (actions.length === 0) loadReview = true;
        if (!loadReview) {
          pqp = gk + (data.gkIncludesSelfWeight ? 0 : gsw) + variable;
          if (!known(pqp)) { errors.push('Kombinacja quasi-stała przekracza zakres liczbowy.'); pqp = null; loadReview = true; }
          else {
            loadFormula = 'p_qp = g_k' + (data.gkIncludesSelfWeight ? '' : ' + g_sw') + ' + Σ(ψ₂,i q_k,i) = ' + pqp + ' kN/m²';
            loadSubstitution=[gk,...(data.gkIncludesSelfWeight?[]:[gsw]),...actions.map(action=>String(action.psi2)+' × '+String(action.qk))].join(' + ');
          }
        }
      } else loadReview = true;
    } else loadReview = true;
    let q = pqp === null ? null : pqp * b / 1000;
    if (q !== null && !known(q)) { errors.push('Obciążenie liniowe q przekracza zakres liczbowy.'); q = null; }
    let ig = h === null ? null : b * h ** 3 / 12;
    if (ig !== null && !known(ig)) { errors.push('I_g przekracza zakres liczbowy.'); ig = null; }
    let eeff = ecm !== null && phi !== null ? ecm / (1 + phi) : null;
    if (eeff !== null && (!known(eeff) || eeff <= 0)) { errors.push('E_c,eff musi być dodatnie i mieścić się w zakresie liczbowym.'); eeff = null; }
    let w = q !== null && length !== null && eeff !== null && ig !== null
      ? 5 * q * length ** 4 / (384 * eeff * ig) : null;
    if (w !== null && !known(w)) { errors.push('Ugięcie w_I przekracza zakres liczbowy.'); w = null; }
    const planDimensionsKnown=known(shared.lx)&&shared.lx>0&&known(shared.ly)&&shared.ly>0;
    const proposedLimitLength = shared.plateWork === 'perimeter' ? (planDimensionsKnown?Math.min(shared.lx, shared.ly):null) :
      shared.plateWork === 'corners' ? (planDimensionsKnown?Math.max(shared.lx, shared.ly):null) : length;
    const limitOverrideSupplied = data.limitLength !== null && data.limitLength !== undefined && data.limitLength !== '';
    const parsedLimit = positiveOrNull(data.limitLength, 'L_lim');
    const manualLimitValid = limitOverrideSupplied && known(parsedLimit) && Boolean(String(data.limitReason || '').trim());
    if (limitOverrideSupplied && known(parsedLimit) && !String(data.limitReason || '').trim()) errors.push('Korekta L_lim wymaga uzasadnienia.');
    const limitLength = limitOverrideSupplied ? (manualLimitValid ? parsedLimit : null) : proposedLimitLength;
    const limitConfirmed = shared.plateWork === 'one-way' && !limitOverrideSupplied && known(length) ||
      (!limitOverrideSupplied && data.limitConfirmed === true) || manualLimitValid;
    const w250 = known(limitLength) && limitLength > 0 ? limitLength / 250 : null;
    let utilization = w !== null && w250 !== null && w250 > 0 ? w / w250 : null;
    if (utilization !== null && !known(utilization)) { errors.push('Wykorzystanie limitu przekracza zakres liczbowy.'); utilization = null; }
    let oneWayMoment = shared.plateWork === 'one-way' && q !== null && length !== null ? q * length ** 2 / 8 : null;
    if (oneWayMoment !== null && !known(oneWayMoment)) { errors.push('Moment pasa przekracza zakres liczbowy.'); oneWayMoment = null; }
    let wI = h !== null ? b * h ** 2 / 6 : null;
    if (wI !== null && !known(wI)) { errors.push('W_I przekracza zakres liczbowy.'); wI = null; }
    let mcr = fct !== null && wI !== null ? fct * wI : null;
    if (mcr !== null && !known(mcr)) { errors.push('M_cr przekracza zakres liczbowy.'); mcr = null; }
    const crackCheck = oneWayMoment !== null && mcr !== null ? (oneWayMoment <= mcr ? 'PASMO NIEZARYSOWANE W MODELU BELKOWYM' : 'ZARYSOWANIE W MODELU BELKOWYM') : REVIEW;
    const status = w !== null && w250 !== null && w > w250 ? SGU_EXCEED : REVIEW;
    const valid = errors.length === 0;
    return {
      errors, valid, status, scope: shared.plateWork === 'one-way' ? 'Wstępny model pasa jednokierunkowego' :
        ['perimeter','corners'].includes(shared.plateWork) ? 'Wstępny model globalny z długością równoważną Chodora' : NA,
      length, lengthSource, pqp, loadFormula, loadReview, q, b, h, ig, ecm, phi, eeff, w,
      limitLength, limitConfirmed, w250, utilization, difference: w !== null && w250 !== null ? w250 - w : null,
      oneWayMoment, wI, mcr, crackCheck, stageB: REVIEW,
      operations: [
        {title:'Kombinacja quasi-stała obciążenia', formula:data.loadMode==='direct'?'p_qp = wartość wpisana bezpośrednio':'p_qp = g_k + Σ(ψ₂,i q_k,i)', substitution:loadSubstitution, value:pqp, unit:'kN/m²', source:SGUSources.combination, symbols:'g_k — oddziaływanie stałe; q_k,i — zmienne oddziaływanie charakterystyczne; ψ₂,i — współczynnik quasi-stały podany przez użytkownika.', status:loadReview ? REVIEW : null},
        {title:'Długość modelowa ugięcia', formula:'L_eq = l_eff,EC2 (jednokierunkowa) lub s·l_min (Chodor)', substitution:spanSubstitution, value:length, unit:'mm', source:lengthSource, symbols:'l_eff,EC2 — rozpiętość w kierunku pracy; s — współczynnik tabelaryczny Chodora; l_min — krótszy wymiar rzutu. L_eq jest wyłącznie wejściem modelu SGU.', status:REVIEW},
        {title:'Moduł sprężystości betonu', formula:'E_cm = wartość z EN 1992-1-1:2004, tab. 3.1', substitution:(known(data.ecm) ? 'ręczna korekta '+data.ecm+' MPa; uzasadnienie: '+(data.ecmReason||'brak') : 'klasa '+(shared.concrete||'brak danych')+'; f_ck='+(shared.fck??'brak danych')+' MPa; tablica: '+(ecm??'brak danych')+' MPa'), value:ecm, unit:'MPa', source:'EN 1992-1-1:2004, §3.1.3, tab. 3.1', symbols:'E_cm — średni sieczny moduł betonu; korekta użytkownika wymaga uzasadnienia.', status:ecm===null?REVIEW:null},
        {title:'Obciążenie liniowe pasa szerokości 1 m', formula:'q = p_qp · b / 1000', substitution:(pqp??'brak danych')+' × '+b+' / 1000', value:q, unit:'N/mm', source:SGUSources.combination+'; b = 1000 mm', symbols:'p_qp w kN/m²; b w mm; q w N/mm dla przyjętego pasa 1 m.', status:q===null?REVIEW:null},
        {title:'Moment bezwładności przekroju brutto', formula:'I_g = b h³ / 12', substitution:b+' × '+(h??'brak danych')+'³ / 12', value:ig, unit:'mm⁴', source:'Przekrój prostokątny brutto; założenie modelu wstępnego', symbols:'b=1000 mm; h — wspólna ręcznie zadana grubość płyty.', status:ig===null?REVIEW:null},
        {title:'Efektywny moduł sprężystości', formula:'E_c,eff = E_cm / (1 + φ(t,t₀))', substitution:(ecm??'brak danych')+' / (1 + '+(phi??'brak danych')+')', value:eeff, unit:'MPa', source:SGUSources.creep, symbols:'φ(t,t₀) — jawnie podany współczynnik pełzania; brak danych nie jest zerem.', status:eeff===null?REVIEW:null},
        {title:'Ugięcie sprężyste bez zarysowania', formula:'w_I = 5qL_eq⁴/(384 E_c,eff I_g)', substitution:'5 × '+(q??'brak danych')+' × '+(length??'brak danych')+'⁴ / (384 × '+(eeff??'brak danych')+' × '+(ig??'brak danych')+')', value:w, unit:'mm', source:'Model pasa swobodnie podpartego; EN 1992-1-1:2004, §7.4.3, założenie wstępne', symbols:'Jednorodny pas, obciążenie równomierne, sztywność brutto; bez zarysowania i skurczu.', status:REVIEW},
        {title:'Moment rysujący — kontrola modelu', formula:'M_cr = f_ct,eff W_I', substitution:'f_ct,eff='+(fct ?? 'brak danych')+' MPa; W_I='+ (wI??'brak danych')+' mm³; M_pas='+(oneWayMoment===null?'nie dotyczy / brak danych':oneWayMoment/1e6)+' kN·m/m', value:mcr===null?null:mcr/1e6, unit:'kN·m/m', source:'Model przekroju prostokątnego brutto; moment pasa tylko dla jednokierunkowego schematu', symbols:'W_I=b h²/6. M_pas=qL_eq²/8 stosuje się wyłącznie do pasa jednokierunkowego; nie jest momentem płyty dwukierunkowej.', status:REVIEW, conclusion:crackCheck},
        {title:'Granica całkowitego ugięcia L_lim/250', formula:'w_lim = L_lim/250', substitution:'L_lim='+(limitLength ?? 'brak danych')+' mm; w='+ (w ?? 'brak danych')+' mm; η='+ (utilization ?? 'brak danych')+'; w_lim−w='+ (w===null||w250===null?'brak danych':w250-w)+' mm', value:w250, unit:'mm', source:'EN 1992-1-1:2004, §7.4.1; granica typowa, sprawdzić wymagania projektu/NA', symbols:'L_lim — rzeczywista rozpiętość odniesienia; propozycja Chodorowa wymaga potwierdzenia, nie używa L_eq.', status:status===SGU_EXCEED?SGU_EXCEED:!limitConfirmed?REVIEW:REVIEW}
      ],
      notes: [
        'Wynik w_I jest informacyjny. Uwzględnia pas swobodnie podparty, sztywność brutto, pełzanie φ i obciążenie równomierne; nie obejmuje zarysowania, skurczu ani historii obciążeń.',
        shared.plateWork === 'corners' ? 'L_eq dla podpór narożnych jest wyłącznie globalnym oszacowaniem; lokalne podpory i przebicie nie są sprawdzone.' : '',
        shared.plateWork === 'perimeter' ? 'Równoważność Chodora opiera się na płycie prostokątnej podpartej na obwodzie; po zarysowaniu dokładność nie jest potwierdzona.' : '',
        'Etap B (przekrój zarysowany, krzywizny, skurcz i ugięcie przyrostowe L_lim/500) nie jest obliczany: DO SPRAWDZENIA. Nie deklarować ogólnego SPEŁNIA.',
        'Kontrola smukłości wg §7.4.2 nie jest wykonywana; wymaga rzeczywistej rozpiętości normowej oraz As,req i As,prov w przęśle.',
        'Wyniki SGU są odseparowane od SGN, rozpiętości EC2, MEd/VEd, zbrojenia i zakotwienia.'
      ].filter(Boolean)
    };
  }


  const api = { defaults, calculate, calculateSgu, ecmFromClass: sguEcmFromClass, number, area, density, steelArea, chodor, extensionConfirmationKey, PASS, FAIL, REVIEW, NA };
  if (typeof module !== 'undefined') module.exports = api;
  else root.EC2 = api;
})(globalThis);
