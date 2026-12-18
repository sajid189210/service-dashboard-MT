import express from 'express';
import { loadUsage } from './models/usageModel.js';
import { cleanUsage } from './services/dataCleaningService.js';
import { usageRoutes } from './routes/usageRoutes.js';

export const app = express();
app.disable('x-powered-by');

const { rows, issues } = cleanUsage(loadUsage());
if (!rows.length) throw new Error('No valid usage records in snapshot');
const dates = rows.map(row => row.date).sort();
app.locals.snapshot = {
  rows, issues,
  services: [...new Set(rows.map(row => row.service))].sort(),
  available: { first: dates[0], latest: dates.at(-1) }
};

app.get('/', (req, res) => {
  res.type('text').send('Service dashboard | Express API ready\n' +
    rows.length + ' retained records.\n' + issues.length + ' data quality notices.\n/api/usage');
});
app.use('/api', usageRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error(error);
  res.status(500).json({ error: 'Unable to process request.' });
});
