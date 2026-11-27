import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, type GeoJSONSource } from 'maplibre-gl';
import type { Position, PublicConfig } from '@soundscape/contracts';
import { geometryToGeoJson } from '../map/mapFeatures';

interface Props {
  mode: 'polygon' | 'circle';
  points: Position[];
  onPointsChange: (points: Position[]) => void;
  circleCenter: Position;
  onCircleCenterChange: (center: Position) => void;
  radius: number;
  center: Position;
  config?: PublicConfig;
}

export function RegionEditorMap({ mode, points, onPointsChange, circleCenter, onCircleCenterChange, radius, center, config }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const callbacks = useRef({ mode, points, onPointsChange, onCircleCenterChange });
  callbacks.current = { mode, points, onPointsChange, onCircleCenterChange };
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!container.current) return;
    const instance = new MapLibreMap({ container: container.current, style: config?.defaultStyleUrl ?? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json', center, zoom: 13, attributionControl: { compact: true } });
    map.current = instance;
    instance.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    instance.on('load', () => {
      instance.addSource('draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      instance.addLayer({ id: 'draft-fill', type: 'fill', source: 'draft', paint: { 'fill-color': '#8B5CF6', 'fill-opacity': 0.22 } });
      instance.addLayer({ id: 'draft-line', type: 'line', source: 'draft', paint: { 'line-color': '#22D3EE', 'line-width': 3, 'line-dasharray': [2, 1] } });
      setReady(true);
    });
    instance.on('click', (event) => {
      const position: Position = [event.lngLat.lng, event.lngLat.lat];
      if (callbacks.current.mode === 'circle') callbacks.current.onCircleCenterChange(position);
      else callbacks.current.onPointsChange([...callbacks.current.points, position]);
    });
    instance.on('error', (event) => {
      console.error('Draft map:', event.error?.message ?? 'unknown');
      if (!instance.isStyleLoaded()) setError('底图不可用，仍可在坐标输入区编辑顶点。');
    });
    return () => { markers.current.forEach((marker) => marker.remove()); instance.remove(); map.current = null; };
  }, [config?.defaultStyleUrl]);

  useEffect(() => {
    if (!ready || !map.current) return;
    const geometry = mode === 'circle'
      ? { type: 'circle' as const, center: circleCenter, radius }
      : points.length >= 3 ? { type: 'polygon' as const, coordinates: [[...points, points[0]!]] } : null;
    const features: any[] = geometry ? [{ type: 'Feature', geometry: geometryToGeoJson(geometry), properties: {} }]
      : points.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: points }, properties: {} }] : [];
    (map.current.getSource('draft') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features });
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
    if (mode === 'polygon') {
      markers.current = points.map((position, index) => {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'region-marker h-5 w-5 border-2 border-white bg-violet text-[8px] text-white';
        element.setAttribute('aria-label', `多边形顶点 ${index + 1}`);
        const marker = new Marker({ element, draggable: true }).setLngLat(position).addTo(map.current!);
        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          const next = points.map((entry, pointIndex) => pointIndex === index ? [lngLat.lng, lngLat.lat] as Position : entry);
          onPointsChange(next);
        });
        return marker;
      });
    } else {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'region-marker h-7 w-7 border-2 border-white bg-cyan';
      element.setAttribute('aria-label', '圆形区域中心');
      const marker = new Marker({ element, draggable: true }).setLngLat(circleCenter).addTo(map.current!);
      marker.on('dragend', () => { const value = marker.getLngLat(); onCircleCenterChange([value.lng, value.lat]); });
      markers.current = [marker];
    }
  }, [ready, mode, points, circleCenter, radius, onPointsChange, onCircleCenterChange]);

  return <div className="relative h-full min-h-[360px] overflow-hidden rounded-2xl border border-white/10">
    <div ref={container} className="h-full w-full" />
    <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-white/10 bg-[#070B14]/85 px-3 py-2 text-xs text-[#AAB4C8] backdrop-blur-xl">{mode === 'polygon' ? '点击地图添加顶点，拖动节点修正边界' : '点击地图或拖动中心，使用滑块调整半径'}</div>
    {error && <p role="alert" className="absolute inset-x-4 bottom-4 rounded-lg bg-[#101827]/95 p-3 text-xs text-[#FBBF24]">{error}</p>}
  </div>;
}
