import { Router } from 'express';
import { createCandidateSchema, createRegionSchema, marketSchema, voteSchema } from '@soundscape/contracts';
import { asyncRoute } from '../../middleware/asyncRoute';
import { requireAuth } from '../../middleware/auth';
import { createRegion, deleteRegion, getRegionDetail, listRegions, updateRegion } from './service';
import { submitRegionVersion } from './versions';
import { searchPoiBoundaries } from './boundary';
import { addCandidate } from '../candidates/service';
import { castVote, clearVote } from '../votes/service';
import { searchTracks } from '../tracks/service';

export const regionRouter = Router();

regionRouter.get('/regions', asyncRoute(async (request, response) => {
  const market = request.query.market ? marketSchema.parse(request.query.market) : undefined;
  response.json({ items: await listRegions(market, request.query.bbox as string | undefined) });
}));

regionRouter.get('/regions/boundaries/search', asyncRoute(async (request, response) => {
  const market = marketSchema.parse(request.query.market ?? 'global');
  response.json(await searchPoiBoundaries(String(request.query.q ?? '').slice(0, 120), market));
}));

regionRouter.get('/regions/:id', asyncRoute(async (request, response) => {
  response.json(await getRegionDetail(request.params.id, request.user?.id));
}));

regionRouter.post('/regions', requireAuth, asyncRoute(async (request, response) => {
  const input = createRegionSchema.parse(request.body);
  response.status(201).json(await createRegion(input, request.user!));
}));

regionRouter.patch('/regions/:id', requireAuth, asyncRoute(async (request, response) => {
  const input = createRegionSchema.parse(request.body);
  response.json(await updateRegion(request.params.id, input, request.user!));
}));

regionRouter.post('/regions/:id/versions', requireAuth, asyncRoute(async (request, response) => {
  const input = createRegionSchema.parse(request.body);
  response.status(202).json(await submitRegionVersion(request.params.id, input, request.user!));
}));

regionRouter.delete('/regions/:id', requireAuth, asyncRoute(async (request, response) => {
  await deleteRegion(request.params.id, request.user!);
  response.status(204).end();
}));

regionRouter.post('/candidates', requireAuth, asyncRoute(async (request, response) => {
  const input = createCandidateSchema.parse(request.body);
  response.status(201).json(await addCandidate(input, request.user!));
}));

regionRouter.post('/regions/:id/vote', requireAuth, asyncRoute(async (request, response) => {
  const input = voteSchema.parse(request.body);
  response.json(await castVote(request.params.id, input.candidateId, request.user!));
}));

regionRouter.delete('/regions/:id/vote', requireAuth, asyncRoute(async (request, response) => {
  response.json(await clearVote(request.params.id, request.user!));
}));

regionRouter.get('/tracks/search', asyncRoute(async (request, response) => {
  const query = String(request.query.q ?? '').slice(0, 100);
  const market = marketSchema.parse(request.query.market ?? 'global');
  response.json(await searchTracks(query, market));
}));
