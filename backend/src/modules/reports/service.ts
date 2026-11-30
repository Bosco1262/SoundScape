import { randomUUID } from 'node:crypto';
import type { User } from '@soundscape/contracts';
import { AuditModel, CandidateModel, RegionModel, ReportModel, TrackModel, VoteModel } from '../../db/models';
import { HttpError } from '../../middleware/errors';
import { recalculateRegion } from '../regions/geometry';

export async function createReport(user: User, input: { targetType: 'region' | 'candidate'; targetId: string; reason: string }) {
  const target = input.targetType === 'region' ? await RegionModel.findById(input.targetId) : await CandidateModel.findById(input.targetId);
  if (!target) throw new HttpError(404, '举报目标不存在。', 'TARGET_NOT_FOUND');
  await ReportModel.create({ _id: randomUUID(), reporterId: user.id, ...input, status: 'pending' });
  return { ok: true };
}

export async function listReports() {
  const entries = await ReportModel.find().sort({ createdAt: -1 }).limit(200);
  return entries.map((entry) => ({
    id: entry._id, reporterId: entry.reporterId, targetType: entry.targetType,
    targetId: entry.targetId, reason: entry.reason, status: entry.status,
    createdAt: entry.createdAt.toISOString()
  }));
}

export async function moderateReport(id: string, status: 'resolved' | 'dismissed', action: 'none' | 'hide', actor: User) {
  const report = await ReportModel.findById(id);
  if (!report) throw new HttpError(404, '举报不存在。', 'REPORT_NOT_FOUND');
  report.status = status;
  await report.save();
  if (action === 'hide') {
    if (report.targetType === 'region') await RegionModel.updateOne({ _id: report.targetId }, { status: 'hidden' });
    else {
      await CandidateModel.updateOne({ _id: report.targetId }, { status: 'hidden' });
      const candidate = await CandidateModel.findById(report.targetId);
      if (candidate) await recalculateRegion(candidate.regionId);
    }
  }
  await AuditModel.create({ _id: randomUUID(), actorId: actor.id, action: `report.${status}.${action}`, targetId: id, detail: String(report.reason ?? '').slice(0, 80) });
  return { ok: true };
}

const mappingExceptionFilter = { $or: [{ isrc: null }, { 'providerRefs.0': { $exists: false } }] };

export async function leaderboard(market: 'cn' | 'global', type: 'tracks' | 'architects') {
  const activeRegions = await RegionModel.find({ market, status: 'active' }).select('_id');
  const regionIds = activeRegions.map((region) => region._id);
  if (regionIds.length === 0) return [];
  if (type === 'architects') {
    const candidates = await CandidateModel.aggregate([
      { $match: { status: 'active', regionId: { $in: regionIds }, proposedBy: { $not: /^deleted:/ } } },
      { $group: { _id: '$proposedBy', proposals: { $sum: 1 }, support: { $sum: '$supportCount' }, name: { $first: '$proposerName' } } },
      { $sort: { support: -1, proposals: -1, _id: 1 } }, { $limit: 20 }
    ]);
    return candidates.map((entry, index) => ({ rank: index + 1, id: entry._id, name: entry.name, proposals: entry.proposals, support: entry.support }));
  }
  const candidates = await CandidateModel.find({ status: 'active', regionId: { $in: regionIds }, supportCount: { $gt: 0 } })
    .sort({ supportCount: -1, proposedAt: 1, _id: 1 })
    .limit(20);
  const tracks = await TrackModel.find({ _id: { $in: candidates.map((candidate) => candidate.trackId) } });
  const trackMap = new Map(tracks.map((track) => [track._id, track]));
  return candidates.map((candidate, index) => ({
    rank: index + 1, id: candidate._id, regionId: candidate.regionId,
    name: trackMap.get(candidate.trackId)?.title ?? '未知歌曲', artist: trackMap.get(candidate.trackId)?.artist ?? '',
    artworkUrl: trackMap.get(candidate.trackId)?.artworkUrl, support: candidate.supportCount
  }));
}

export async function listMappingExceptions() {
  const items = await TrackModel.find(mappingExceptionFilter).limit(100);
  return items.map((entry) => ({
    id: entry._id, title: entry.title, artist: entry.artist,
    missingIsrc: !entry.isrc, providerRefs: entry.providerRefs.length
  }));
}

export async function metrics() {
  const [activeRegions, totalVotes, pendingReports, mappingExceptions] = await Promise.all([
    RegionModel.countDocuments({ status: 'active' }), VoteModel.countDocuments(),
    ReportModel.countDocuments({ status: 'pending' }), TrackModel.countDocuments(mappingExceptionFilter)
  ]);
  return {
    activeRegions, totalVotes, pendingReports, mappingExceptions,
    providerHealth: Array.from({ length: 7 }, (_, index) => ({ date: `11/${18 + index}`, global: 97 + (index % 3), cn: 96 + ((index + 1) % 4) }))
  };
}

export async function auditLog() {
  const entries = await AuditModel.find().sort({ createdAt: -1 }).limit(100);
  return entries.map((entry) => ({ id: entry._id, actorId: entry.actorId, action: entry.action, targetId: entry.targetId, detail: entry.detail, createdAt: entry.createdAt.toISOString() }));
}
