'use strict';

const el = id => document.getElementById(id);
const storageKey = 'vn-trc-183day.language';
const stateKey = 'vn-trc-183day.state.v1';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

function localTodayIso() {
  const now = new Date();
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const initialRef = localTodayIso();
let state = loadState();
let lastUndoSnapshot = null;
let toastTimer = 0;

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? 1800;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.canUndo && undoBtn) {
    undoBtn.hidden = false;
    toast.classList.add('has-action');
  } else if (undoBtn) {
    undoBtn.hidden = true;
    toast.classList.remove('has-action');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show', 'has-action');
    if (undoBtn) undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return makeDefaultState(initialRef);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return makeDefaultState(initialRef);
    return normalizeState({ ...parsed, dayRule: parsed.schemaVersion === 1 ? 'inclusive' : parsed.dayRule }, initialRef);
  } catch {
    return makeDefaultState(initialRef);
  }
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ ...state, schemaVersion: 2 }));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly.
  }
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatVndMillions(vnd) {
  const m = vnd / 1_000_000;
  return m.toFixed(1) + 'M ₫';
}

function formatVndExact(vnd) {
  return Math.round(vnd).toLocaleString('en-US') + ' ₫';
}

function updateLawNotice() {
  const banner = el('lawWarning');
  banner.hidden = !needsLawReview();
  banner.textContent = currentLang() === 'en'
    ? 'Review due. Check the latest official guidance before using these estimates.'
    : 'Đã đến hạn rà soát. Hãy kiểm tra thông báo chính thức mới nhất trước khi dùng kết quả.';
  for (const node of document.querySelectorAll('.law-source')) {
    node.textContent = LAW_META.taxYear + ' · ' + LAW_META.authority;
    node.title = LAW_META.officialUrl;
  }
}
document.addEventListener('visibilitychange', updateLawNotice);
window.addEventListener('pageshow', updateLawNotice);

function translate() {
  updateLawNotice();
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'vn-trc-183day', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();

const shareBtn = el('share');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    const title = document.title;
    const summary = url ? `${title} — ${url}` : title;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title, text: title, url } : { title, text: title });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summary);
        showToast(t.shareCopied);
        return;
      } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch {
      showToast(t.shareFailed);
    }
  };
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
}

function renderTaxChart(pit) {
  const svg = el('taxSvg');
  if (!svg) return;
  const W = 640;
  const H = 200;
  const pad = { top: 22, right: 20, bottom: 26, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const minM = TAX_CHART_MIN_M;
  const maxM = TAX_CHART_MAX_M;
  const maxRate = 32;

  const xOf = m => pad.left + ((Math.min(maxM, Math.max(minM, m)) - minM) / (maxM - minM)) * plotW;
  const yOf = r => pad.top + (1 - Math.min(maxRate, Math.max(0, r)) / maxRate) * plotH;

  const nodes = [];

  for (const pct of [0, 10, 20, 30]) {
    const y = yOf(pct);
    nodes.push(svgEl('line', {
      x1: pad.left, y1: y, x2: W - pad.right, y2: y,
      stroke: pct === 20 ? '#a63429' : '#e2e0d5',
      'stroke-width': pct === 20 ? 1.5 : 1,
      'stroke-dasharray': pct === 20 ? '5 4' : 'none'
    }));
    nodes.push(svgEl('text', {
      x: pad.left - 8, y: y + 4,
      'text-anchor': 'end',
      fill: pct === 20 ? '#a63429' : '#5b665e',
      'font-size': 11,
      'font-weight': pct === 20 ? 700 : 400
    }, pct + '%'));
  }

  for (const m of [20, 60, 100, 140, 180, 200]) {
    nodes.push(svgEl('text', {
      x: xOf(m), y: H - 6,
      'text-anchor': 'middle', fill: '#5b665e', 'font-size': 11
    }, m + 'M'));
  }

  if (pit.crossoverM && pit.crossoverM >= minM && pit.crossoverM <= maxM) {
    const cx = xOf(pit.crossoverM);
    nodes.push(svgEl('line', {
      x1: cx, y1: pad.top, x2: cx, y2: H - pad.bottom,
      stroke: '#c6c3b6', 'stroke-width': 1, 'stroke-dasharray': '3 3'
    }));
    nodes.push(svgEl('text', {
      x: cx, y: 14, 'text-anchor': 'middle', fill: '#5b665e', 'font-size': 10.5
    }, '~' + pit.crossoverM + 'M'));
  }

  const pts = pit.curve.map(p => `${xOf(p.grossM).toFixed(1)},${yOf(p.resRate).toFixed(1)}`).join(' ');
  nodes.push(svgEl('polyline', {
    fill: 'none', stroke: '#2f5746', 'stroke-width': 2.6,
    'stroke-linejoin': 'round', points: pts
  }));

  const mx = xOf(pit.grossM);
  const my = yOf(pit.resident.effectiveRate);
  nodes.push(svgEl('circle', {
    cx: mx, cy: my, r: 5.5,
    fill: '#2f5746', stroke: '#fffef9', 'stroke-width': 2
  }));

  svg.replaceChildren(...nodes);
}

function formatDaysLeftLabel(daysLeft, t) {
  if (daysLeft === null) return '—';
  if (daysLeft === 0) return t.daysToday;
  if (daysLeft > 0) return t.daysLeft.replace('{n}', String(daysLeft));
  return t.daysExpired.replace('{n}', String(Math.abs(daysLeft)));
}

function renderTrips(t) {
  const list = el('tripList');
  list.replaceChildren();
  if (!state.trips.length) {
    const empty = document.createElement('li');
    empty.className = 'trip-empty';
    empty.textContent = t.noTrips;
    list.append(empty);
    return;
  }

  for (const trip of state.trips) {
    const li = document.createElement('li');
    li.className = 'trip-item';

    const info = document.createElement('div');
    info.className = 'trip-info';

    const range = document.createElement('span');
    range.className = 'num';
    range.dir = 'ltr';
    range.textContent = `${trip.start} → ${trip.end}`;

    const d = countTripDays(trip.start, trip.end, state.dayRule, state.refDate);
    const badge = document.createElement('span');
    badge.className = 'trip-badge num';
    badge.textContent = t.tripDaysBadge.replace('{d}', String(d));

    info.append(range, badge);

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'trip-remove';
    rm.textContent = '×';
    rm.setAttribute('aria-label', `${t.removeTrip} ${trip.start} ${trip.end}`);
    rm.onclick = () => {
      lastUndoSnapshot = structuredClone(state);
      state = normalizeState({
        ...state,
        trips: state.trips.filter(item => item.id !== trip.id)
      }, initialRef);
      saveState();
      render();
      showToast(currentLang() === 'vi' ? 'Đã xóa' : 'Stay removed', {durationMs: 4200, canUndo: true});
    };

    li.append(info, rm);
    list.append(li);
  }
}

function render() {
  const code = currentLang();
  const t = messages[code];
  const out = computeAll(state, initialRef);
  state = out.config;
  const missing = Boolean(state.missingReference);
  document.querySelector('main').classList.toggle('missing-reference', missing);
  el('copySummary').disabled = el('addTrip').disabled = missing;
  el('missingDate').hidden = !missing;
  const { residency, pit, permits } = out;

  // Hero residency
  el('alternateRule').hidden = state.dayRule !== 'circular111';
  el('alternateRule').textContent = t.dayRuleCircular;
  const pill = el('statusPill');
  const statusLabels = {
    nonresident: t.statusNonresident,
    near: t.statusNear,
    resident: t.statusResident,
    lease_resident: t.statusLeaseResident
  };
  pill.dataset.status = residency.status;
  pill.textContent = statusLabels[residency.status];

  el('daysValue').textContent = `${residency.physicalDays} / 183 ${t.daysUnit}`;
  if (residency.physicalDays >= 183) {
    el('daysDelta').textContent = residency.over183 === 0
      ? t.daysOverExact
      : t.daysOver.replace('{n}', String(residency.over183));
  } else if (state.hasLease183) {
    el('daysDelta').textContent = t.leaseOverride;
  } else {
    el('daysDelta').textContent = t.daysToGo.replace('{n}', String(residency.daysTo183));
  }

  const pct = Math.min(100, Math.max(0, (residency.physicalDays / residency.windowDays) * 100));
  el('windowLength').textContent = residency.windowDays + 'd';
  document.querySelector('.progress-marker').style.left = (18300 / residency.windowDays) + '%';
  el('progressFill').style.width = pct.toFixed(1) + '%';

  for (const btn of document.querySelectorAll('[data-window]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.window === state.windowMode));
  }
  if (document.activeElement !== el('refDate')) el('refDate').value = missing ? '' : state.refDate;
  el('windowRange').textContent = `${residency.windowStart} → ${residency.windowEnd} · ${code === "vi" ? "Tính đến" : "Through"} ${residency.countedThrough}`;
  el('hasLease').checked = state.hasLease183;

  // Trips
  el('tripTotalNote').textContent = `${residency.physicalDays} ${t.daysUnit}`;
  renderTrips(t);

  // Tax comparison
  if (document.activeElement !== el('grossM')) el('grossM').value = String(state.monthlyGrossM);
  el('grossRange').value = String(state.monthlyGrossM);
  if (document.activeElement !== el('dependents')) el('dependents').value = String(state.dependents);

  el('crossoverText').textContent = pit.crossoverM
    ? t.crossoverNote.replace('{m}', String(pit.crossoverM))
    : t.crossoverNone;

  el('resCol').classList.toggle('is-active', residency.isTaxResident);
  el('nonResCol').classList.toggle('is-active', !residency.isTaxResident);

  el('resTax').textContent = formatVndMillions(pit.resident.tax);
  el('resRate').textContent = pit.resident.effectiveRate.toFixed(1) + '%';
  el('resNet').textContent = formatVndMillions(pit.resident.net);

  el('nonResTax').textContent = formatVndMillions(pit.nonResident.tax);
  el('nonResRate').textContent = pit.nonResident.effectiveRate.toFixed(1) + '%';
  el('nonResNet').textContent = formatVndMillions(pit.nonResident.net);

  if (pit.monthlyDiff > 0) {
    el('taxDiffCallout').textContent = t.diffResSaves.replace('{amt}', formatVndExact(pit.monthlyDiff));
  } else if (pit.monthlyDiff < 0) {
    el('taxDiffCallout').textContent = t.diffNonResSaves.replace('{amt}', formatVndExact(-pit.monthlyDiff));
  } else {
    el('taxDiffCallout').textContent = t.diffEqual;
  }

  renderTaxChart(pit);

  // Permits
  if (document.activeElement !== el('wpExpiry')) el('wpExpiry').value = state.wpExpiry;
  if (document.activeElement !== el('trcExpiry')) el('trcExpiry').value = state.trcExpiry;

  for (const prefix of ['wp','trc']) {
    const missing = !state[prefix + 'Expiry'];
    el(prefix + 'Pill').hidden = missing;
    el(prefix + 'Countdown').closest('.permit-meta').hidden = missing;
  }
  const wpPill = el('wpPill');
  const wpLabels = {
    ok: t.wpOk,
    prep: t.wpPrep,
    window: t.wpWindow,
    urgent: t.wpUrgent,
    expired: t.wpExpired
  };
  wpPill.dataset.status = permits.wp.status;
  wpPill.textContent = wpLabels[permits.wp.status];
  el('wpCountdown').textContent = formatDaysLeftLabel(permits.wp.daysLeft, t);
  el('wpWindowText').textContent = `${t.wpWindowLabel}: ${permits.wp.windowStart} → ${permits.wp.windowEnd}`;

  const trcPill = el('trcPill');
  const trcLabels = {
    ok: t.trcOk,
    prep: t.trcPrep,
    window: t.trcWindow,
    urgent: t.trcUrgent,
    expired: t.trcExpired
  };
  trcPill.dataset.status = permits.trc.status;
  trcPill.textContent = trcLabels[permits.trc.status];
  el('trcCountdown').textContent = formatDaysLeftLabel(permits.trc.daysLeft, t);
  el('trcPrepText').textContent = `${t.trcPrepLabel}: ${permits.trc.prepDate}`;

  // Help rule switches
  for (const btn of document.querySelectorAll('[data-tax-rule]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.taxRule === state.taxRule));
  }
  for (const btn of document.querySelectorAll('[data-day-rule]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.dayRule === state.dayRule));
  }
}

// Event wiring
for (const btn of document.querySelectorAll('[data-window]')) {
  btn.onclick = () => {
    state = normalizeState({ ...state, windowMode: btn.dataset.window }, initialRef);
    saveState();
    render();
  };
}

el('refDate').oninput = () => {
  const refDate = el('refDate').value;
  state = normalizeState({ ...state, refDate, missingReference: parseIsoDate(refDate) === null }, initialRef);
  lastUndoSnapshot = null;
  saveState();
  render();
};

el('hasLease').onchange = () => {
  state = normalizeState({ ...state, hasLease183: el('hasLease').checked }, initialRef);
  saveState();
  render();
};

// Seed default trip add dates (clamp inside current calendar year to avoid prior-year confusion)
const _seedStart = addDaysIso(state.refDate, -14);
const _yearStart = state.refDate.slice(0, 4) + '-01-01';
el('tripStart').value = (state.windowMode === 'calendar' && _seedStart < _yearStart) ? _yearStart : _seedStart;
el('tripEnd').value = state.refDate;

el('addTrip').onclick = () => {
  const s = el('tripStart').value;
  const e = el('tripEnd').value;
  if (parseIsoDate(s) === null || parseIsoDate(e) === null) {
    el('tripError').hidden = false;
    el('tripError').textContent = messages[currentLang()].tripInvalid;
    return;
  }
  const d1 = parseIsoDate(s);
  const d2 = parseIsoDate(e);
  if (d2 < d1 || state.trips.length >= 40) {
    el('tripError').textContent = d2 < d1 ? messages[currentLang()].tripInvalid : '40 / 40';
    el('tripError').hidden = false;
    return;
  }
  el('tripError').hidden = true;
  const newTrip = {
    id: 't' + Date.now().toString(36),
    start: s,
    end: e
  };
  state = normalizeState({ ...state, trips: [...state.trips, newTrip] }, initialRef);
  saveState();
  render();
};

function updateGross(next) {
  state = normalizeState({ ...state, monthlyGrossM: next }, initialRef);
  saveState();
  render();
}
el('grossDown').onclick = () => updateGross(state.monthlyGrossM - 5);
el('grossUp').onclick = () => updateGross(state.monthlyGrossM + 5);
el('grossM').oninput = () => {
  const v = Number(el('grossM').value);
  if (Number.isFinite(v) && v >= 5) updateGross(v);
};
el('grossM').onblur = () => { el('grossM').value = String(state.monthlyGrossM); };
el('grossRange').oninput = () => updateGross(Number(el('grossRange').value));

function updateDeps(next) {
  state = normalizeState({ ...state, dependents: next }, initialRef);
  saveState();
  render();
}
el('depDown').onclick = () => updateDeps(state.dependents - 1);
el('depUp').onclick = () => updateDeps(state.dependents + 1);
el('dependents').oninput = () => {
  const v = Number(el('dependents').value);
  if (Number.isFinite(v) && v >= 0) updateDeps(v);
};
el('dependents').onblur = () => { el('dependents').value = String(state.dependents); };

el('wpExpiry').oninput = () => {
  state = normalizeState({ ...state, wpExpiry: el('wpExpiry').value }, initialRef);
  saveState();
  render();
};

el('trcExpiry').oninput = () => {
  state = normalizeState({ ...state, trcExpiry: el('trcExpiry').value }, initialRef);
  saveState();
  render();
};

for (const btn of document.querySelectorAll('[data-tax-rule]')) {
  btn.onclick = () => {
    state = normalizeState({ ...state, taxRule: btn.dataset.taxRule }, initialRef);
    saveState();
    render();
  };
}

for (const btn of document.querySelectorAll('[data-day-rule]')) {
  btn.onclick = () => {
    state = normalizeState({ ...state, dayRule: btn.dataset.dayRule }, initialRef);
    saveState();
    render();
  };
}

el('copySummary').onclick = async () => {
  if (state.missingReference) return;
  const t = messages[currentLang()];
  const out = computeAll(state, initialRef);
  const statusMap = {
    nonresident: t.statusNonresident,
    near: t.statusNear,
    resident: t.statusResident,
    lease_resident: t.statusLeaseResident
  };
  const text = t.summaryTemplate
    .replace('{window}', state.windowMode === 'rolling12' ? t.windowRolling : t.windowCalendar)
    .replace('{winStart}', out.residency.windowStart)
    .replace('{winEnd}', out.residency.windowEnd)
    .replace('{cutoff}', out.residency.countedThrough)
    .replace('{rule}', state.dayRule === 'circular111' ? t.dayRuleCircular : t.dayRuleInclusive)
    .replace('{days}', String(out.residency.physicalDays))
    .replace('{status}', statusMap[out.residency.status])
    .replace('{gross}', String(state.monthlyGrossM))
    .replace('{deps}', String(state.dependents))
    .replace('{resTax}', formatVndMillions(out.pit.resident.tax))
    .replace('{resRate}', out.pit.resident.effectiveRate.toFixed(1))
    .replace('{nonResTax}', formatVndMillions(out.pit.nonResident.tax))
    .replace('{wpDate}', state.wpExpiry || '—')
    .replace('{wpLeft}', formatDaysLeftLabel(out.permits.wp.daysLeft, t))
    .replace('{trcDate}', state.trcExpiry || '—')
    .replace('{trcLeft}', formatDaysLeftLabel(out.permits.trc.daysLeft, t));
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast(t.copied);
    } else {
      showToast(t.copyFallback);
    }
  } catch {
    showToast(t.copyFallback);
  }
};

el('resetBtn').onclick = () => {
  lastUndoSnapshot = { ...state, trips: state.trips.map(tr => ({ ...tr })) };
  state = makeDefaultState(initialRef);
  saveState();
  render();
  showToast(messages[currentLang()].resetDone, { durationMs: 4200, canUndo: true });
};

undoBtn.onclick = () => {
  if (!lastUndoSnapshot) return;
  state = normalizeState(lastUndoSnapshot, initialRef);
  lastUndoSnapshot = null;
  saveState();
  render();
  clearTimeout(toastTimer);
  toast.classList.remove('show', 'has-action');
  undoBtn.hidden = true;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
};

document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

window.addEventListener('error', () => {
  showToast('Unexpected error. Use Reset if display looks wrong.', { durationMs: 3000 });
});
window.addEventListener('unhandledrejection', () => {
  showToast('Unexpected error. Use Reset if display looks wrong.', { durationMs: 3000 });
});

translate();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined' || typeof document.getElementById !== 'function') return;
  function getFields() {
    var form = (document.querySelector && (document.querySelector('main form') || document.querySelector('form') || document.querySelector('main'))) || document.body;
    if (!form || typeof form.querySelectorAll !== 'function') return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || !el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    if (typeof location === 'undefined') return;
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        if (typeof el.dispatchEvent === 'function' && typeof Event === 'function') el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; if (typeof el.dispatchEvent === 'function' && typeof Event === 'function') el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        if (typeof el.dispatchEvent === 'function' && typeof Event === 'function') el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = typeof v.closest === 'function' ? v.closest('.kpi, .kpi-card, .metric, div') : null;
      var lblEl = card && typeof card.querySelector === 'function' ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1 && typeof document.querySelectorAll === 'function') {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = typeof location !== 'undefined' && /^https?:$/.test(location.protocol || '');
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = (document.documentElement && document.documentElement.lang) || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn || typeof btn.addEventListener !== 'function') return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      try {
        btn.disabled = !!copyBtn.disabled;
        new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
          .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
      } catch (_) {}
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      if (typeof area.focus === 'function') area.focus();
      if (typeof area.select === 'function') area.select();
    }
  }
  try {
    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
      document.addEventListener('DOMContentLoaded', initShareResult);
    } else {
      initShareResult();
    }
  } catch (_) {}
})();
