'use strict';

// Annual review is a maintenance checkpoint, not a statutory sunset.
const LAW_META = Object.freeze({
  region: 'VN',
  taxYear: 2026,
  effectiveFrom: '2026-01-01',
  reviewDue: '2026-12-31',
  authority: "Quốc hội · 109/2025/QH15",
  officialUrl: 'https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/12/192-vbhn-vpqh.signed.pdf'
});

function needsLawReview(now = new Date()) {
  // Both jurisdictions use UTC+7, including at the year boundary.
  return new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10) > LAW_META.reviewDue;
}

// Vietnam 183-day tax residency, PIT (2026 Law 109/2025/QH15 & 2025 Classic),
// and Work Permit / TRC expiry engine (Decree 219/2025/ND-CP).
const RESIDENCY_THRESHOLD = 183;
const WP_WINDOW_START_DAYS = 45;
const WP_WINDOW_END_DAYS = 10;
const TAX_CHART_MIN_M = 20;
const TAX_CHART_MAX_M = 200;
const TAX_CHART_STEP_M = 5;

const LAW2026_BRACKETS = [
  { cap: 10_000_000, rate: 0.05 },
  { cap: 30_000_000, rate: 0.10 },
  { cap: 60_000_000, rate: 0.20 },
  { cap: 100_000_000, rate: 0.30 },
  { cap: Infinity, rate: 0.35 }
];

const CLASSIC2025_BRACKETS = [
  { cap: 5_000_000, rate: 0.05 },
  { cap: 10_000_000, rate: 0.10 },
  { cap: 18_000_000, rate: 0.15 },
  { cap: 32_000_000, rate: 0.20 },
  { cap: 52_000_000, rate: 0.25 },
  { cap: 80_000_000, rate: 0.30 },
  { cap: Infinity, rate: 0.35 }
];

function parseIsoDate(str) {
  if (typeof str !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1970 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, mo - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return Math.floor(ms / 86_400_000);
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
    // In the optional historical comparison, completed entry + exit within the evaluated window counts as 1 combined day.
    if (cfg.dayRule === 'circular111' && iv.startDay === cs && iv.endDay === ce && iv.endDay < refDay && ce > cs) {
      days -= 1;
    }
    physicalDays += days;
  }

  const daysTo183 = Math.max(0, RESIDENCY_THRESHOLD - physicalDays);
  const over183 = Math.max(0, physicalDays - RESIDENCY_THRESHOLD);
  const isTaxResident = physicalDays >= RESIDENCY_THRESHOLD || cfg.hasLease183;

  let status = 'nonresident';
  if (physicalDays >= RESIDENCY_THRESHOLD) status = 'resident';
  else if (cfg.hasLease183) status = 'lease_resident';
  else if (physicalDays >= 150) status = 'near';

  return {
    windowStart: window.startIso,
    windowEnd: window.endIso,
    windowDays: window.endDay - window.startDay + 1,
    countedThrough: cfg.refDate,
    physicalDays,
    threshold: RESIDENCY_THRESHOLD,
    daysTo183,
    over183,
    isTaxResident,
    status,
    mergedCount: merged.length
  };
}

function computeProgressiveTax(monthlyGrossVnd, dependents = 0, taxRule = 'law2026') {
  const gross = Math.max(0, Math.round(Number(monthlyGrossVnd) || 0));
  const deps = Math.max(0, Math.round(Number(dependents) || 0));
  const isClassic = taxRule === 'classic2025';
  const personalDed = isClassic ? 11_000_000 : 15_500_000;
  const depDed = isClassic ? 4_400_000 : 6_200_000;
  const brackets = isClassic ? CLASSIC2025_BRACKETS : LAW2026_BRACKETS;

  const totalDeduction = personalDed + deps * depDed;
  const assessable = Math.max(0, gross - totalDeduction);

  let remaining = assessable;
  let prevCap = 0;
  let tax = 0;
  let marginalRate = 0;

  for (const b of brackets) {
    if (remaining <= 0) break;
    const span = b.cap === Infinity ? remaining : Math.min(remaining, b.cap - prevCap);
    tax += span * b.rate;
    marginalRate = b.rate;
    remaining -= span;
    prevCap = b.cap;
  }

  tax = Math.round(tax);
  const net = Math.max(0, gross - tax);
  const effectiveRate = gross > 0 ? (tax / gross) * 100 : 0;

  return {
    gross,
    personalDed,
    depDed: deps * depDed,
    assessable,
    tax,
    net,
    effectiveRate,
    marginalRate: assessable > 0 ? marginalRate * 100 : 0
  };
}

function evaluatePitComparison(state) {
  const cfg = normalizeState(state);
  const grossVnd = cfg.monthlyGrossM * 1_000_000;
  const resident = computeProgressiveTax(grossVnd, cfg.dependents, cfg.taxRule);
  const nonResTax = Math.round(grossVnd * 0.20);
  const nonResident = {
    gross: grossVnd,
    tax: nonResTax,
    net: Math.max(0, grossVnd - nonResTax),
    effectiveRate: grossVnd > 0 ? 20 : 0
  };
  const monthlyDiff = nonResident.tax - resident.tax; // >0 means Resident pays less PIT

  const curve = [];
  for (let m = TAX_CHART_MIN_M; m <= TAX_CHART_MAX_M; m += TAX_CHART_STEP_M) {
    const r = computeProgressiveTax(m * 1_000_000, cfg.dependents, cfg.taxRule);
    curve.push({ grossM: m, resRate: r.effectiveRate, resTax: r.tax });
  }

  let crossoverM = null;
  for (let m = TAX_CHART_MIN_M; m <= 300; m += 1) {
    const g = m * 1_000_000;
    const r = computeProgressiveTax(g, cfg.dependents, cfg.taxRule);
    if (r.tax >= Math.round(g * 0.20)) {
      crossoverM = m;
      break;
    }
  }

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

  const wpDaysLeft = wpDay - refDay;
  let wpStatus = 'ok';
  if (wpDaysLeft < 0) wpStatus = 'expired';
  else if (wpDaysLeft < WP_WINDOW_END_DAYS) wpStatus = 'urgent';
  else if (wpDaysLeft <= WP_WINDOW_START_DAYS) wpStatus = 'window';
  else if (wpDaysLeft <= 90) wpStatus = 'prep';

  const trcDaysLeft = trcDay - refDay;
  let trcStatus = 'ok';
  if (trcDaysLeft < 0) trcStatus = 'expired';
  else if (trcDaysLeft <= 15) trcStatus = 'urgent';
  else if (trcDaysLeft <= 45) trcStatus = 'window';
  else if (trcDaysLeft <= 90) trcStatus = 'prep';

  return {
    wp: {
      expiry: cfg.wpExpiry,
      daysLeft: wpDay === null ? null : wpDaysLeft,
      status: wpStatus,
      windowStart: formatDayIndex(wpDay - WP_WINDOW_START_DAYS),
      windowEnd: formatDayIndex(wpDay - WP_WINDOW_END_DAYS)
    },
    trc: {
      expiry: cfg.trcExpiry,
      daysLeft: trcDay === null ? null : trcDaysLeft,
      status: trcStatus,
      prepDate: formatDayIndex(trcDay - 30)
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
    LAW_META, needsLawReview,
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
