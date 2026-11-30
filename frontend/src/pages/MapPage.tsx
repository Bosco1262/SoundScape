import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ListMusic, LocateFixed, Plus, Search, SlidersHorizontal } from 'lucide-react';
import type { Position } from '@soundscape/contracts';
import { useSettings } from '../services/market';
import { api } from '../services/api';
import { getAvailableMapProviders, selectMapProvider } from '../features/map/amapLoader';
import { mapAttribution } from '../features/map/mapStyle';
import { RegionPreview } from '../features/regions/RegionPreview';
import { Badge, Panel } from '../components/Panel';
import { Button } from '../components/Button';

const MapCanvas = lazy(() => import('../features/map/MapCanvas').then((module) => ({ default: module.MapCanvas })));
const AmapCanvas = lazy(() => import('../features/map/AmapCanvas').then((module) => ({ default: module.AmapCanvas })));

function MapBackdrop({ market }: { market: string }) {
  return <div className="absolute inset-0 overflow-hidden bg-[#070B14]" aria-busy="true">
    <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(139,92,246,.18) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,.18) 1px, transparent 1px)', backgroundSize: '72px 72px', maskImage: 'radial-gradient(circle at 60% 45%, black, transparent 72%)' }} />
    <div className="absolute left-[55%] top-[42%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet/10 blur-[80px]" />
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center"><span className="mx-auto flex h-12 w-12 animate-pulse-soft items-center justify-center rounded-2xl border border-cyan/20 bg-cyan/[.06] text-cyan">♪</span><p className="mt-3 text-xs tracking-[.18em] text-[#8793A8]">正在绘制{market === 'cn' ? '中国大陆' : '海外'}声景</p></div>
  </div>;
}

export default function MapPage() {
  const { market, center } = useSettings();
  const [selectedId, setSelectedId] = useState<string>();
  const [bbox, setBbox] = useState<string>();
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [mapRequested, setMapRequested] = useState(false);
  const [providerOverrides, setProviderOverrides] = useState<Record<string, string>>({});
  const [viewState, setViewState] = useState<{ center: Position; zoom: number }>({ center, zoom: 13 });
  const config = useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: Infinity });
  const providers = useQuery({ queryKey: ['providers', market], queryFn: () => api.providers(market) });
  const regions = useQuery({ queryKey: ['regions', market, bbox], queryFn: ({ signal }) => api.regions(market, bbox, signal), placeholderData: (previous) => previous });
  const detail = useQuery({ queryKey: ['region', selectedId], queryFn: () => api.region(selectedId!), enabled: Boolean(selectedId) });
  const mapProviders = useMemo(() => getAvailableMapProviders(providers.data?.items), [providers.data]);
  const selectedProvider = selectMapProvider(providers.data?.items, providerOverrides[market]);
  const items = useMemo(() => (regions.data?.items ?? []).filter((region) => `${region.name}${region.city}`.toLowerCase().includes(query.toLowerCase())), [regions.data, query]);
  const updateView = useCallback((nextCenter: Position, nextZoom: number) => {
    setViewState({ center: nextCenter, zoom: nextZoom });
  }, []);

  useEffect(() => {
    setSelectedId(undefined);
    setBbox(undefined);
    setListOpen(false);
    setViewState({ center, zoom: 13 });
  }, [market, center]);
  useEffect(() => {
    if (items.length && (!selectedId || !items.some((region) => region.id === selectedId))) setSelectedId(items[0]!.id);
  }, [items, selectedId]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMapRequested(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const selectRegion = (id: string) => { setSelectedId(id); setListOpen(false); };
  const visibleDetail = detail.data?.region.id === selectedId ? detail.data : undefined;
  const detailLoading = Boolean(selectedId) && !visibleDetail && detail.isLoading;
  return <main className="relative h-[calc(100dvh-76px)] min-h-[560px] overflow-hidden pb-[80px] lg:pb-0">
    <div className="absolute inset-0 bottom-[80px] lg:bottom-0">
      {!mapRequested ? <MapBackdrop market={market} /> : <Suspense fallback={<MapBackdrop market={market} />}>
        {selectedProvider?.id === 'amap-cn' && config.data
          ? <AmapCanvas regions={regions.data?.items ?? []} selectedId={selectedId} onSelect={selectRegion} initialCenter={viewState.center} initialZoom={viewState.zoom} targetCenter={center} config={config.data} onViewport={setBbox} onViewChange={updateView} />
          : <MapCanvas regions={regions.data?.items ?? []} selectedId={selectedId} onSelect={selectRegion} initialCenter={viewState.center} initialZoom={viewState.zoom} targetCenter={center} provider={selectedProvider} config={config.data} onViewport={setBbox} onViewChange={updateView} />}
      </Suspense>}
      <a href={selectedProvider?.id === 'amap-cn' ? 'https://lbs.amap.com/' : 'https://www.openstreetmap.org/copyright'} target="_blank" rel="noreferrer" className="absolute right-3 top-[72px] z-[9] rounded bg-[#070B14]/65 px-1.5 py-1 text-[9px] text-[#AAB4C8] backdrop-blur-sm hover:text-white lg:bottom-2 lg:top-auto">{mapAttribution(selectedProvider)}</a>
    </div>
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 lg:p-6">
      <Panel className="pointer-events-auto flex items-center gap-3 rounded-xl px-3 py-2"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan opacity-60" /><span className="relative h-2 w-2 rounded-full bg-cyan" /></span><span className="text-xs font-medium">{market === 'cn' ? '中国大陆' : '海外'}声景在线</span><span className="hidden text-xs text-[#8793A8] sm:inline">页面可用时定位</span></Panel>
      <div className="pointer-events-auto flex gap-2"><Button variant="secondary" size="sm" onClick={() => setListOpen(!listOpen)} className="lg:hidden"><ListMusic size={15} />区域</Button><Link to="/create" className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-xl bg-violet px-3 text-xs font-semibold shadow-glow transition hover:bg-[#9D71F8]"><Plus size={15} />规划声景</Link></div>
    </div>

    <Panel className={`absolute bottom-[160px] left-4 top-[68px] z-20 flex w-[calc(100%-32px)] flex-col overflow-hidden transition lg:bottom-24 lg:left-6 lg:top-[82px] lg:flex lg:w-[350px] ${listOpen ? 'flex' : 'hidden'}`}>
      <div className="border-b border-white/[.07] p-4"><div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-cyan">Explore nearby</p><h1 className="mt-1 text-lg font-bold">附近正在播放</h1></div><Badge tone="violet">{items.length} 区域</Badge></div><label className="flex h-10 items-center gap-2 rounded-xl border border-white/[.08] bg-white/[.05] px-3 focus-within:border-cyan/40"><Search size={16} className="text-[#8793A8]" /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜索声景区域" placeholder="搜索公园、街区或城市" className="min-w-0 flex-1 border-0 bg-transparent text-sm text-white outline-none placeholder:text-[#8793A8]" /></label></div>
      <div className="flex-1 overflow-y-auto p-2">
        {regions.isLoading && <p className="p-5 text-sm text-[#AAB4C8]">正在读取城市声景…</p>}
        {regions.isError && <p role="alert" className="p-5 text-sm text-[#FDA4AF]">区域加载失败，请检查 API 服务后重试。</p>}
        {!regions.isLoading && items.length === 0 && <div className="p-6 text-center"><p className="font-medium">当前视野还没有声景</p><p className="mt-2 text-xs leading-5 text-[#8793A8]">移动地图，或成为第一个规划这里的人。</p></div>}
        {items.map((region) => <button key={region.id} onClick={() => selectRegion(region.id)} className={`mb-1 flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${selectedId === region.id ? 'border-violet/30 bg-violet/10' : 'border-transparent hover:bg-white/[.05]'}`}><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selectedId === region.id ? 'bg-violet/25 text-[#C4B5FD]' : 'bg-white/[.06] text-cyan'}`}><LocateFixed size={18} /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{region.name}</span><span className="mt-1 block text-xs text-[#8793A8]">{region.city} · {region.candidateCount} 首候选</span></span><span className="text-xs text-lime">{region.totalVotes} 票</span></button>)}
      </div>
      <div className="border-t border-white/[.07] p-3"><label className="flex items-center gap-2 text-xs text-[#AAB4C8]"><SlidersHorizontal size={14} /><span>地图服务</span><select value={selectedProvider?.id ?? ''} onChange={(event) => setProviderOverrides((current) => ({ ...current, [market]: event.target.value }))} className="ml-auto max-w-[190px] cursor-pointer rounded-lg border border-white/10 bg-[#182235] px-2 py-1.5 text-white outline-none">{mapProviders.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}{provider.status === 'mock' ? '（演示）' : ''}</option>)}</select></label></div>
    </Panel>

    <div className="absolute bottom-[160px] right-4 z-10 hidden min-h-[390px] w-[390px] lg:bottom-24 lg:right-6 lg:block"><RegionPreview detail={visibleDetail} loading={detailLoading || !visibleDetail} /></div>
    <div className={`absolute inset-x-4 bottom-[160px] z-10 min-h-[390px] lg:hidden ${listOpen ? 'hidden' : 'block'}`}><RegionPreview detail={visibleDetail} loading={detailLoading || !visibleDetail} /></div>
  </main>;
}
