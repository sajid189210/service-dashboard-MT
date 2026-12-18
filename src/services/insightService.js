import { summarize } from './analyticsService.js';

function daysBefore(date, days) {
  return new Date(Date.parse(date) - days * 86400000).toISOString().slice(0, 10);
}

// Compare fixed calendar weeks even when the dashboard shows one day.
export function weeklyInsights({ rows, issues, services, available }, { to, service, q }) {
  if (to > available.latest || Date.parse(to) - Date.parse(available.first) < 13 * 86400000) {
    return { previous: null, current: null, findings: [], skipped: [], reason: 'insufficient_history' };
  }

  const previous = { from: daysBefore(to, 13), to: daysBefore(to, 7) };
  const current = { from: daysBefore(to, 6), to };
  const findings = [];
  const skipped = [];

  for (const name of services) {
    if ((service && name !== service) || !name.includes(q)) continue;
    const inWindow = row => row.service === name && row.date >= previous.from && row.date <= to;
    const records = rows.filter(inWindow);
    if (issues.some(issue => inWindow(issue) && issue.type === 'conflict')) {
      skipped.push({ service: name, reason: 'conflict' });
      continue;
    }
    if (new Set(records.map(row => row.date)).size !== 14) {
      skipped.push({ service: name, reason: 'missing_day' });
      continue;
    }
    const before = summarize(records.filter(row => row.date <= previous.to));
    const after = summarize(records.filter(row => row.date >= current.from));
    if (!before.requests || !after.requests) {
      skipped.push({ service: name, reason: 'zero_requests' });
      continue;
    }
    const additionalErrors = after.errors - before.errors;
    if (additionalErrors > 0 && after.error_rate_pct > before.error_rate_pct) {
      findings.push({ service: name, additionalErrors, before, after });
    }
  }
  findings.sort((a, b) => b.additionalErrors - a.additionalErrors);
  return { previous, current, findings, skipped };
}
