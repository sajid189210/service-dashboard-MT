import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../src/app.js';

let server, url;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/api/usage';
});
after(() => server.close());

async function get(query = '', status = 200) {
  const response = await fetch(url + query);
  assert.equal(response.status, status);
  return response.json();
}

test('full period uses weighted rates and signed costs', async () => {
  const data = await get();
  assert.equal(data.daily.length, 30);
  assert.equal(data.byService.length, 8);
  assert.equal(data.issues.length, 7);
  assert.deepEqual(data.totals, { requests:44817354, errors:168255,
    error_rate_pct:100*168255/44817354, cost_usd:16730, p95_ms:null });
});

test('filters by service and inclusive date boundaries', async () => {
  const data = await get('?service=Search&from=2026-10-24&to=2026-10-30');
  assert.equal(data.services.length, 8);
  assert.equal(data.daily.length, 7);
  assert.equal(data.totals.errors, 42156);
  assert.equal(data.daily.at(-1).p95_ms, 1389);
  assert.equal(data.issues.length, 0);
});

test('missing gateway day reports a gap and undefined rate', async () => {
  const data = await get('?service=web-gateway&from=2026-10-19&to=2026-10-19');
  assert.equal(data.records, 0);
  assert.equal(data.totals.error_rate_pct, null);
  assert.equal(data.issues[0].type, 'missing_day');
});

test('rejects unknown or repeated services and invalid ranges', async () => {
  for (const query of ['?service=unknown','?service=search&service=ledger',
    '?from=2026-02-30','?from=2026-10-10&to=2026-10-01']) {
    assert.ok((await get(query, 400)).error);
  }
});
