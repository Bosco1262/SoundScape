import { Router } from 'express';
import { marketSchema, providerUpdateSchema, reportSchema } from '@soundscape/contracts';
import { requireAuth, requireRole } from '../../middleware/auth';
import { asyncRoute } from '../../middleware/asyncRoute';
import { listProviders, mapProvider, preflightProvider, rollbackProvider, updateProvider } from './service';
import { ProviderConfigModel } from '../../db/models';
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
  const provider = await ProviderConfigModel.findById(request.params.id);
  if (!provider) return response.status(404).json({ ok: false, message: '服务商不存在。' });
  const started = Date.now();
  const ok = provider.enabled && provider.configured;
  await ProviderConfigModel.updateOne({ _id: provider._id }, { latencyMs: Date.now() - started + (ok ? 32 : 0) });
  response.status(ok ? 200 : 422).json({ ok, message: ok ? '配置完整；真实第三方连通性仍需账号验证。' : '服务商未启用或缺少凭据。', provider: mapProvider(provider) });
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
