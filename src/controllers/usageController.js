import { validDate } from '../services/dataCleaningService.js';
import { usageReport } from '../services/analyticsService.js';
import { weeklyInsights } from '../services/insightService.js';

export function parseFilters(req, res, next) {
  const { services, available } = req.app.locals.snapshot;
  const { from = available.first, to = available.latest, service, q = '' } = req.query;
  if (!validDate(from) || !validDate(to) || from > to) {
    return res.status(400).json({ error: 'Use YYYY-MM-DD dates with from <= to.' });
  }
  const name = typeof service === 'string' ? service.trim().toLowerCase() : null;
  if (service !== undefined && !services.includes(name)) {
    return res.status(400).json({ error: 'Choose one known service.', services });
  }
  if (typeof q !== 'string') return res.status(400).json({ error: 'Provide one search string.' });
  res.locals.filters = { service: name, from, to, q: q.trim().toLowerCase() };
  next();
}

export function getServices(req, res) {
  const { services, available } = req.app.locals.snapshot;
  res.json({ services, available });
}

export function getUsage(req, res) {
  res.json(usageReport(req.app.locals.snapshot, res.locals.filters));
}

export function getInsights(req, res) {
  res.json(weeklyInsights(req.app.locals.snapshot, res.locals.filters));
}
