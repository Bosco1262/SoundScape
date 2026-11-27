import { createHash } from 'node:crypto';
import type { Market, Track } from '@soundscape/contracts';
import { TrackModel } from '../../db/models';
import { mapTrack } from '../regions/geometry';

const fallbackArtwork = 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=480&q=80';

async function demoSearch(query: string): Promise<Track[]> {
  const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const entries = await TrackModel.find({ $or: [{ title: new RegExp(safe, 'i') }, { artist: new RegExp(safe, 'i') }] }).limit(12);
  return entries.map(mapTrack);
}

export async function searchTracks(query: string, market: Market): Promise<{ items: Track[]; mode: 'live' | 'demo' }> {
  if (query.trim().length < 2) return { items: [], mode: 'live' };
  const country = market === 'cn' ? 'CN' : 'US';
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=12&country=${country}`;
  return fetch(url, { signal: AbortSignal.timeout(6000), headers: { Accept: 'application/json' } })
    .then(async (response) => {
      if (!response.ok) throw new Error(`iTunes search returned ${response.status}`);
      const payload = await response.json() as { results?: any[] };
      const items = (payload.results ?? []).filter((item) => item.trackId && item.previewUrl).map((item): Track => ({
        id: createHash('sha256').update(`itunes:${item.trackId}`).digest('hex').slice(0, 32),
        title: String(item.trackName), artist: String(item.artistName), album: String(item.collectionName ?? ''),
        durationMs: Number(item.trackTimeMillis ?? 30000), isrc: item.isrc,
        artworkUrl: String(item.artworkUrl100 ?? fallbackArtwork).replace('100x100', '480x480'),
        providerRefs: [{
          provider: 'itunes', providerTrackId: String(item.trackId), previewUrl: String(item.previewUrl),
          deepLink: item.trackViewUrl, markets: [market], supportsSeek: false
        }]
      }));
      return { items, mode: 'live' as const };
    })
    .catch(async (error) => {
      console.error('Music catalog fallback:', error instanceof Error ? error.message : 'unknown error');
      return { items: await demoSearch(query), mode: 'demo' as const };
    });
}
