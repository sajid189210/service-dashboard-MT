export function summarize(records) {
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


export function usageReport({ rows, issues, services, available }, filters) {
  const { from, to, service, q } = filters;
  const matches = row => row.date >= from && row.date <= to &&
    (!service || row.service === service) && row.service.includes(q);
  const selected = rows.filter(matches);
  const byService = Object.entries(Object.groupBy(selected, row => row.service))
    .map(([name, group]) => ({ service: name, ...summarize(group) }))
    .sort((a, b) => b.errors - a.errors);
  const daily = Object.entries(Object.groupBy(selected, row => row.date))
    .map(([date, group]) => ({ date, ...summarize(group) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    services, available, filters, records: selected.length,
    totals: summarize(selected), byService, daily,
    issues: issues.filter(matches),
    rejected: issues.filter(issue => issue.type === 'invalid')
  };
}
