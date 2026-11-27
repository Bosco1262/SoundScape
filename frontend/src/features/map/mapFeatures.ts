import type { Region, RegionGeometry } from '@soundscape/contracts';
import { regionCenter } from '../location/geo';

export function geometryToGeoJson(geometry: RegionGeometry) {
  if (geometry.type === 'polygon') return { type: 'Polygon' as const, coordinates: geometry.coordinates };
  const [lng, lat] = geometry.center;
  const latDelta = geometry.radius / 111_320;
  const lngDelta = geometry.radius / (111_320 * Math.max(Math.cos(lat * Math.PI / 180), 0.01));
  const ring = Array.from({ length: 49 }, (_, index) => {
    const angle = (index % 48) * Math.PI / 24;
    return [lng + lngDelta * Math.cos(angle), lat + latDelta * Math.sin(angle)];
  });
  return { type: 'Polygon' as const, coordinates: [ring] };
}

export function regionsToFeatureCollection(regions: Region[]) {
  return {
    type: 'FeatureCollection' as const,
    features: regions.map((region) => ({
      type: 'Feature' as const,
      id: region.id,
      geometry: geometryToGeoJson(region.geometry),
      properties: { id: region.id, name: region.name, votes: region.totalVotes }
    }))
  };
}

export function markerPosition(region: Region): [number, number] {
  return regionCenter(region.geometry);
}
