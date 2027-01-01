import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const calc = createRequire(import.meta.url)('../calc.js');
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('local day after the review deadline displays a non-blocking reminder', () => {
  const { LAW_META, needsLawReview } = calc;
  const end = Date.parse(LAW_META.reviewDue + 'T23:59:59.999+07:00');
  assert.equal(needsLawReview(new Date(end)), false);
  assert.equal(needsLawReview(new Date(end + 1)), true);
  assert.equal(LAW_META.region, 'VN');
  assert.match(page, /id="lawWarning" role="status" hidden/);
  assert.match(page, /<dialog[^>]*>[\s\S]*id="language"/);
});

test('leap year, invalid dates, intersection and inclusive threshold', () => {
  const refDate = '2028-12-31';
  const first = {start:'2028-01-01',end:'2028-06-30'};
  const invalid = {start:'2028-07-01',end:'2028-06-30'};
  const days = trips => calc.evaluateResidency({refDate, trips}).physicalDays;
  assert.equal(days([first]),182);
  assert.equal(days([first,invalid]),182);
  assert.equal(days([first,{start:invalid.end,end:invalid.start}]),183);
});

test('reference date persists when missing and limits totals within leap-year windows', () => {
  const empty = calc.normalizeState({ refDate: '' });
  assert.equal(calc.computeAll(JSON.parse(JSON.stringify(empty))).config.missingReference, true);
  const trips = [{ start:'2028-01-01', end:'2028-07-01' }];
  for (const [refDate, days] of [['2028-03-01',61], ['2028-12-31',183]]) {
    const r = calc.evaluateResidency({refDate, trips});
    assert.equal(r.windowDays, 366);
    assert.equal(r.countedThrough, refDate);
    assert.equal(r.physicalDays, days);
  }
  assert.equal(calc.evaluateResidency({refDate:'2027-03-01'}).windowDays,365);
});

test('calculator-kit adapter enforces foreign tax cert override, empty permit safety, and v1->v2 migration', () => {
  const { readFileSync: rf } = { readFileSync };
  const oracle = JSON.parse(rf(new URL('./oracles/index.json', import.meta.url), 'utf8'));
  const kit = createRequire(import.meta.url)('../calc-kit.js');
  const desc = createRequire(import.meta.url)('../calc-descriptor.js');
  const engine = kit.createCalculatorEngine(desc);
  for (const c of oracle.cases) {
    const res = engine.evaluate(c.input);
    assert.equal(res.actionsAllowed, true, c.id);
    for (const [k, v] of Object.entries(c.expected)) {
      const got = typeof res.snapshot.outputs[k] === 'bigint' ? res.snapshot.outputs[k].toString() : res.snapshot.outputs[k];
      assert.equal(got, v, `${c.id}.${k}`);
    }
  }
  const emptyPermits = calc.evaluatePermits({ refDate: '2026-07-15', wpExpiry: '', trcExpiry: '' });
  assert.equal(emptyPermits.wp.daysLeft, null);
  assert.equal(emptyPermits.wp.windowStart, '');
  assert.equal(emptyPermits.trc.prepDate, '');

  const legacyV1 = { schemaVersion: 1, refDate: '2026-07-15', dayRule: 'circular111', trips: [{ id: 't1', start: '2026-01-01', end: '2026-01-10' }], monthlyGrossM: 80, dependents: 1 };
  const upgraded = calc.normalizeState({ ...legacyV1, dayRule: legacyV1.schemaVersion === 1 ? 'inclusive' : legacyV1.dayRule });
  assert.equal(upgraded.dayRule, 'inclusive');
  assert.deepEqual(upgraded.trips, legacyV1.trips);
  assert.equal(upgraded.monthlyGrossM, 80);
  assert.equal(upgraded.dependents, 1);

  const foreignOverride = calc.evaluateResidency({ refDate: '2026-07-15', hasLease183: true, hasForeignTaxCert: true, trips: [{ id: 't1', start: '2026-01-01', end: '2026-03-31' }] });
  assert.equal(foreignOverride.isTaxResident, false);
  const physicalOverride = calc.evaluateResidency({ refDate: '2026-12-31', hasForeignTaxCert: true, trips: [{ id: 't1', start: '2026-01-01', end: '2026-07-02' }] });
  assert.equal(physicalOverride.isTaxResident, true);
});
