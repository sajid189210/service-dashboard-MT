export const number = (n) => n.toLocaleString('en-US');
export const pct = (n) => (n == null ? '—' : n.toFixed(2) + '%');
export const date = (d) =>
  new Date(d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
export const shift = (d, n) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const period = (a, b) =>
  (a === b ? date(b) : date(a) + ' – ' + date(b)) + ' ' + b.slice(0, 4);
export const metrics = {
  requests: 'Requests',
  errors: 'Errors',
  error_rate_pct: 'Error rate',
};
export const colors = ['#09846c', '#e47440', '#8063c9'];
export const format = (key, n) =>
  n == null
    ? '—'
    : (
        {
          error_rate_pct: pct,
          cost_usd: (v) => '$' + v.toFixed(2),
          p95_ms: (v) => number(v) + ' ms',
        }[key] || number
      )(n);

export function comparisonRate(value, other) {
  if (pct(value) !== pct(other)) return pct(value);
  // Keep small differences visible when both values round to the same rate.
  for (let digits = 3; digits <= 6; digits++) {
    if (value.toFixed(digits) !== other.toFixed(digits)) {
      return value.toFixed(digits) + '%';
    }
  }
  return value + '%';
}
