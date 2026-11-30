import { area, kinks, polygon } from '@turf/turf';
import { regionGeometrySchema, type Candidate, type Region, type RegionGeometry, type Track } from '@soundscape/contracts';
import type { ClientSession } from 'mongoose';
import { HttpError } from '../../middleware/errors';
import { CandidateModel, RegionModel, VoteModel } from '../../db/models';

export function validateGeometry(input: RegionGeometry): RegionGeometry {
  const geometry = regionGeometrySchema.parse(input);
  if (geometry.type === 'circle') return geometry;
  let totalVertices = 0;
  for (const ring of geometry.coordinates) {
    const first = ring[0]!;
    const last = ring[ring.length - 1]!;
    if (first[0] !== last[0] || first[1] !== last[1]) throw new HttpError(400, '多边形必须闭合。', 'UNCLOSED_POLYGON');
    totalVertices += ring.length - 1;
  }
  if (totalVertices > 200) throw new HttpError(400, '多边形最多支持 200 个顶点。', 'GEOMETRY_TOO_COMPLEX');
  const shape = polygon(geometry.coordinates);
  if (kinks(shape).features.length > 0) throw new HttpError(400, '多边形存在自交，请调整节点。', 'SELF_INTERSECTION');
  if (area(shape) < 20 || area(shape) > 100_000_000) throw new HttpError(400, '区域面积须介于 20 平方米与 100 平方公里之间。', 'INVALID_AREA');
  return geometry;
}

export function toGeoShape(geometry: RegionGeometry) {
  if (geometry.type === 'polygon') return { type: 'Polygon', coordinates: geometry.coordinates };
  const [lng, lat] = geometry.center;
  const latDelta = geometry.radius / 111_320;
  const lngDelta = geometry.radius / (111_320 * Math.max(Math.cos(lat * Math.PI / 180), 0.01));
  const ring = Array.from({ length: 49 }, (_, index) => {
    const angle = (index % 48) * Math.PI / 24;
    return [lng + lngDelta * Math.cos(angle), lat + latDelta * Math.sin(angle)];
  });
  return { type: 'Polygon', coordinates: [ring] };
}

export function mapRegion(entry: any): Region {
  return {
    id: entry._id, name: entry.name, city: entry.city, market: entry.market,
    description: entry.description, geometry: entry.geometry, source: entry.source,
    version: entry.version, status: entry.status, createdBy: entry.createdBy,
    winningCandidateId: entry.winningCandidateId ?? null,
    candidateCount: entry.candidateCount ?? 0, totalVotes: entry.totalVotes ?? 0,
    updatedAt: new Date(entry.updatedAt).toISOString()
  };
}

export function mapTrack(entry: any): Track {
  return {
    id: entry._id, title: entry.title, artist: entry.artist, album: entry.album ?? '',
    durationMs: entry.durationMs, isrc: entry.isrc, artworkUrl: entry.artworkUrl,
    providerRefs: entry.providerRefs.map((ref: any) => ({
      provider: ref.provider, providerTrackId: ref.providerTrackId,
      previewUrl: ref.previewUrl, deepLink: ref.deepLink, markets: ref.markets,
      supportsSeek: ref.supportsSeek ?? false
    }))
  };
}

export function mapCandidate(entry: any, track: any, selected = false): Candidate {
  return {
    id: entry._id, regionId: entry.regionId, track: mapTrack(track),
    proposedBy: entry.proposedBy, proposerName: entry.proposerName,
    supportCount: entry.supportCount, proposedAt: new Date(entry.proposedAt).toISOString(),
    status: entry.status, selectedByMe: selected
  };
}

export async function recalculateRegion(regionId: string, session?: ClientSession): Promise<void> {
  const candidates = await CandidateModel.find({ regionId, status: 'active' }).sort({ supportCount: -1, proposedAt: 1, _id: 1 }).session(session ?? null);
  const totalVotes = await VoteModel.countDocuments({ regionId }).session(session ?? null);
  const winner = candidates.find((candidate) => candidate.supportCount > 0);
  await RegionModel.updateOne({ _id: regionId }, {
    winningCandidateId: winner?._id ?? null,
    candidateCount: candidates.length,
    totalVotes
  }).session(session ?? null);
}
