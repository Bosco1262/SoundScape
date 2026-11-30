import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import type { RegionDetail, User } from '@soundscape/contracts';
import { CandidateModel, RegionModel, VoteModel } from '../../db/models';
import { HttpError } from '../../middleware/errors';
import { recalculateRegion } from '../regions/geometry';
import { getRegionDetail } from '../regions/service';

export async function castVote(regionId: string, candidateId: string, user: User): Promise<RegionDetail> {
  const session = await mongoose.startSession();
  await session.withTransaction(async () => {
    const [region, candidate] = await Promise.all([
      RegionModel.findById(regionId).session(session),
      CandidateModel.findOne({ _id: candidateId, regionId, status: 'active' }).session(session)
    ]);
    if (!region || region.status !== 'active') throw new HttpError(404, '区域不可投票。', 'REGION_NOT_FOUND');
    if (!candidate) throw new HttpError(404, '候选歌曲不存在。', 'CANDIDATE_NOT_FOUND');
    const existing = await VoteModel.findOne({ userId: user.id, regionId }).session(session);
    if (existing?.candidateId === candidateId) return;
    if (existing) {
      await CandidateModel.updateOne({ _id: existing.candidateId }, { $inc: { supportCount: -1 } }).session(session);
      existing.candidateId = candidateId;
      await existing.save({ session });
    } else {
      await VoteModel.create([{ _id: randomUUID(), userId: user.id, regionId, candidateId }], { session });
    }
    await CandidateModel.updateOne({ _id: candidateId }, { $inc: { supportCount: 1 } }).session(session);
    await recalculateRegion(regionId, session);
  });
  await session.endSession();
  return getRegionDetail(regionId, user.id);
}

export async function clearVote(regionId: string, user: User): Promise<RegionDetail> {
  const session = await mongoose.startSession();
  await session.withTransaction(async () => {
    const existing = await VoteModel.findOneAndDelete({ userId: user.id, regionId }).session(session);
    if (existing) {
      await CandidateModel.updateOne({ _id: existing.candidateId }, { $inc: { supportCount: -1 } }).session(session);
      await recalculateRegion(regionId, session);
    }
  });
  await session.endSession();
  return getRegionDetail(regionId, user.id);
}

export async function reconcileVotes(regionId: string): Promise<{ before: number; after: number }> {
  const region = await RegionModel.findById(regionId);
  if (!region) throw new HttpError(404, '区域不存在。', 'REGION_NOT_FOUND');
  const candidates = await CandidateModel.find({ regionId });
  let before = 0;
  let after = 0;
  for (const candidate of candidates) {
    before += candidate.supportCount;
    const count = await VoteModel.countDocuments({ candidateId: candidate._id });
    after += count;
    if (count !== candidate.supportCount) await CandidateModel.updateOne({ _id: candidate._id }, { supportCount: count });
  }
  await recalculateRegion(regionId);
  return { before, after };
}

export async function reconcileAllRegions(): Promise<{ regions: number; fixed: number }> {
  const regions = await RegionModel.find({ status: { $ne: 'hidden' } }).select('_id');
  let fixed = 0;
  for (const region of regions) {
    const result = await reconcileVotes(String(region._id));
    if (result.before !== result.after) fixed += 1;
  }
  return { regions: regions.length, fixed };
}
