import express from 'express';
import { cleanUsage, validDate } from './clean.js';
import { loadUsage } from './usage.js';

export const app = express();
app.disable('x-powered-by');
const { rows, issues } = cleanUsage(loadUsage());
const services = [...new Set(rows.map(row => row.service))].sort();
const dates = [...new Set(rows.map(row => row.date))].sort();
const first = dates.at(0);
const latest = dates.at(-1);

function summarize(records) {
  let requests = 0, errors = 0, cents = 0;
  for (const row of records) {
    requests += row.requests;
    errors += row.errors;
    cents += Math.round(row.cost_usd * 100);
  }
  return {
    requests, errors, cost_usd: cents / 100,
    error_rate_pct: requests ? 100 * errors / requests : null,
    // A combined percentile cannot be reconstructed from daily percentiles.
    p95_ms: records.length === 1 ? records[0].p95_ms : null
  };
}

app.get('/', (req, res) => {
  res.type('text').send('Service dashboard | Express API ready\n' +
    rows.length + ' retained records.\n' + issues.length + ' data quality notices.\n/api/usage');
});

app.get('/api/usage', (req, res) => {
  const query = req.query;
  const { from = first, to = latest } = query;
  if (!validDate(from) || !validDate(to) || from > to) {
    return res.status(400).json({ error: 'Use YYYY-MM-DD dates with from <= to.' });
  }
  const service = typeof query.service === 'string' ? query.service.trim().toLowerCase() : null;
  if (query.service !== undefined && !services.includes(service)) {
    return res.status(400).json({ error: 'Choose one known service.', services });
  }

  const matches = row => row.date >= from && row.date <= to && (!service || row.service === service);
  const selected = rows.filter(matches);
  const byService = Object.entries(Object.groupBy(selected, row => row.service))
    .map(([name, group]) => ({ service: name, ...summarize(group) }))
    .sort((a, b) => b.errors - a.errors);
  const daily = Object.entries(Object.groupBy(selected, row => row.date))
    .map(([date, group]) => ({ date, ...summarize(group) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  res.json({
    services, available: { first, latest }, filters: { service, from, to },
    records: selected.length, totals: summarize(selected), byService, daily,
    issues: issues.filter(matches),
    rejected: issues.filter(issue => issue.type === 'invalid')
  });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route.' }));
