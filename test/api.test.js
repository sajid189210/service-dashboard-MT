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

test('metadata and case-insensitive partial search', async () => {
  const meta = await fetch(new URL('/api/services', url)).then(r => r.json());
  assert.equal(meta.services.length, 8);
  assert.deepEqual(meta.available, { first: '2026-10-01', latest: '2026-10-30' });
  const result = await get('?q=API');
  assert.deepEqual(result.byService.map(row => row.service).sort(), ['auth-api', 'payments-api']);
  assert.equal((await get('?q=none')).records, 0);
  await get('?q=x&q=y', 400);
});

async function insights(query = '') {
  const response = await fetch(new URL('/api/insights' + query, url));
  assert.equal(response.status, 200);
  return response.json();
}

test('weekly insights rank search first and suppress unreliable comparisons', async () => {
  const result = await insights('?from=2026-10-30&to=2026-10-30');
  assert.equal(result.previous.from, '2026-10-17');
  assert.equal(result.current.from, '2026-10-24');
  assert.equal(result.findings[0].service, 'search');
  assert.equal(result.findings[0].additionalErrors, 28661);
  assert.deepEqual(result.skipped, [
    { service: 'payments-api', reason: 'conflict' },
    { service: 'web-gateway', reason: 'missing_day' }
  ]);
});

test('insights respect service, date and search filters', async () => {
  assert.equal((await insights('?to=2026-10-13')).reason, 'insufficient_history');
  assert.deepEqual((await insights('?service=ledger')).findings.map(row => row.service), ['ledger']);
  assert.equal((await insights('?service=reports')).findings.length, 0);
  assert.equal((await insights('?q=sear')).findings.length, 1);
  assert.equal((await insights('?to=2026-10-14')).previous.from, '2026-10-01');
});

test('dashboard renders EJS partials and serves Vue locally', async () => {
  const page = await fetch(new URL('/', url));
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<option value="search">search<\/option>/);
  assert.match(html, /id="chart-template"/);
  assert.match(html, /id="table-template"/);
  assert.doesNotMatch(html, /<%/);

  const vue = await fetch(new URL('/vendor/vue.js', url));
  assert.equal(vue.status, 200);
  assert.match(vue.headers.get('content-type'), /javascript/);
  await vue.body.cancel();
});
