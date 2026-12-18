import { Router } from 'express';
import { getServices, getUsage, getInsights, parseFilters } from '../controllers/usageController.js';

export const usageRoutes = Router();
usageRoutes.get('/services', getServices);
usageRoutes.get('/usage', parseFilters, getUsage);
usageRoutes.get('/insights', parseFilters, getInsights);
