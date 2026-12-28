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
