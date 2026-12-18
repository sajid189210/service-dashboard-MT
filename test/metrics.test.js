import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisonRate } from '../public/js/format.js';
import { summarize } from '../src/services/analyticsService.js';

test('a small increase remains visible even when both rates round to 0.22%', () => {
  assert.equal(comparisonRate(0.21984, 0.22087), '0.220%');
  assert.equal(comparisonRate(0.22087, 0.21984), '0.221%');
  assert.equal(comparisonRate(2.69508, 0.84051), '2.70%');
});

test('unequal traffic volumes use a weighted rate and never combine p95s', () => {
  const totals = summarize([
    { requests: 10, errors: 1, cost_usd: 0.1, p95_ms: 300 },
    { requests: 990, errors: 0, cost_usd: 0.2, p95_ms: 100 },
  ]);
  assert.equal(totals.error_rate_pct, 0.1);
  assert.equal(totals.p95_ms, null);
  assert.equal(totals.cost_usd, 0.3);
});
