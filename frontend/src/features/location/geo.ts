import { booleanPointInPolygon, centroid, distance, point, polygon } from '@turf/turf';
import type { OverlapStrategy, Position, Region, RegionGeometry } from '@soundscape/contracts';

export function regionCenter(geometry: RegionGeometry): Position {
  if (geometry.type === 'circle') return geometry.center;
  const center = centroid(polygon(geometry.coordinates)).geometry.coordinates;
  return [center[0]!, center[1]!];
}

export function containsPosition(geometry: RegionGeometry, position: Position): boolean {
  if (geometry.type === 'circle') {
    return distance(point(geometry.center), point(position), { units: 'meters' }) <= geometry.radius;
  }
  return booleanPointInPolygon(point(position), polygon(geometry.coordinates));
}

export interface RegionMatch {
  region: Region;
  enteredAt: number;
}

export function selectOverlapRegion(
  matches: RegionMatch[],
  strategy: Exclude<OverlapStrategy, 'manual'>,
  currentRegionId?: string
): RegionMatch | null {
  if (matches.length === 0) return null;
  if (strategy === 'keep_current') {
    const current = matches.find((match) => match.region.id === currentRegionId);
    if (current) return current;
  }
  return [...matches].sort((left, right) => {
    if (strategy === 'hottest') return right.region.totalVotes - left.region.totalVotes || left.region.id.localeCompare(right.region.id);
    if (strategy === 'latest_entry') return right.enteredAt - left.enteredAt || left.region.id.localeCompare(right.region.id);
    return left.region.id.localeCompare(right.region.id);
  })[0]!;
}

export function selectNearestRegion(matches: RegionMatch[], position: Position): RegionMatch | null {
  return [...matches].sort((left, right) => {
    const leftDistance = distance(point(regionCenter(left.region.geometry)), point(position));
    const rightDistance = distance(point(regionCenter(right.region.geometry)), point(position));
    return leftDistance - rightDistance || left.region.id.localeCompare(right.region.id);
  })[0] ?? null;
}
