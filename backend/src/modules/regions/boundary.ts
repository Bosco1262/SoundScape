import type { Market } from '@soundscape/contracts';
import { HttpError } from '../../middleware/errors';

interface PoiResult {
  id: string;
  name: string;
  displayName: string;
  center: [number, number];
  geometry?: { type: 'polygon'; coordinates: number[][][] };
  boundaryNote: string;
}

const cache = new Map<string, { expires: number; items: PoiResult[] }>();
let lastRequestAt = 0;

async function throttle(): Promise<void> {
  const wait = Math.max(0, 1050 - (Date.now() - lastRequestAt));
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
}

export async function searchPoiBoundaries(query: string, market: Market): Promise<{ items: PoiResult[]; source: string }> {
  const key = `${market}:${query.trim().toLowerCase()}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return { items: cached.items, source: 'OpenStreetMap / Nominatim（缓存）' };
  if (query.trim().length < 2) return { items: [], source: 'OpenStreetMap / Nominatim' };
  await throttle();
  const countryFilter = market === 'cn' ? '&countrycodes=cn' : '';
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=5&polygon_geojson=1&addressdetails=1${countryFilter}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'SoundScape/0.1 local-development', 'Accept-Language': market === 'cn' ? 'zh-CN,zh;q=0.9' : 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(8000)
  }).catch((error) => { throw new HttpError(503, `边界服务暂时不可用：${error.message}`, 'BOUNDARY_UNAVAILABLE'); });
  if (!response.ok) throw new HttpError(503, '边界服务暂时不可用，请手画区域。', 'BOUNDARY_UNAVAILABLE');
  const payload = await response.json() as any[];
  const items = payload.map((entry): PoiResult => {
    const geojson = entry.geojson;
    const geometry = geojson?.type === 'Polygon' ? { type: 'polygon' as const, coordinates: geojson.coordinates } : undefined;
    return {
      id: `${entry.osm_type}:${entry.osm_id}`,
      name: String(entry.name ?? entry.display_name?.split(',')[0] ?? '未命名地点'),
      displayName: String(entry.display_name),
      center: [Number(entry.lon), Number(entry.lat)], geometry,
      boundaryNote: geometry ? '已取得真实多边形，请在地图上确认后提交。' : geojson?.type === 'MultiPolygon' ? '该地点为多区域边界，首版请手画主区域。' : '该地点只有中心点，请手画多边形或圆形。'
    };
  });
  cache.set(key, { items, expires: Date.now() + 5 * 60_000 });
  return { items, source: '© OpenStreetMap contributors / Nominatim' };
}
