import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { bindingSchema, demoLoginSchema } from '@soundscape/contracts';
import { CandidateModel, RegionModel, TrackModel, VoteModel } from '../../db/models';
import { deleteAccount } from '../users/service';
import { env, isProduction } from '../../config/env';
import { asyncRoute } from '../../middleware/asyncRoute';
import { createDemoSession, destroySession, requireAuth } from '../../middleware/auth';
import { bindMusicAccount, listBindings } from '../provider-config/service';
import { HttpError } from '../../middleware/errors';
import { loginLocal, registerLocal } from './local';

export const authRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8',
  handler: (_request, response) => response.status(429).json({ code: 'RATE_LIMITED', message: '尝试次数过多，请稍后再试。' })
});
const sessionCookie = { httpOnly: true, sameSite: 'lax' as const, secure: isProduction, maxAge: 7 * 86400000, path: '/' };

authRouter.post('/auth/register', authLimiter, asyncRoute(async (request, response) => {
  const result = await registerLocal(request.body);
  response.cookie('soundscape_session', result.token, sessionCookie);
  response.status(201).json({ user: result.user });
}));

authRouter.post('/auth/login', authLimiter, asyncRoute(async (request, response) => {
  const result = await loginLocal(request.body);
  response.cookie('soundscape_session', result.token, sessionCookie);
  response.json({ user: result.user });
}));

authRouter.post('/auth/demo', asyncRoute(async (request, response) => {
  if (!env.DEMO_MODE) throw new HttpError(404, '演示登录未启用。', 'NOT_FOUND');
  const input = demoLoginSchema.parse(request.body);
  const result = await createDemoSession(input.displayName, input.admin);
  response.cookie('soundscape_session', result.token, {
    httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: 7 * 86400000, path: '/'
  });
  response.status(201).json({ user: result.user });
}));

authRouter.post('/auth/logout', asyncRoute(async (request, response) => {
  await destroySession(request.cookies?.soundscape_session);
  response.clearCookie('soundscape_session', { path: '/' });
  response.json({ ok: true });
}));

authRouter.get('/me', (request, response) => response.json({ user: request.user ?? null }));

authRouter.get('/me/bindings', requireAuth, asyncRoute(async (request, response) => {
  response.json({ items: await listBindings(request.user!.id) });
}));

authRouter.post('/me/bindings', requireAuth, asyncRoute(async (request, response) => {
  const input = bindingSchema.parse(request.body);
  response.status(201).json({ binding: await bindMusicAccount(request.user!, input.provider, input.accountLabel) });
}));

authRouter.delete('/me/bindings/:provider', requireAuth, asyncRoute(async (request, response) => {
  const { MusicBindingModel } = await import('../../db/models');
  await MusicBindingModel.updateOne({ userId: request.user!.id, provider: request.params.provider }, { status: 'revoked', preferred: false });
  response.json({ ok: true });
}));

authRouter.delete('/me', requireAuth, asyncRoute(async (request, response) => {
  await deleteAccount(request.user!);
  response.clearCookie('soundscape_session', { path: '/' });
  response.status(204).end();
}));

authRouter.get('/me/contributions', requireAuth, asyncRoute(async (request, response) => {
  const [proposals, votes] = await Promise.all([
    CandidateModel.find({ proposedBy: request.user!.id }).sort({ createdAt: -1 }).limit(50),
    VoteModel.find({ userId: request.user!.id }).sort({ updatedAt: -1 }).limit(50)
  ]);
  const candidateIds = votes.map((entry) => entry.candidateId);
  const [regions, tracks, votedCandidates] = await Promise.all([
    RegionModel.find({ _id: { $in: [...proposals.map((entry) => entry.regionId), ...votes.map((entry) => entry.regionId)] } }),
    TrackModel.find({ _id: { $in: proposals.map((entry) => entry.trackId) } }),
    CandidateModel.find({ _id: { $in: candidateIds } })
  ]);
  const votedTracks = await TrackModel.find({ _id: { $in: votedCandidates.map((entry) => entry.trackId) } });
  const regionMap = new Map(regions.map((entry) => [entry._id, entry.name]));
  const trackMap = new Map(tracks.map((entry) => [entry._id, entry.title]));
  const votedTrackMap = new Map([...votedCandidates].map((entry) => [entry._id, entry.trackId]));
  const votedTrackTitleMap = new Map(votedTracks.map((entry) => [entry._id, entry.title]));
  response.json({
    proposals: proposals.map((entry) => ({ id: entry._id, regionId: entry.regionId, regionName: regionMap.get(entry.regionId) ?? '未知区域', trackId: entry.trackId, trackTitle: trackMap.get(entry.trackId) ?? '未知歌曲', supportCount: entry.supportCount })),
    votes: votes.map((entry) => ({ regionId: entry.regionId, regionName: regionMap.get(entry.regionId) ?? '未知区域', candidateId: entry.candidateId, trackTitle: votedTrackTitleMap.get(votedTrackMap.get(entry.candidateId) ?? '') ?? '未知歌曲' }))
  });
}));
