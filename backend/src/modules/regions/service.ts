import { randomUUID } from 'node:crypto';
import type { CreateRegionInput, Market, RegionDetail, User } from '@soundscape/contracts';
import { CandidateModel, RegionModel, TrackModel, VoteModel } from '../../db/models';
import { HttpError } from '../../middleware/errors';
import { mapCandidate, mapRegion, recalculateRegion, toGeoShape, validateGeometry } from './geometry';

export async function listRegions(market?: Market, bbox?: string) {
  const filter: any = { status: 'active' };
  if (market) filter.market = market;
  if (bbox) {
    const values = bbox.split(',').map(Number);
    if (values.length !== 4 || values.some(Number.isNaN)) throw new HttpError(400, '地图视口格式无效。', 'INVALID_BBOX');
    const [west, south, east, north] = values;
    filter.geoShape = { $geoIntersects: { $geometry: { type: 'Polygon', coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] } } };
  }
  const entries = await RegionModel.find(filter).sort({ updatedAt: -1 }).limit(200);
  return entries.map(mapRegion);
}

export async function getRegionDetail(regionId: string, userId?: string): Promise<RegionDetail> {
  const region = await RegionModel.findById(regionId);
  if (!region || region.status === 'hidden') throw new HttpError(404, '区域不存在或已隐藏。', 'REGION_NOT_FOUND');
  const candidates = await CandidateModel.find({ regionId, status: 'active' }).sort({ supportCount: -1, proposedAt: 1, _id: 1 }).limit(200);
  const tracks = await TrackModel.find({ _id: { $in: candidates.map((candidate) => candidate.trackId) } });
  const trackMap = new Map(tracks.map((track) => [track._id, track]));
  const vote = userId ? await VoteModel.findOne({ regionId, userId }) : null;
  return {
    region: mapRegion(region),
    candidates: candidates.map((candidate) => mapCandidate(candidate, trackMap.get(candidate.trackId), vote?.candidateId === candidate._id))
  };
}

export async function createRegion(input: CreateRegionInput, user: User): Promise<RegionDetail> {
  const geometry = validateGeometry(input.geometry);
  const id = randomUUID();
  await RegionModel.create({
    _id: id, ...input, geometry, geoShape: toGeoShape(geometry), createdBy: user.id,
    version: 1, status: 'active', winningCandidateId: null, candidateCount: 0, totalVotes: 0
  });
  return getRegionDetail(id, user.id);
}

export async function updateRegion(regionId: string, input: CreateRegionInput, user: User): Promise<RegionDetail> {
  const region = await RegionModel.findById(regionId);
  if (!region) throw new HttpError(404, '区域不存在。', 'REGION_NOT_FOUND');
  if (region.createdBy !== user.id && user.role !== 'admin') throw new HttpError(403, '只有创建者或管理员可以修改区域。', 'FORBIDDEN');
  if (region.totalVotes > 0 && user.role !== 'admin') throw new HttpError(409, '已有投票的区域需要提交新版本并由管理员审核。', 'VERSION_REQUIRED');
  const geometry = validateGeometry(input.geometry);
  await RegionModel.updateOne({ _id: regionId }, { ...input, geometry, geoShape: toGeoShape(geometry), $inc: { version: 1 } });
  return getRegionDetail(regionId, user.id);
}

export async function deleteRegion(regionId: string, user: User): Promise<void> {
  const region = await RegionModel.findById(regionId);
  if (!region) throw new HttpError(404, '区域不存在。', 'REGION_NOT_FOUND');
  if (region.createdBy !== user.id && user.role !== 'admin') throw new HttpError(403, '没有删除此区域的权限。', 'FORBIDDEN');
  if (region.totalVotes > 0 && user.role !== 'admin') throw new HttpError(409, '已有投票的区域只能提交新版本。', 'VERSION_REQUIRED');
  await RegionModel.deleteOne({ _id: regionId });
  await CandidateModel.deleteMany({ regionId });
  await VoteModel.deleteMany({ regionId });
}

export async function refreshRegionCounters(regionId: string): Promise<void> {
  await recalculateRegion(regionId);
}
