import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../../middleware/auth';
import { asyncRoute } from '../../middleware/asyncRoute';
import { auditLog, listReports, metrics, moderateReport } from './service';
import { listRegionVersions, reviewRegionVersion } from '../regions/versions';
import { listAdminUsers, setUserStatus } from '../users/service';
import { TrackModel } from '../../db/models';

export const adminRouter = Router();
adminRouter.use(requireRole('admin', 'moderator'));

adminRouter.get('/metrics', asyncRoute(async (_request, response) => response.json(await metrics())));
adminRouter.get('/reports', asyncRoute(async (_request, response) => response.json({ items: await listReports() })));
adminRouter.get('/audit', requireRole('admin'), asyncRoute(async (_request, response) => response.json({ items: await auditLog() })));
adminRouter.get('/region-versions', asyncRoute(async (_request, response) => response.json({ items: await listRegionVersions() })));
adminRouter.patch('/region-versions/:id', asyncRoute(async (request, response) => {
  const input = z.object({ approved: z.boolean(), reason: z.string().trim().min(2).max(300) }).parse(request.body);
  response.json(await reviewRegionVersion(request.params.id, input.approved, input.reason, request.user!));
}));
adminRouter.patch('/reports/:id', asyncRoute(async (request, response) => {
  const input = z.object({ status: z.enum(['resolved', 'dismissed']), action: z.enum(['none', 'hide']).default('none') }).parse(request.body);
  response.json(await moderateReport(request.params.id, input.status, input.action, request.user!));
}));
adminRouter.get('/users', requireRole('admin'), asyncRoute(async (_request, response) => response.json({ items: await listAdminUsers() })));
adminRouter.patch('/users/:id/status', requireRole('admin'), asyncRoute(async (request, response) => {
  const input = z.object({ status: z.enum(['active', 'disabled']) }).parse(request.body);
  response.json(await setUserStatus(request.params.id, input.status, request.user!));
}));
adminRouter.get('/mapping-exceptions', asyncRoute(async (_request, response) => {
  const items = await TrackModel.find({ $or: [{ isrc: null }, { 'providerRefs.0': { $exists: false } }] }).limit(100);
  response.json({ items: items.map((entry) => ({ id: entry._id, title: entry.title, artist: entry.artist, missingIsrc: !entry.isrc, providerRefs: entry.providerRefs.length })) });
}));
