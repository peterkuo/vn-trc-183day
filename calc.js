'use strict';

// Thin domain adapter delegating statutory residency & PIT calculations to the
// self-contained calculator-kit deterministic engine (calc-kit.js + calc-descriptor.js).
// Preserves all multi-trip interval merging, rolling 12-month window, and Work Permit / TRC logic.
const _calcKit = (typeof globalThis !== 'undefined' && globalThis.CalculatorKit)
  ? globalThis.CalculatorKit
  : (typeof require === 'function' ? require('./calc-kit.js') : null);
const _calcDescriptor = (typeof globalThis !== 'undefined' && globalThis.CalculatorDescriptor)
  ? globalThis.CalculatorDescriptor
  : (typeof require === 'function' ? require('./calc-descriptor.js') : null);

if (!_calcKit || !_calcDescriptor) {
  throw new Error('calculator-kit runtime or descriptor failed to load');
}

const _engine = _calcKit.createCalculatorEngine(_calcDescriptor);

// Annual review is a maintenance checkpoint, not a statutory sunset.
const LAW_META = Object.freeze({
  region: _calcDescriptor.LAW_META.region,
  taxYear: _calcDescriptor.LAW_META.taxYear,
  effectiveFrom: _calcDescriptor.LAW_META.effectiveFrom,
  reviewDue: _calcDescriptor.LAW_META.reviewDue,
  authority: _calcDescriptor.LAW_META.authority,
  officialUrl: _calcDescriptor.LAW_META.officialUrl
});

function needsLawReview(now = new Date()) {
  // Jurisdiction Asia/Ho_Chi_Minh (UTC+7), checked via calculator-kit calendar guard.
  return _calcKit.checkLawReviewDue(_calcDescriptor.LAW_META, now).due;
}

const RESIDENCY_THRESHOLD = 183;
const WP_WINDOW_START_DAYS = 45;
const WP_WINDOW_END_DAYS = 10;
const TAX_CHART_MIN_M = 20;
const TAX_CHART_MAX_M = 200;
const TAX_CHART_STEP_M = 5;

const _pitCurveCache = new Map();

function parseIsoDate(str) {
  if (typeof str !== 'string') return null;
  const parsed = _calcKit.parseStrictIsoDate(str);
  if (parsed.status !== 'ok') return null;
  const { year, dayIndex } = parsed.value;
  if (year < 1970 || year > 2100) return null;
  return dayIndex;
}

function formatDayIndex(dayIdx) {
  const dt = new Date(dayIdx * 86_400_000);
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso, delta) {
  const day = parseIsoDate(iso);
  if (day === null) return iso;
  return formatDayIndex(day + Math.trunc(delta));
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function makeDefaultState(refIso = '2026-07-15') {
  const validRef = parseIsoDate(refIso) !== null ? refIso : '2026-07-15';
  return {
    schemaVersion: 1,
    refDate: validRef,
    windowMode: 'calendar',
    dayRule: 'inclusive',
    hasLease183: false,
    hasForeignTaxCert: false,
    trips: [],
    monthlyGrossM: 60,
    dependents: 0,
    taxRule: 'law2026',
    wpExpiry: '',
    trcExpiry: ''
  };
}

function normalizeTrips(rawTrips, fallbackTrips) {
  if (!Array.isArray(rawTrips)) return fallbackTrips.map(t => ({ ...t }));
  const clean = [];
  for (let i = 0; i < rawTrips.length && clean.length < 40; i++) {
    const item = rawTrips[i];
    if (!item || typeof item !== 'object') continue;
    const d1 = parseIsoDate(item.start);
    const d2 = parseIsoDate(item.end);
    if (d1 === null || d2 === null || d2 < d1) continue;
    const startDay = Math.min(d1, d2);
    const endDay = Math.max(d1, d2);
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 24) : `t${i + 1}`;
    clean.push({
      id,
      start: formatDayIndex(startDay),
      end: formatDayIndex(endDay)
    });
  }
  return clean;
}

function normalizeState(input = {}, fallbackRefIso = '2026-07-15') {
  const base = makeDefaultState(fallbackRefIso);
  const raw = input && typeof input === 'object' ? input : {};
  const refDate = parseIsoDate(raw.refDate) !== null ? raw.refDate : base.refDate;
  const windowMode = raw.windowMode === 'rolling12' ? 'rolling12' : 'calendar';
  const dayRule = raw.dayRule === 'circular111' ? 'circular111' : 'inclusive';
  const hasLease183 = Boolean(raw.hasLease183);
  const hasForeignTaxCert = Boolean(raw.hasForeignTaxCert);
  const trips = normalizeTrips(raw.trips, base.trips);
  const monthlyGrossM = Math.round(clampNumber(raw.monthlyGrossM, 5, 300, base.monthlyGrossM));
  const dependents = Math.round(clampNumber(raw.dependents, 0, 8, base.dependents));
  const taxRule = raw.taxRule === 'classic2025' ? 'classic2025' : 'law2026';
  const wpExpiry = parseIsoDate(raw.wpExpiry) !== null ? raw.wpExpiry : base.wpExpiry;
  const trcExpiry = parseIsoDate(raw.trcExpiry) !== null ? raw.trcExpiry : base.trcExpiry;
  return {
    schemaVersion: 1,
    refDate,
    missingReference: raw.missingReference === true || raw.refDate === '',
    windowMode,
    dayRule,
    hasLease183,
    hasForeignTaxCert,
    trips,
    monthlyGrossM,
    dependents,
    taxRule,
    wpExpiry,
    trcExpiry
  };
}

function mergeStayIntervals(trips) {
  const intervals = [];
  for (const trip of trips || []) {
    const s = parseIsoDate(trip?.start);
    const e = parseIsoDate(trip?.end);
    if (s === null || e === null || e < s) continue;
    intervals.push({ startDay: Math.min(s, e), endDay: Math.max(s, e) });
  }
  intervals.sort((a, b) => a.startDay - b.startDay || a.endDay - b.endDay);
  const merged = [];
  for (const cur of intervals) {
    const last = merged[merged.length - 1];
    if (last && cur.startDay <= last.endDay) {
      last.endDay = Math.max(last.endDay, cur.endDay);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

function countTripDays(startIso, endIso, dayRule = 'inclusive', refIso = null) {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  if (s === null || e === null || e < s) return 0;
  const startDay = Math.min(s, e);
  const endDay = Math.max(s, e);
  const inclusive = endDay - startDay + 1;
  if (dayRule !== 'circular111' || inclusive <= 1) return inclusive;
  const refDay = refIso ? parseIsoDate(refIso) : null;
  if (refDay !== null && endDay >= refDay) return inclusive;
  return inclusive - 1;
}

function getWindowBounds(refDateIso, windowMode) {
  const refDay = parseIsoDate(refDateIso) ?? parseIsoDate('2026-07-15');
  const dt = new Date(refDay * 86_400_000);
  const y = dt.getUTCFullYear();
  if (windowMode === 'rolling12') {
    const m = dt.getUTCMonth();
    const d = dt.getUTCDate();
    const prevYearSameDay = Math.floor(Date.UTC(y - 1, m, d) / 86_400_000);
    const startDay = prevYearSameDay + (m === 1 && d === 29 ? 0 : 1);
    return { startDay, endDay: refDay, startIso: formatDayIndex(startDay), endIso: formatDayIndex(refDay) };
  }
  const startDay = Math.floor(Date.UTC(y, 0, 1) / 86_400_000);
  const endDay = Math.floor(Date.UTC(y, 11, 31) / 86_400_000);
  return { startDay, endDay, startIso: formatDayIndex(startDay), endIso: formatDayIndex(endDay) };
}

function _evalEngine(params) {
  const res = _engine.evaluate(params);
  if (!res.actionsAllowed || !res.snapshot) {
    throw new Error(`calculator-kit evaluation failed: ${res.reason || res.status}`);
  }
  return res.snapshot.outputs;
}

function evaluateResidency(state) {
  const cfg = normalizeState(state);
  const refDay = parseIsoDate(cfg.refDate);
  const window = getWindowBounds(cfg.refDate, cfg.windowMode);
  const merged = mergeStayIntervals(cfg.trips);

  let physicalDays = 0;
  for (const iv of merged) {
    const cs = Math.max(iv.startDay, window.startDay);
    const ce = Math.min(iv.endDay, window.endDay, refDay);
    if (cs > ce) continue;
    let days = ce - cs + 1;
    // Optional legacy comparison: completed entry + exit within evaluated window counts as 1 day.
    if (cfg.dayRule === 'circular111' && iv.startDay === cs && iv.endDay === ce && iv.endDay < refDay && ce > cs) {
      days -= 1;
    }
    physicalDays += days;
  }

  const clampedDays = Math.min(366, Math.max(0, physicalDays));
  const out = _evalEngine({
    daysInVietnam: String(clampedDays),
    hasTrcOr183dLease: cfg.hasLease183,
    hasForeignTaxCert: cfg.hasForeignTaxCert,
    vnSourcedIncomeVnd: String(cfg.monthlyGrossM * 1_000_000),
    dependents: String(cfg.dependents),
    taxRule: cfg.taxRule
  });

  return {
    windowStart: window.startIso,
    windowEnd: window.endIso,
    windowDays: window.endDay - window.startDay + 1,
    countedThrough: cfg.refDate,
    physicalDays,
    threshold: RESIDENCY_THRESHOLD,
    daysTo183: Number(out.daysTo183),
    over183: Number(out.over183),
    isTaxResident: Boolean(out.isResident),
    status: String(out.residencyStatus),
    mergedCount: merged.length
  };
}

function computeProgressiveTax(monthlyGrossVnd, dependents = 0, taxRule = 'law2026') {
  const gross = Math.max(0, Math.round(Number(monthlyGrossVnd) || 0));
  const deps = Math.max(0, Math.min(8, Math.round(Number(dependents) || 0)));
  const rule = taxRule === 'classic2025' ? 'classic2025' : 'law2026';

  const out = _evalEngine({
    daysInVietnam: '183',
    hasTrcOr183dLease: false,
    hasForeignTaxCert: false,
    vnSourcedIncomeVnd: String(Math.min(500_000_000_000, gross)),
    dependents: String(deps),
    taxRule: rule
  });

  const tax = Number(out.residentPitVnd);
  const net = Number(out.residentNetVnd);
  const assessable = Number(out.assessableVnd);
  const effectiveRate = gross > 0 ? (tax / gross) * 100 : 0;

  return {
    gross,
    personalDed: Number(out.personalDedVnd),
    depDed: Number(out.depDedVnd),
    assessable,
    tax,
    net,
    effectiveRate,
    marginalRate: Number(out.residentMarginalRatePct)
  };
}

function _getCachedCurveAndCrossover(dependents, taxRule) {
  const key = `${dependents}:${taxRule}`;
  if (_pitCurveCache.has(key)) return _pitCurveCache.get(key);

  const curve = [];
  for (let m = TAX_CHART_MIN_M; m <= TAX_CHART_MAX_M; m += TAX_CHART_STEP_M) {
    const r = computeProgressiveTax(m * 1_000_000, dependents, taxRule);
    curve.push({ grossM: m, resRate: r.effectiveRate, resTax: r.tax });
  }

  let crossoverM = null;
  for (let m = TAX_CHART_MIN_M; m <= 300; m += 1) {
    const out = _evalEngine({
      daysInVietnam: '183',
      hasTrcOr183dLease: false,
      hasForeignTaxCert: false,
      vnSourcedIncomeVnd: String(m * 1_000_000),
      dependents: String(dependents),
      taxRule
    });
    if (out.monthlyDiffVnd <= 0n) {
      crossoverM = m;
      break;
    }
  }

  const cached = { curve, crossoverM };
  _pitCurveCache.set(key, cached);
  return cached;
}

function evaluatePitComparison(state) {
  const cfg = normalizeState(state);
  const grossVnd = cfg.monthlyGrossM * 1_000_000;
  const out = _evalEngine({
    daysInVietnam: '183',
    hasTrcOr183dLease: cfg.hasLease183,
    hasForeignTaxCert: cfg.hasForeignTaxCert,
    vnSourcedIncomeVnd: String(grossVnd),
    dependents: String(cfg.dependents),
    taxRule: cfg.taxRule
  });

  const resTax = Number(out.residentPitVnd);
  const nonResTax = Number(out.nonResidentPitVnd);
  const resident = {
    gross: grossVnd,
    personalDed: Number(out.personalDedVnd),
    depDed: Number(out.depDedVnd),
    assessable: Number(out.assessableVnd),
    tax: resTax,
    net: Number(out.residentNetVnd),
    effectiveRate: grossVnd > 0 ? (resTax / grossVnd) * 100 : 0,
    marginalRate: Number(out.residentMarginalRatePct)
  };
  const nonResident = {
    gross: grossVnd,
    tax: nonResTax,
    net: Number(out.nonResidentNetVnd),
    effectiveRate: grossVnd > 0 ? 20 : 0
  };
  const monthlyDiff = Number(out.monthlyDiffVnd);
  const { curve, crossoverM } = _getCachedCurveAndCrossover(cfg.dependents, cfg.taxRule);

  return {
    grossM: cfg.monthlyGrossM,
    dependents: cfg.dependents,
    taxRule: cfg.taxRule,
    resident,
    nonResident,
    monthlyDiff,
    crossoverM,
    curve
  };
}

function evaluatePermits(state) {
  const cfg = normalizeState(state);
  const refDay = parseIsoDate(cfg.refDate);
  const wpDay = parseIsoDate(cfg.wpExpiry);
  const trcDay = parseIsoDate(cfg.trcExpiry);

  let wpStatus = 'ok';
  let wpDaysLeft = null;
  let wpWindowStart = '';
  let wpWindowEnd = '';
  if (wpDay !== null) {
    wpDaysLeft = wpDay - refDay;
    if (wpDaysLeft < 0) wpStatus = 'expired';
    else if (wpDaysLeft < WP_WINDOW_END_DAYS) wpStatus = 'urgent';
    else if (wpDaysLeft <= WP_WINDOW_START_DAYS) wpStatus = 'window';
    else if (wpDaysLeft <= 90) wpStatus = 'prep';
    wpWindowStart = formatDayIndex(wpDay - WP_WINDOW_START_DAYS);
    wpWindowEnd = formatDayIndex(wpDay - WP_WINDOW_END_DAYS);
  }

  let trcStatus = 'ok';
  let trcDaysLeft = null;
  let trcPrepDate = '';
  if (trcDay !== null) {
    trcDaysLeft = trcDay - refDay;
    if (trcDaysLeft < 0) trcStatus = 'expired';
    else if (trcDaysLeft <= 15) trcStatus = 'urgent';
    else if (trcDaysLeft <= 45) trcStatus = 'window';
    else if (trcDaysLeft <= 90) trcStatus = 'prep';
    trcPrepDate = formatDayIndex(trcDay - 30);
  }

  return {
    wp: {
      expiry: cfg.wpExpiry,
      daysLeft: wpDaysLeft,
      status: wpStatus,
      windowStart: wpWindowStart,
      windowEnd: wpWindowEnd
    },
    trc: {
      expiry: cfg.trcExpiry,
      daysLeft: trcDaysLeft,
      status: trcStatus,
      prepDate: trcPrepDate
    }
  };
}

function computeAll(state, fallbackRefIso = '2026-07-15') {
  const cfg = normalizeState(state, fallbackRefIso);
  return {
    config: cfg,
    residency: evaluateResidency(cfg),
    pit: evaluatePitComparison(cfg),
    permits: evaluatePermits(cfg)
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    needsLawReview,
    RESIDENCY_THRESHOLD,
    TAX_CHART_MIN_M,
    TAX_CHART_MAX_M,
    parseIsoDate,
    formatDayIndex,
    addDaysIso,
    makeDefaultState,
    normalizeState,
    mergeStayIntervals,
    countTripDays,
    evaluateResidency,
    computeProgressiveTax,
    evaluatePitComparison,
    evaluatePermits,
    computeAll
  };
}
