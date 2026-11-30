import { useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, type GeoJSONSource } from 'maplibre-gl';
import type { Position, PublicConfig, Provider, Region } from '@soundscape/contracts';
import { markerPosition, regionsToFeatureCollection } from './mapFeatures';
import { resolveMapStyle, transformMapboxRequest } from './mapStyle';

interface Props {
  regions: Region[];
  selectedId?: string;
  onSelect: (id: string) => void;
  initialCenter: Position;
  initialZoom: number;
  targetCenter: Position;
  provider?: Provider;
  config?: PublicConfig;
  onViewport?: (bbox: string) => void;
  onViewChange?: (center: Position, zoom: number) => void;
}

export function MapCanvas({ regions, selectedId, onSelect, initialCenter, initialZoom, targetCenter, provider, config, onViewport, onViewChange }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const callbacks = useRef({ onSelect, onViewport, onViewChange });
  callbacks.current = { onSelect, onViewport, onViewChange };
  const initialView = useRef({ center: initialCenter, zoom: initialZoom });
  initialView.current = { center: initialCenter, zoom: initialZoom };
  const lastTarget = useRef<Position>(targetCenter);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const styleUrl = useMemo(() => resolveMapStyle(provider, config), [provider, config]);

  useEffect(() => {
    if (!container.current) return;
    setReady(false);
    setError('');
    const instance = new MapLibreMap({
      container: container.current,
      style: styleUrl,
      center: initialView.current.center,
      zoom: initialView.current.zoom,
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
      instance.addSource('regions', { type: 'geojson', data: regionsToFeatureCollection([]) });
      instance.addLayer({ id: 'region-fills', type: 'fill', source: 'regions', paint: { 'fill-color': '#8B5CF6', 'fill-opacity': 0.18 } });
      instance.addLayer({ id: 'region-lines', type: 'line', source: 'regions', paint: { 'line-color': '#22D3EE', 'line-width': 2, 'line-opacity': 0.75 } });
      instance.on('click', 'region-fills', (event) => {
        const id = event.features?.[0]?.properties?.id;
        if (id) callbacks.current.onSelect(String(id));
      });
      instance.on('mouseenter', 'region-fills', () => { instance.getCanvas().style.cursor = 'pointer'; });
      instance.on('mouseleave', 'region-fills', () => { instance.getCanvas().style.cursor = ''; });
      setReady(true);
    });
    instance.on('moveend', () => {
      const bounds = instance.getBounds();
      const mapCenter = instance.getCenter();
      callbacks.current.onViewChange?.([mapCenter.lng, mapCenter.lat], instance.getZoom());
      callbacks.current.onViewport?.([bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].map((value) => value.toFixed(6)).join(','));
    });
    instance.on('error', (event) => {
      console.error('Map renderer:', event.error?.message ?? 'unknown');
      if (!instance.isStyleLoaded()) setError('底图暂时无法加载，区域列表和投票仍可使用。');
    });
    return () => {
      markers.current.forEach((marker) => marker.remove());
      markers.current = [];
      instance.remove();
      map.current = null;
    };
  }, [styleUrl, config?.mapboxToken]);

  useEffect(() => {
    if (!ready || !map.current) return;
    (map.current.getSource('regions') as GeoJSONSource | undefined)?.setData(regionsToFeatureCollection(regions));
    markers.current.forEach((marker) => marker.remove());
    markers.current = regions.map((region) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `region-marker flex h-11 w-11 items-center justify-center border text-lg ${selectedId === region.id ? 'border-cyan bg-cyan/25' : 'border-violet/50 bg-[#101827]/90'}`;
      element.setAttribute('aria-label', `查看${region.name}`);
      element.innerHTML = '<span aria-hidden="true">♪</span>';
      element.addEventListener('click', () => callbacks.current.onSelect(region.id));
      return new Marker({ element }).setLngLat(markerPosition(region)).addTo(map.current!);
    });
  }, [regions, ready, selectedId]);

  useEffect(() => {
    const [lng, lat] = targetCenter;
    if (lastTarget.current[0] === lng && lastTarget.current[1] === lat) return;
    lastTarget.current = targetCenter;
    if (ready) map.current?.flyTo({ center: targetCenter, zoom: 13, duration: 650 });
  }, [targetCenter, ready]);

  return <div className="absolute inset-0" aria-label="声景互动地图">
    <div ref={container} className="h-full w-full" />
    {error && <div role="alert" className="absolute left-1/2 top-4 z-10 w-[min(90%,460px)] -translate-x-1/2 rounded-xl border border-[#FBBF24]/25 bg-[#101827]/95 px-4 py-3 text-center text-sm text-[#FBBF24]">{error}</div>}
  </div>;
}
