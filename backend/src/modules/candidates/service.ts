import { randomUUID } from 'node:crypto';
import type { CreateCandidateInput, RegionDetail, User } from '@soundscape/contracts';
import { CandidateModel, RegionModel, TrackModel } from '../../db/models';
import { HttpError } from '../../middleware/errors';
import { recalculateRegion } from '../regions/geometry';
import { getRegionDetail } from '../regions/service';

export async function addCandidate(input: CreateCandidateInput, user: User): Promise<RegionDetail> {
  const region = await RegionModel.findById(input.regionId);
  if (!region || region.status !== 'active') throw new HttpError(404, '区域不存在或不可推荐歌曲。', 'REGION_NOT_FOUND');
  const { id: requestedId, ...trackInput } = input.track;
  let track = requestedId ? await TrackModel.findById(requestedId) : null;
  const ref = trackInput.providerRefs[0];
  if (!track && ref) track = await TrackModel.findOne({ 'providerRefs.provider': ref.provider, 'providerRefs.providerTrackId': ref.providerTrackId });
  if (!track && trackInput.isrc) track = await TrackModel.findOne({ isrc: trackInput.isrc });
  if (!track) track = await TrackModel.create({ _id: randomUUID(), ...trackInput });
  const existing = await CandidateModel.findOne({ regionId: input.regionId, trackId: track._id });
  if (existing) throw new HttpError(409, '这首歌曲已经是该区域的候选，请直接为它投票。', 'DUPLICATE_CANDIDATE');
  await CandidateModel.create({
    _id: randomUUID(), regionId: input.regionId, trackId: track._id,
    proposedBy: user.id, proposerName: user.displayName, supportCount: 0,
    proposedAt: new Date(), status: 'active'
  });
  await recalculateRegion(input.regionId);
  return getRegionDetail(input.regionId, user.id);
}
