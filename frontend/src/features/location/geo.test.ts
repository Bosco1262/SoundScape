import { describe, expect, it } from 'vitest';
import { containsPosition, regionCenter, selectNearestRegion, selectOverlapRegion, type RegionMatch } from './geo';
import { gcj02ToWgs84, wgs84ToGcj02 } from '../map/coordinates';
import type { Region } from '@soundscape/contracts';

const region = (id: string, totalVotes = 0): Region => ({
  id, name: id, city: '杭州', market: 'cn', description: '测试区域', version: 1,
  source: 'demo', status: 'active', createdBy: 'test', winningCandidateId: null,
  candidateCount: 0, totalVotes, updatedAt: new Date(0).toISOString(),
  geometry: { type: 'circle', center: [120, 30], radius: 500 }
});

describe('location PoC', () => {
  it('checks circles and polygons', () => {
    expect(containsPosition({ type: 'circle', center: [120, 30], radius: 500 }, [120.001, 30])).toBe(true);
    expect(containsPosition({ type: 'circle', center: [120, 30], radius: 500 }, [121, 30])).toBe(false);
    expect(containsPosition({ type: 'polygon', coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] }, [1, 1])).toBe(true);
    expect(containsPosition({ type: 'polygon', coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] }, [3, 1])).toBe(false);
  });

  it('derives circle and polygon centers', () => {
    expect(regionCenter({ type: 'circle', center: [120, 30], radius: 500 })).toEqual([120, 30]);
    const center = regionCenter({ type: 'polygon', coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] });
    expect(center[0]).toBeCloseTo(1, 5);
    expect(center[1]).toBeCloseTo(1, 5);
  });

  it('selects overlap strategies deterministically', () => {
    const matches: RegionMatch[] = [
      { region: region('a', 4), enteredAt: 2 },
      { region: region('b', 4), enteredAt: 2 }
    ];
    expect(selectOverlapRegion([], 'hottest')).toBeNull();
    expect(selectOverlapRegion(matches, 'hottest')?.region.id).toBe('a');
    expect(selectOverlapRegion(matches, 'latest_entry')?.region.id).toBe('a');
    expect(selectOverlapRegion(matches, 'keep_current', 'a')?.region.id).toBe('a');
    expect(selectOverlapRegion(matches, 'keep_current', 'missing')?.region.id).toBe('a');
    expect(selectNearestRegion(matches, [120, 30])?.region.id).toBe('a');
    expect(selectNearestRegion([], [120, 30])).toBeNull();
    const nearer: RegionMatch[] = [
      { region: { ...region('far'), geometry: { type: 'circle', center: [121, 30], radius: 500 } }, enteredAt: 1 },
      { region: region('near'), enteredAt: 2 }
    ];
    expect(selectNearestRegion(nearer, [120, 30])?.region.id).toBe('near');
  });

  it('round-trips China coordinates and preserves overseas coordinates', () => {
    const wgs: [number, number] = [120.155, 30.274];
    const gcj = wgs84ToGcj02(wgs);
    const restored = gcj02ToWgs84(gcj);
    expect(Math.abs(restored[0] - wgs[0])).toBeLessThan(0.000001);
    expect(wgs84ToGcj02([-73.98, 40.75])).toEqual([-73.98, 40.75]);
  });
});
