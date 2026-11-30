import { env, isProduction } from '../config/env';
import { CandidateModel, ProviderConfigModel, RegionModel, TrackModel, UserModel, VoteModel } from './models';
import { toGeoShape } from '../modules/regions/geometry';

const artwork = (file: string) => `/artwork/${file}`;
const preview = (index: number) => `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${index}.mp3`;

const tracks = [
  ['7a2d3d1c-24e8-4e0e-9a7b-000000000001', 'Hudson Afterglow', 'Night Lines', 'City Reveries', 1, 'night-lines.svg'],
  ['7a2d3d1c-24e8-4e0e-9a7b-000000000002', 'Glasshouse Morning', 'The Botanists', 'Green Cities', 2, 'the-botanists.svg'],
  ['7a2d3d1c-24e8-4e0e-9a7b-000000000003', '西湖夜航', '岸线电台', '湖光采样', 3, 'westlake-night.svg'],
  ['7a2d3d1c-24e8-4e0e-9a7b-000000000004', '雨打青石', '临江漫步', '江南声页', 4, 'rain-stone.svg'],
  ['7a2d3d1c-24e8-4e0e-9a7b-000000000005', '玉林晚风', '街角唱机', '成都夜行', 5, 'yulin-evening.svg'],
  ['7a2d3d1c-24e8-4e0e-9a7b-000000000006', '二环之外', '低频漫游', '城市边缘', 6, 'ring-road.svg']
] as const;

export async function seedDatabase(): Promise<void> {
  if (await RegionModel.countDocuments()) return;
  await UserModel.insertMany([
    ['seed-aya', 'Aya', '#22D3EE'], ['seed-li', '林川', '#8B5CF6'],
    ['seed-mori', 'Mori', '#B7F34A'], ['seed-zhou', '周雨', '#FB7185'], ['seed-noa', 'Noa', '#FBBF24']
  ].map(([id, displayName, avatarColor]) => ({ _id: id, displayName, avatarColor })));
  await TrackModel.insertMany(tracks.map(([id, title, artist, album, index, image]) => ({
    _id: id, title, artist, album, durationMs: 372000, artworkUrl: artwork(image),
    providerRefs: [{ provider: 'demo', providerTrackId: String(index), previewUrl: preview(index), markets: ['cn', 'global'], supportsSeek: true }]
  })));

  const regions = [
    { _id: 'central-park', name: 'Central Park · Night Loop', city: 'New York', market: 'global', description: '由夜跑者与城市漫步者共同维护的公园配乐。', source: 'demo', createdBy: 'seed-aya', geometry: { type: 'polygon', coordinates: [[[-73.9817, 40.7684], [-73.9582, 40.8005], [-73.9497, 40.7969], [-73.9731, 40.7645], [-73.9817, 40.7684]]] } },
    { _id: 'brooklyn-garden', name: 'Brooklyn Botanic Garden', city: 'New York', market: 'global', description: '温室与树影之间，留给清晨的一张共同唱片。', source: 'demo', createdBy: 'seed-mori', geometry: { type: 'circle', center: [-73.9625, 40.6694], radius: 300 } },
    { _id: 'westlake-promenade', name: '西湖 · 湖滨步道', city: '杭州', market: 'cn', description: '湖面、晚风与步行街灯共同组成的社区声景。', source: 'demo', createdBy: 'seed-li', geometry: { type: 'polygon', coordinates: [[[120.1585, 30.252], [120.163, 30.2525], [120.165, 30.261], [120.158, 30.262], [120.1585, 30.252]]] } },
    { _id: 'yulin-streets', name: '成都 · 玉林街区', city: '成都', market: 'cn', description: '在小酒馆与梧桐树之间，收集街区共同的晚风。', source: 'demo', createdBy: 'seed-zhou', geometry: { type: 'circle', center: [104.055, 30.622], radius: 500 } }
  ];
  await RegionModel.insertMany(regions.map((region) => ({ ...region, geoShape: toGeoShape(region.geometry as any) })));

  const candidates = [
    ['candidate-hudson', 'central-park', tracks[0][0], 'seed-aya', 'Aya', 3, '2026-01-01'],
    ['candidate-glasshouse', 'central-park', tracks[1][0], 'seed-mori', 'Mori', 2, '2026-01-02'],
    ['candidate-garden', 'brooklyn-garden', tracks[1][0], 'seed-noa', 'Noa', 2, '2026-01-03'],
    ['candidate-westlake', 'westlake-promenade', tracks[2][0], 'seed-li', '林川', 4, '2026-01-04'],
    ['candidate-rain', 'westlake-promenade', tracks[3][0], 'seed-zhou', '周雨', 2, '2026-01-05'],
    ['candidate-yulin', 'yulin-streets', tracks[4][0], 'seed-zhou', '周雨', 3, '2026-01-06'],
    ['candidate-ringroad', 'yulin-streets', tracks[5][0], 'seed-li', '林川', 1, '2026-01-07']
  ] as const;
  await CandidateModel.insertMany(candidates.map(([id, regionId, trackId, userId, name, votes, date]) => ({ _id: id, regionId, trackId, proposedBy: userId, proposerName: name, supportCount: votes, proposedAt: new Date(date) })));
  const votes = candidates.flatMap(([id, regionId, , , , count]) => Array.from({ length: count }, (_, index) => ({
    _id: `vote-${id}-${index}`, userId: `${id}-voter-${index}`, regionId, candidateId: id
  })));
  await VoteModel.insertMany(votes);
  for (const region of regions) {
    const entries = candidates.filter((entry) => entry[1] === region._id);
    const winner = [...entries].sort((a, b) => b[5] - a[5] || a[6].localeCompare(b[6]))[0]!;
    await RegionModel.updateOne({ _id: region._id }, { candidateCount: entries.length, totalVotes: entries.reduce((sum, entry) => sum + entry[5], 0), winningCandidateId: winner[0] });
  }
  await seedProviders();
}

async function seedProviders(): Promise<void> {
  const globalMapDefault = !env.MAPTILER_API_KEY;
  const cnMapDefault = !env.AMAP_WEB_KEY;
  const allowMock = !isProduction || env.DEMO_MODE;
  await ProviderConfigModel.insertMany([
    { _id: 'carto-demo', name: 'CARTO Dark · 演示底图', kind: 'map', markets: ['global', 'cn'], status: 'mock', enabled: allowMock, isDefault: !isProduction && (globalMapDefault || cnMapDefault), priority: 90, capabilities: ['render'], usagePercent: 0, configured: true, message: '仅用于本地演示，生产请配置正式地图服务。' },
    { _id: 'maptiler-global', name: 'MapTiler', kind: 'map', markets: ['global'], status: env.MAPTILER_API_KEY ? 'experimental' : 'not_connected', enabled: true, isDefault: !globalMapDefault, priority: 10, capabilities: ['render', 'geocode'], usagePercent: env.MAPTILER_API_KEY ? 18 : 0, configured: Boolean(env.MAPTILER_API_KEY), message: '海外默认地图，免费额度按账号复核。' },
    { _id: 'mapbox-global', name: 'Mapbox', kind: 'map', markets: ['global'], status: env.MAPBOX_ACCESS_TOKEN ? 'experimental' : 'not_connected', enabled: true, isDefault: false, priority: 20, capabilities: ['render', 'geocode'], usagePercent: env.MAPBOX_ACCESS_TOKEN ? 7 : 0, configured: Boolean(env.MAPBOX_ACCESS_TOKEN), message: '海外备选地图与地理编码。' },
    { _id: 'amap-cn', name: '高德地图', kind: 'map', markets: ['cn'], status: env.AMAP_WEB_KEY ? 'experimental' : 'not_connected', enabled: true, isDefault: !cnMapDefault, priority: 10, capabilities: ['render', 'geocode', 'gcj02'], usagePercent: env.AMAP_WEB_KEY ? 11 : 0, configured: Boolean(env.AMAP_WEB_KEY), message: '中国大陆地图，需正式 Web Key 与安全密钥。' },
    { _id: 'itunes-preview', name: 'Apple Search Preview', kind: 'music', markets: ['global', 'cn'], status: 'experimental', enabled: true, isDefault: true, priority: 10, capabilities: ['catalog', 'preview'], usagePercent: 22, configured: true, message: '目录和试听可用性由运行时验证。' },
    { _id: 'demo-full', name: 'Mock Continuation', kind: 'music', markets: ['global', 'cn'], status: 'mock', enabled: allowMock, isDefault: !isProduction, priority: 90, capabilities: ['preview', 'full', 'seek', 'oauth'], configured: true, message: '演示绑定与续播，不连接真实音乐账号。' },
    { _id: 'spotify-global', name: 'Spotify', kind: 'music', markets: ['global'], status: env.SPOTIFY_CLIENT_ID ? 'experimental' : 'not_connected', enabled: true, isDefault: false, priority: 20, capabilities: ['catalog', 'full', 'seek', 'oauth'], configured: Boolean(env.SPOTIFY_CLIENT_ID), message: '完整播放要求用户 Premium 和授权。' },
    { _id: 'apple-music', name: 'Apple Music', kind: 'music', markets: ['global', 'cn'], status: 'authorization_required', enabled: false, isDefault: false, priority: 30, capabilities: ['catalog', 'full', 'seek', 'oauth'], configured: false, message: '需付费开发者计划和用户订阅。' },
    { _id: 'qqmusic-cn', name: 'QQ 音乐', kind: 'music', markets: ['cn'], status: 'authorization_required', enabled: false, isDefault: false, priority: 20, capabilities: ['catalog', 'full', 'oauth'], configured: false, message: '需商务接入和应用审核。' },
    { _id: 'netease-cn', name: '网易云音乐', kind: 'music', markets: ['cn'], status: 'authorization_required', enabled: false, isDefault: false, priority: 30, capabilities: ['catalog', 'full', 'oauth'], configured: false, message: '需正式网页应用接入授权。' }
  ]);
}
