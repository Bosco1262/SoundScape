import type { StyleSpecification } from 'maplibre-gl';
import type { PublicConfig, Provider } from '@soundscape/contracts';

const markerFont = ['Montserrat Medium', 'Open Sans Regular', 'Noto Sans Regular', 'Noto Sans CJK JP Regular'];
const demoStyle = {
  version: 8,
  name: 'SoundScape Night Vector',
  glyphs: 'https://tiles.basemaps.cartocdn.com/fonts/{fontstack}/{range}.pbf',
  sources: {
    carto: {
      type: 'vector',
      tiles: ['https://tiles.basemaps.cartocdn.com/vectortiles/carto.streets/v2/{z}/{x}/{y}.mvt'],
      minzoom: 0,
      maxzoom: 15,
      attribution: '© OpenStreetMap contributors © CARTO'
    }
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#070B14' } },
    { id: 'parks', type: 'fill', source: 'carto', 'source-layer': 'landuse', minzoom: 7, paint: { 'fill-color': '#0D211D', 'fill-opacity': 0.82 }, filter: ['in', ['get', 'kind'], ['literal', ['wood', 'forest', 'grass', 'park', 'garden', 'recreation_ground', 'village_green', 'golf_course']]] },
    { id: 'water', type: 'fill', source: 'carto', 'source-layer': 'water', paint: { 'fill-color': '#0B2331', 'fill-opacity': 0.9 }, filter: ['==', ['geometry-type'], 'Polygon'] },
    { id: 'buildings', type: 'fill', source: 'carto', 'source-layer': 'buildings', minzoom: 14, paint: { 'fill-color': '#131C2A', 'fill-opacity': 0.7 } },
    { id: 'roads-minor', type: 'line', source: 'carto', 'source-layer': 'roads', minzoom: 12, paint: { 'line-color': '#27364A', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 16, 1.4] }, filter: ['in', ['get', 'kind_detail'], ['literal', ['residential', 'unclassified', 'living_street', 'road', 'service', 'path']]] },
    { id: 'roads-major', type: 'line', source: 'carto', 'source-layer': 'roads', paint: { 'line-color': '#3B4E68', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.2, 16, 3.2] }, filter: ['in', ['get', 'kind'], ['literal', ['highway', 'major_road']]] },
    { id: 'road-labels', type: 'symbol', source: 'carto', 'source-layer': 'roads', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name'], ''], 'text-font': markerFont, 'text-size': 10 }, paint: { 'text-color': '#738399', 'text-halo-color': '#070B14', 'text-halo-width': 1 } },
    { id: 'places', type: 'symbol', source: 'carto', 'source-layer': 'places', layout: { 'text-field': ['coalesce', ['get', 'name'], ''], 'text-font': markerFont, 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 14] }, paint: { 'text-color': '#AAB4C8', 'text-halo-color': '#070B14', 'text-halo-width': 1.2 } }
  ]
} as StyleSpecification;

export function resolveMapStyle(provider: Provider | undefined, config: PublicConfig | undefined): string | StyleSpecification {
  if (!provider || provider.id === 'carto-demo') return demoStyle;
  if (provider.id === 'maptiler-global' && config?.maptilerKey) return `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${config.maptilerKey}`;
  if (provider.id === 'mapbox-global' && config?.mapboxToken) return `https://api.mapbox.com/styles/v1/mapbox/dark-v11?access_token=${config.mapboxToken}`;
  return demoStyle;
}

export function mapAttribution(provider: Provider | undefined): string {
  if (provider?.id === 'amap-cn') return '© 高德地图';
  if (provider?.id === 'maptiler-global') return '© MapTiler © OpenStreetMap contributors';
  if (provider?.id === 'mapbox-global') return '© Mapbox © OpenStreetMap';
  return '© OpenStreetMap contributors © CARTO';
}

export function transformMapboxRequest(url: string, token?: string) {
  if (!token || !url.startsWith('mapbox://')) return { url };
  if (url.startsWith('mapbox://fonts/')) return { url: `${url.replace('mapbox://fonts/', 'https://api.mapbox.com/fonts/v1/')}?access_token=${token}` };
  if (url.startsWith('mapbox://sprites/')) return { url: `${url.replace('mapbox://sprites/', 'https://api.mapbox.com/sprites/v1/')}?access_token=${token}` };
  if (url.startsWith('mapbox://styles/')) return { url: `${url.replace('mapbox://styles/', 'https://api.mapbox.com/styles/v1/')}?access_token=${token}` };
  return { url: `https://api.mapbox.com/v4/${url.replace('mapbox://', '')}.json?secure&access_token=${token}` };
}
