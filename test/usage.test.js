import test from 'node:test';
import assert from 'node:assert/strict';
import { loadUsage } from '../src/models/usageModel.js';

test('October snapshot retains the original rows and fields', () => {
  const rows = loadUsage();
  assert.equal(rows.length, 241);
  const fields = ['cost_usd', 'date', 'errors', 'p95_ms', 'region', 'requests', 'service'];
  for (const row of rows) assert.deepEqual(Object.keys(row).sort(), fields);
  assert.equal(new Set(rows.map(row => row.date)).size, 30);
  assert.equal(new Set(rows.map(row => row.service.toLowerCase())).size, 8);
});
