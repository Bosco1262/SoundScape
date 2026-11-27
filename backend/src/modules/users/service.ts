import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import type { User } from '@soundscape/contracts';
import { AuditModel, CandidateModel, MusicBindingModel, ReportModel, SessionModel, UserModel, VoteModel } from '../../db/models';
import { recalculateRegion } from '../regions/geometry';
import { HttpError } from '../../middleware/errors';

export async function deleteAccount(user: User): Promise<void> {
  const session = await mongoose.startSession();
  const regionIds: string[] = [];
  await session.withTransaction(async () => {
    const votes = await VoteModel.find({ userId: user.id }).session(session);
    const decrements = new Map<string, number>();
    for (const vote of votes) {
      decrements.set(vote.candidateId, (decrements.get(vote.candidateId) ?? 0) + 1);
      if (!regionIds.includes(vote.regionId)) regionIds.push(vote.regionId);
    }
    for (const [candidateId, count] of decrements) {
      await CandidateModel.updateOne({ _id: candidateId }, { $inc: { supportCount: -count } }).session(session);
    }
    await VoteModel.deleteMany({ userId: user.id }).session(session);
    await MusicBindingModel.deleteMany({ userId: user.id }).session(session);
    await SessionModel.deleteMany({ userId: user.id }).session(session);
    await ReportModel.updateMany({ reporterId: user.id }, { reporterId: `deleted:${randomUUID()}` }).session(session);
    await CandidateModel.updateMany({ proposedBy: user.id }, { proposedBy: `deleted:${randomUUID()}`, proposerName: '已注销用户' }).session(session);
    await UserModel.deleteOne({ _id: user.id }).session(session);
    await AuditModel.create([{ _id: randomUUID(), actorId: `deleted:${user.id}`, action: 'account.deleted', targetId: user.id, detail: '用户主动注销；位置历史从未存储' }], { session });
  });
  await session.endSession();
  for (const regionId of regionIds) await recalculateRegion(regionId);
}

export async function listAdminUsers() {
  const entries = await UserModel.find().sort({ createdAt: -1 }).limit(200);
  return entries.map((entry) => ({ id: entry._id, displayName: entry.displayName, role: entry.role, status: entry.status, createdAt: entry.createdAt.toISOString() }));
}

export async function setUserStatus(id: string, status: 'active' | 'disabled', actor: User) {
  if (id === actor.id) throw new HttpError(409, '不能停用当前管理员账号。', 'SELF_DISABLE');
  await UserModel.updateOne({ _id: id }, { status });
  if (status === 'disabled') await SessionModel.deleteMany({ userId: id });
  await AuditModel.create({ _id: randomUUID(), actorId: actor.id, action: `user.${status}`, targetId: id, detail: '管理员状态变更' });
  return { ok: true };
}
