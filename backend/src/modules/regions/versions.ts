import { randomUUID } from 'node:crypto';
import type { CreateRegionInput, User } from '@soundscape/contracts';
import { RegionModel } from '../../db/models';
import { RegionVersionModel } from '../../db/versionModel';
import { HttpError } from '../../middleware/errors';
import { toGeoShape, validateGeometry } from './geometry';
import { AuditModel } from '../../db/models';

export async function submitRegionVersion(regionId: string, input: CreateRegionInput, user: User) {
  const region = await RegionModel.findById(regionId);
  if (!region) throw new HttpError(404, '区域不存在。', 'REGION_NOT_FOUND');
  if (region.createdBy !== user.id && user.role !== 'admin') throw new HttpError(403, '只有创建者可以提交新版本。', 'FORBIDDEN');
  validateGeometry(input.geometry);
  const existing = await RegionVersionModel.findOne({ regionId, proposedBy: user.id, status: 'pending' });
  if (existing) throw new HttpError(409, '你已有一个待审核版本，请勿重复提交。', 'VERSION_PENDING');
  const version = await RegionVersionModel.create({ _id: randomUUID(), regionId, payload: input, proposedBy: user.id, status: 'pending' });
  return { id: version._id, status: version.status, regionId };
}

export async function listRegionVersions() {
  const entries = await RegionVersionModel.find().sort({ createdAt: -1 }).limit(100);
  return entries.map((entry) => ({
    id: entry._id, regionId: entry.regionId, payload: entry.payload,
    proposedBy: entry.proposedBy, status: entry.status, reviewReason: entry.reviewReason,
    createdAt: entry.createdAt.toISOString()
  }));
}

export async function reviewRegionVersion(id: string, approved: boolean, reason: string, reviewer: User) {
  const version = await RegionVersionModel.findById(id);
  if (!version || version.status !== 'pending') throw new HttpError(404, '待审核版本不存在。', 'VERSION_NOT_FOUND');
  if (approved) {
    const payload = version.payload as CreateRegionInput;
    const geometry = validateGeometry(payload.geometry);
    const updated = await RegionModel.updateOne({ _id: version.regionId }, { ...payload, geometry, geoShape: toGeoShape(geometry), $inc: { version: 1 } });
    if (!updated.matchedCount) throw new HttpError(404, '原区域不存在。', 'REGION_NOT_FOUND');
  }
  version.status = approved ? 'approved' : 'rejected';
  version.reviewReason = reason;
  version.reviewedBy = reviewer.id;
  await version.save();
  await AuditModel.create({ _id: randomUUID(), actorId: reviewer.id, action: approved ? 'region.version.approved' : 'region.version.rejected', targetId: id, detail: reason.slice(0, 120) });
  return { id, status: version.status };
}
