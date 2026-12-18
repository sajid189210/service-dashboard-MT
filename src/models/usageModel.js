import { readFileSync } from 'node:fs';

export function loadUsage() {
  const file = new URL('../../data/service-usage.json', import.meta.url);
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error('Expected a nonempty array of usage records');
  }
  return rows;
}
