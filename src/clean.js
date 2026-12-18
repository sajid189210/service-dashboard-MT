const fields = ['date', 'service', 'region', 'requests', 'errors', 'p95_ms', 'cost_usd'];

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

function invalidFields(row) {
  const invalid = [];
  if (!validDate(row?.date)) invalid.push('date');
  for (const name of ['service', 'region']) {
    if (typeof row?.[name] !== 'string' || !row[name].trim()) invalid.push(name);
  }
  for (const name of ['requests', 'errors']) {
    if (!Number.isSafeInteger(row?.[name]) || row[name] < 0) invalid.push(name);
  }
  if (!invalid.length && row.errors > row.requests) invalid.push('errors');
  if (!Number.isFinite(row?.cost_usd)) invalid.push('cost_usd');
  if (row?.p95_ms !== null && (!Number.isFinite(row?.p95_ms) || row.p95_ms < 0)) {
    invalid.push('p95_ms');
  }
  return invalid;
}

export function cleanUsage(input) {
  const rows = [];
  const issues = [];
  const originals = new Map();
  const regionalRows = new Map();
  const coverage = new Map();

  input.forEach((raw, index) => {
    const sourceRow = index + 1;
    const invalid = invalidFields(raw);
    if (invalid.length) {
      issues.push({ type: 'invalid', sourceRow, fields: invalid });
      return;
    }

    // Compare source values before normalizing labels. JSON key order is irrelevant.
    const signature = JSON.stringify(fields.map(field => raw[field]));
    const service = raw.service.trim().toLowerCase();
    const { date, region } = raw;
    const context = { date, service, region, sourceRow };
    if (originals.has(signature)) {
      issues.push({ type: 'duplicate', ...context, firstRow: originals.get(signature) });
      return;
    }
    originals.set(signature, sourceRow);
    rows.push({ ...raw, service });

    if (service !== raw.service) {
      issues.push({ type: 'normalized', ...context, original: raw.service });
    }
    if (raw.p95_ms === null) issues.push({ type: 'missing_latency', ...context });
    if (raw.cost_usd < 0) issues.push({ type: 'negative_cost', ...context });

    const key = JSON.stringify([date, service, region]);
    if (regionalRows.has(key)) {
      issues.push({ type: 'conflict', ...context, firstRow: regionalRows.get(key) });
    } else {
      regionalRows.set(key, sourceRow);
    }
    if (!coverage.has(service)) coverage.set(service, new Set());
    coverage.get(service).add(date);
  });

  // Expect each observed service on every calendar day in the observed window.
  const dates = rows.map(row => row.date).sort();
  if (dates.length) {
    const end = Date.parse(dates.at(-1));
    for (let time = Date.parse(dates[0]); time <= end; time += 86400000) {
      const date = new Date(time).toISOString().slice(0, 10);
      for (const [service, days] of coverage) {
        if (!days.has(date)) issues.push({ type: 'missing_day', date, service });
      }
    }
  }
  return { rows, issues };
}

