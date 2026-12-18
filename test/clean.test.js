import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUsage } from '../src/services/dataCleaningService.js';
import { loadUsage } from '../src/models/usageModel.js';

const raw = loadUsage();
const { rows, issues } = cleanUsage(raw);
const ofType = type => issues.filter(issue => issue.type === type);

test('October snapshot reconciles without changing source records', () => {
  assert.deepEqual(raw, loadUsage());
  assert.equal(rows.length, 240);
  assert.equal(new Set(rows.map(r => r.service + r.date)).size, 239);
  assert.equal(issues.length, 7);
  assert.equal(ofType('duplicate')[0].date, '2026-10-12');
  assert.equal(rows.reduce((sum,r) => sum + r.requests, 0), 44817354);
  assert.equal(rows.reduce((sum,r) => sum + r.errors, 0), 168255);
  assert.equal(rows.reduce((sum,r) => sum + Math.round(r.cost_usd * 100), 0), 1673000);
});

test('keeps both payment records and reports the gateway gap', () => {
  const date = '2026-10-19';
  assert.equal(ofType('normalized')[0].original, 'Payments-API');
  assert.equal(ofType('conflict')[0].service, 'payments-api');
  assert.deepEqual(rows.filter(r => r.date === date && r.service === 'payments-api')
    .map(r => r.requests).sort((a,b) => a-b), [95398, 588035]);
  assert.deepEqual(ofType('missing_day'), [{type:'missing_day', date, service:'web-gateway'}]);
});

test('keeps unknown latency and signed costs visible', () => {
  assert.equal(ofType('missing_latency').length, 2);
  assert.equal(rows.filter(r => r.p95_ms === null).length, 2);
  assert.equal(rows.find(r => r.cost_usd < 0).cost_usd, -130.28);
  assert.equal(ofType('negative_cost').length, 1);
});

test('rejects malformed records while allowing zero traffic', () => {
  const bad = [{date:'2026-02-30'}, {service:' '}, {region:null}, {requests:-1},
    {errors:0.5}, {errors:raw[0].requests+1}, {cost_usd:'12'}, {p95_ms:-1}];
  const zero = {...raw[0], requests:0, errors:0};
  const result = cleanUsage([...bad.map(change => ({...raw[0], ...change})), null, zero]);
  assert.deepEqual(result.rows, [zero]);
  assert.equal(result.issues.filter(i => i.type === 'invalid').length, bad.length+1);
});

test('distinguishes regions and detects a whole missing calendar day', () => {
  const result = cleanUsage([raw[0], {...raw[0], region:'other'}, {...raw[0], date:'2026-10-03'}]);
  assert.deepEqual(result.issues, [{type:'missing_day', date:'2026-10-02', service:'auth-api'}]);
});
