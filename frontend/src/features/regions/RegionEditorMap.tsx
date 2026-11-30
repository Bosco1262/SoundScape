import { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, type GeoJSONSource } from 'maplibre-gl';
import type { Position, Provider, PublicConfig } from '@soundscape/contracts';
import { loadAmap } from '../map/amapLoader';
import { gcj02ToWgs84, wgs84ToGcj02 } from '../map/coordinates';
import { geometryToGeoJson } from '../map/mapFeatures';
import { mapAttribution, resolveMapStyle, transformMapboxRequest } from '../map/mapStyle';

interface Props {
  mode: 'polygon' | 'circle';
  points: Position[];
  onPointsChange: (points: Position[]) => void;
  circleCenter: Position;
  onCircleCenterChange: (center: Position) => void;
  radius: number;
  center: Position;
  provider?: Provider;
  config?: PublicConfig;
}

export function RegionEditorMap({ mode, points, onPointsChange, circleCenter, onCircleCenterChange, radius, center, provider, config }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const amapRef = useRef<any>(null);
  const amapMapRef = useRef<any>(null);
  const markers = useRef<Marker[]>([]);
  const callbacks = useRef({ mode, points, onPointsChange, onCircleCenterChange });
  callbacks.current = { mode, points, onPointsChange, onCircleCenterChange };
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const useAmap = provider?.id === 'amap-cn' && Boolean(config?.amapKey);
  const styleUrl = useMemo(() => resolveMapStyle(provider, config), [provider, config]);

  useEffect(() => {
    if (!container.current) return;
    setReady(false);
    setError('');
    if (useAmap && config) {
      let active = true;
      loadAmap(config).then((AMap) => {
        if (!active || !container.current) return;
        const instance = new AMap.Map(container.current, {
          viewMode: '2D', zoom: 13, center: wgs84ToGcj02(center), mapStyle: 'amap://styles/darkblue'
        });
        amapRef.current = AMap;
        amapMapRef.current = instance;
        instance.on('click', (event: any) => {
          const position = gcj02ToWgs84([event.lnglat.lng, event.lnglat.lat]);
          if (callbacks.current.mode === 'circle') callbacks.current.onCircleCenterChange(position);
          else callbacks.current.onPointsChange([...callbacks.current.points, position]);
        });
        setReady(true);
      }).catch((reason: Error) => {
        console.error('Draft AMap:', reason.message);
        if (active) setError('高德底图不可用，仍可在坐标输入区编辑顶点。');
      });
      return () => {
        active = false;
        amapMapRef.current?.destroy();
        amapMapRef.current = null;
        amapRef.current = null;
      };
    }

    const instance = new MapLibreMap({
      container: container.current,
      style: styleUrl,
      center,
      zoom: 13,
      attributionControl: false,
      renderWorldCopies: false,
      maxPitch: 0,
      dragRotate: false,
      pitchWithRotate: false,
      fadeDuration: 0,
      canvasContextAttributes: { antialias: false },
      transformRequest: (url) => transformMapboxRequest(url, config?.mapboxToken)
    });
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
  }, [styleUrl, useAmap, config?.amapKey, config?.amapSecurityCode, config?.mapboxToken]);

  useEffect(() => {
    if (!ready) return;
    if (useAmap && amapRef.current && amapMapRef.current) {
      const AMap = amapRef.current;
      const amapInstance = amapMapRef.current;
      amapInstance.clearMap();
      const style = { strokeColor: '#22D3EE', strokeWeight: 2, fillColor: '#8B5CF6', fillOpacity: 0.22 };
      if (mode === 'circle') {
        amapInstance.add(new AMap.Circle({ ...style, center: wgs84ToGcj02(circleCenter), radius }));
        const centerMarker = new AMap.Marker({ position: wgs84ToGcj02(circleCenter), draggable: true });
        centerMarker.on('dragend', () => {
          const pos = centerMarker.getPosition();
          onCircleCenterChange(gcj02ToWgs84([pos.lng, pos.lat]));
        });
        amapInstance.add(centerMarker);
      } else {
        if (points.length >= 3) {
          amapInstance.add(new AMap.Polygon({ ...style, path: points.map(wgs84ToGcj02) }));
        } else if (points.length > 1) {
          amapInstance.add(new AMap.Polyline({ strokeColor: '#22D3EE', strokeWeight: 2, path: points.map(wgs84ToGcj02) }));
        }
        points.forEach((position, index) => {
          const vertexMarker = new AMap.Marker({ position: wgs84ToGcj02(position), draggable: true });
          vertexMarker.on('dragend', () => {
            const pos = vertexMarker.getPosition();
            const nextPos = gcj02ToWgs84([pos.lng, pos.lat]);
            onPointsChange(points.map((entry, pointIndex) => pointIndex === index ? nextPos : entry));
          });
          amapInstance.add(vertexMarker);
        });
      }
      return;
    }

    if (!map.current) return;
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
  }, [ready, useAmap, mode, points, circleCenter, radius, onPointsChange, onCircleCenterChange]);

  return <div className="relative h-full min-h-[360px] overflow-hidden rounded-2xl border border-white/10">
    <div ref={container} className="h-full w-full" />
    <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-white/10 bg-[#070B14]/85 px-3 py-2 text-xs text-[#AAB4C8] backdrop-blur-xl">{mode === 'polygon' ? '点击地图添加顶点，拖动节点修正边界' : '点击地图或拖动中心，使用滑块调整半径'}</div>
    <a href={useAmap ? 'https://lbs.amap.com/' : 'https://www.openstreetmap.org/copyright'} target="_blank" rel="noreferrer" className="absolute bottom-2 left-3 z-10 rounded bg-[#070B14]/65 px-1.5 py-0.5 text-[9px] text-[#AAB4C8] backdrop-blur-sm hover:text-white">{mapAttribution(useAmap ? provider : (provider?.id === 'amap-cn' ? undefined : provider))}</a>
    {error && <p role="alert" className="absolute inset-x-4 bottom-4 rounded-lg bg-[#101827]/95 p-3 text-xs text-[#FBBF24]">{error}</p>}
  </div>;
}
