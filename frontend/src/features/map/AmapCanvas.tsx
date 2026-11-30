import { useEffect, useRef, useState } from 'react';
import type { Position, PublicConfig, Region } from '@soundscape/contracts';
import { loadAmap } from './amapLoader';
import { gcj02ToWgs84, wgs84ToGcj02 } from './coordinates';
import { markerPosition } from './mapFeatures';

interface Props {
  regions: Region[];
  selectedId?: string;
  onSelect: (id: string) => void;
  initialCenter: Position;
  initialZoom: number;
  targetCenter: Position;
  config: PublicConfig;
  onViewport?: (bbox: string) => void;
  onViewChange?: (center: Position, zoom: number) => void;
}

export function AmapCanvas({ regions, selectedId, onSelect, initialCenter, initialZoom, targetCenter, config, onViewport, onViewChange }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const callbacks = useRef({ onSelect, onViewport, onViewChange });
  callbacks.current = { onSelect, onViewport, onViewChange };
  const initialView = useRef({ center: initialCenter, zoom: initialZoom });
  initialView.current = { center: initialCenter, zoom: initialZoom };
  const lastTarget = useRef<Position>(targetCenter);
  const [amap, setAmap] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!container.current || !config.amapKey) {
      setError('高德地图尚未配置 Key。请使用演示底图，或在管理后台完成接入。');
      return;
    }
    let active = true;
    loadAmap(config).then((AMap) => {
      if (!active || !container.current) return;
      const instance = new AMap.Map(container.current, {
        viewMode: '2D', zoom: initialView.current.zoom, center: wgs84ToGcj02(initialView.current.center), mapStyle: 'amap://styles/darkblue'
      });
      map.current = instance;
      instance.on('moveend', () => {
        const bounds = instance.getBounds();
        const currentCenter = instance.getCenter();
        callbacks.current.onViewChange?.(gcj02ToWgs84([currentCenter.lng, currentCenter.lat]), instance.getZoom());
        const southwest = gcj02ToWgs84([bounds.getSouthWest().lng, bounds.getSouthWest().lat]);
        const northeast = gcj02ToWgs84([bounds.getNorthEast().lng, bounds.getNorthEast().lat]);
        callbacks.current.onViewport?.([...southwest, ...northeast].map((value) => value.toFixed(6)).join(','));
      });
      setAmap(AMap);
    }).catch((reason: Error) => {
      console.error('AMap:', reason.message);
      if (active) setError('高德地图加载失败，请检查 Key、域名白名单与网络。');
    });
    return () => {
      active = false;
      map.current?.destroy();
      map.current = null;
      setAmap(null);
    };
  }, [config.amapKey, config.amapSecurityCode]);

  useEffect(() => {
    if (!amap || !map.current) return;
    map.current.clearMap();
    for (const region of regions) {
      const selected = region.id === selectedId;
      const style = { strokeColor: selected ? '#22D3EE' : '#8B5CF6', strokeWeight: selected ? 3 : 2, fillColor: '#8B5CF6', fillOpacity: selected ? 0.28 : 0.16 };
      const overlay = region.geometry.type === 'circle'
        ? new amap.Circle({ ...style, center: wgs84ToGcj02(region.geometry.center), radius: region.geometry.radius })
        : new amap.Polygon({ ...style, path: region.geometry.coordinates.map((ring) => ring.map(wgs84ToGcj02)) });
      overlay.on('click', () => callbacks.current.onSelect(region.id));
      map.current.add(overlay);
      const marker = new amap.CircleMarker({ center: wgs84ToGcj02(markerPosition(region)), radius: selected ? 11 : 8, strokeColor: '#F7F8FC', strokeWeight: 2, fillColor: selected ? '#22D3EE' : '#8B5CF6', fillOpacity: 1 });
      marker.on('click', () => callbacks.current.onSelect(region.id));
      map.current.add(marker);
    }
  }, [amap, regions, selectedId]);

  useEffect(() => {
    const [lng, lat] = targetCenter;
    if (lastTarget.current[0] === lng && lastTarget.current[1] === lat) return;
    lastTarget.current = targetCenter;
    map.current?.setZoomAndCenter(13, wgs84ToGcj02(targetCenter), false, 650);
  }, [targetCenter, amap]);

  return <div className="absolute inset-0" aria-label="高德声景地图">
    <div ref={container} className="h-full w-full" />
    {error && <div role="alert" className="absolute left-1/2 top-4 z-10 w-[min(90%,480px)] -translate-x-1/2 rounded-xl border border-[#FBBF24]/25 bg-[#101827]/95 px-4 py-3 text-center text-sm text-[#FBBF24]">{error}</div>}
  </div>;
}
