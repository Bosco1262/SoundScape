import { Router } from 'express';
import { marketSchema, providerUpdateSchema, reportSchema } from '@soundscape/contracts';
import { requireAuth, requireRole } from '../../middleware/auth';
import { asyncRoute } from '../../middleware/asyncRoute';
import { listProviders, preflightProvider, rollbackProvider, testProvider, updateProvider } from './service';
import { createReport, leaderboard } from '../reports/service';
import { reconcileVotes } from '../votes/service';

export const providerRouter = Router();

providerRouter.get('/providers', asyncRoute(async (request, response) => {
  const market = request.query.market ? marketSchema.parse(request.query.market) : undefined;
  response.json({ items: await listProviders(market) });
}));

providerRouter.patch('/admin/providers/:id', requireRole('admin'), asyncRoute(async (request, response) => {
  const input = providerUpdateSchema.parse(request.body);
  response.json({ provider: await updateProvider(request.params.id, input, request.user!) });
}));

providerRouter.get('/admin/providers/:id/preflight', requireRole('admin'), asyncRoute(async (request, response) => {
  response.json(await preflightProvider(request.params.id));
}));

providerRouter.post('/admin/providers/:id/rollback', requireRole('admin'), asyncRoute(async (request, response) => {
  response.json({ provider: await rollbackProvider(request.params.id, request.user!) });
}));

providerRouter.post('/admin/providers/:id/test', requireRole('admin'), asyncRoute(async (request, response) => {
  const result = await testProvider(request.params.id);
  response.status(result.ok ? 200 : 422).json(result);
}));

providerRouter.post('/reports', requireAuth, asyncRoute(async (request, response) => {
  response.status(201).json(await createReport(request.user!, reportSchema.parse(request.body)));
}));

providerRouter.get('/leaderboards', asyncRoute(async (request, response) => {
  const market = marketSchema.parse(request.query.market ?? 'global');
  const type = request.query.type === 'architects' ? 'architects' : 'tracks';
  response.json({ items: await leaderboard(market, type) });
}));

providerRouter.post('/admin/regions/:id/reconcile', requireRole('admin'), asyncRoute(async (request, response) => {
  response.json(await reconcileVotes(request.params.id));
}));
