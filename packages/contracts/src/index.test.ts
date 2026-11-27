import { describe, expect, it } from 'vitest';
import { createRegionSchema, regionGeometrySchema } from './index';

describe('region contracts', () => {
  it('accepts closed polygons and circles', () => {
    expect(regionGeometrySchema.safeParse({
      type: 'polygon',
      coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]]
    }).success).toBe(true);
    expect(regionGeometrySchema.safeParse({
      type: 'circle', center: [120, 30], radius: 500
    }).success).toBe(true);
  });

  it('rejects short names and invalid radii', () => {
    expect(createRegionSchema.safeParse({
      name: 'A', city: '杭州', market: 'cn', description: '12345678', source: 'manual',
      geometry: { type: 'circle', center: [120, 30], radius: 5 }
    }).success).toBe(false);
  });
});
