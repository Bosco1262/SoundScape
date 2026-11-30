import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Circle, FilePenLine, Hexagon, MapPinned, RotateCcw, Search, Undo2 } from 'lucide-react';
import { createRegionSchema, type CreateRegionInput, type Position } from '@soundscape/contracts';
import { useSettings } from '../services/market';
import { useAuth } from '../services/auth';
import { api } from '../services/api';
import { selectMapProvider } from '../features/map/amapLoader';
import { regionCenter } from '../features/location/geo';
import { RegionEditorMap } from '../features/regions/RegionEditorMap';
import { Badge, Panel } from '../components/Panel';
import { Button } from '../components/Button';
import { AuthModal } from '../components/AuthModal';

interface PoiItem { id: string; name: string; displayName: string; center: Position; geometry?: any; boundaryNote: string }

export default function CreateRegionPage() {
  const { market, center: marketCenter } = useSettings();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editId = params.get('region');
  const existing = useQuery({ queryKey: ['region', editId], queryFn: () => api.region(editId!), enabled: Boolean(editId) });
  const activeMarket = existing.data?.region.market ?? market;
  const config = useQuery({ queryKey: ['config'], queryFn: api.config, staleTime: Infinity });
  const providers = useQuery({ queryKey: ['providers', activeMarket], queryFn: () => api.providers(activeMarket) });
  const mapProvider = selectMapProvider(providers.data?.items);
  const [name, setName] = useState('');
  const [city, setCity] = useState(market === 'cn' ? '杭州' : 'New York');
  const [description, setDescription] = useState('由社区共同规划声音边界，让每一次经过都与这里的氛围相遇。');
  const [source, setSource] = useState<'poi' | 'manual'>('manual');
  const [mode, setMode] = useState<'polygon' | 'circle'>('polygon');
  const [points, setPoints] = useState<Position[]>([]);
  const [circleCenter, setCircleCenter] = useState<Position>(marketCenter);
  const [mapCenter, setMapCenter] = useState<Position>(marketCenter);
  const [radius, setRadius] = useState(300);
  const [poiQuery, setPoiQuery] = useState('');
  const [poiItems, setPoiItems] = useState<PoiItem[]>([]);
  const [poiSource, setPoiSource] = useState('');
  const [searching, setSearching] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [coordinateText, setCoordinateText] = useState('');

  useEffect(() => {
    const region = existing.data?.region;
    if (!region) return;
    setName(region.name); setCity(region.city); setDescription(region.description); setSource(region.source === 'poi' ? 'poi' : 'manual');
    setMode(region.geometry.type); setMapCenter(regionCenter(region.geometry));
    if (region.geometry.type === 'polygon') setPoints(region.geometry.coordinates[0]!.slice(0, -1));
    else { setCircleCenter(region.geometry.center); setRadius(region.geometry.radius); }
  }, [existing.data]);

  const geometry = useMemo<CreateRegionInput['geometry']>(() => mode === 'circle'
    ? { type: 'circle', center: circleCenter, radius }
    : { type: 'polygon', coordinates: [[...points, ...(points.length ? [points[0]!] : [])]] }, [mode, circleCenter, radius, points]);
  const input: CreateRegionInput = { name, city, market: existing.data?.region.market ?? market, description, geometry, source };
  const updatePoints = useCallback((next: Position[]) => setPoints(next), []);
  const updateCenter = useCallback((next: Position) => setCircleCenter(next), []);

  const searchPoi = () => {
    setSearching(true); setMessage('');
    api.searchPoi(poiQuery, market).then((result) => { setPoiItems(result.items); setPoiSource(result.source); }).catch((error: Error) => setMessage(error.message)).finally(() => setSearching(false));
  };
  const selectPoi = (poi: PoiItem) => {
    setName(poi.name); setDescription(`由社区为${poi.name}共同规划的声景区域，收录与此地氛围相契的歌曲。`); setSource('poi'); setMapCenter(poi.center); setCircleCenter(poi.center);
    if (poi.geometry) { setMode('polygon'); setPoints(poi.geometry.coordinates[0].slice(0, -1)); }
    else { setMode('circle'); setPoints([]); }
    setMessage(poi.boundaryNote);
  };
  const applyCoordinates = () => {
    const parsed = coordinateText.split('\n').map((line) => line.split(',').map(Number)).filter((entry) => entry.length === 2 && entry.every(Number.isFinite)) as Position[];
    if (mode === 'circle' && parsed[0]) { setCircleCenter(parsed[0]); setMapCenter(parsed[0]); setMessage('圆形中心坐标已更新。'); }
    else if (mode === 'polygon' && parsed.length >= 3) { setPoints(parsed); setMapCenter(parsed[0]!); setMessage(`已读取 ${parsed.length} 个多边形顶点。`); }
    else setMessage(mode === 'circle' ? '请输入一行“经度, 纬度”。' : '多边形至少需要三行有效坐标。');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!user) { setLoginOpen(true); return; }
    const validated = createRegionSchema.safeParse(input);
    if (!validated.success) { setMessage(validated.error.issues[0]?.message ?? '请检查区域信息。'); return; }
    setPending(true); setMessage('');
    const operation = editId && existing.data ? (existing.data.region.totalVotes > 0 ? api.submitRegionVersion(editId, validated.data) : api.updateRegion(editId, validated.data)) : api.createRegion(validated.data);
    Promise.resolve(operation).then((result: any) => {
      if (result.status === 'pending') setMessage('新版本已提交，管理员审核后才会替换当前区域。');
      else { navigate(`/region/${result.region.id}`); }
    }).catch((error: Error) => setMessage(error.message)).finally(() => setPending(false));
  };

  return <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
    <div className="mb-5 flex items-center justify-between"><Link to={editId ? `/region/${editId}` : '/'} className="flex items-center gap-2 text-sm text-[#AAB4C8] hover:text-white"><ArrowLeft size={17} />返回</Link><Badge tone="violet">{editId ? `编辑 v${existing.data?.region.version ?? '…'}` : '新声景规划'}</Badge></div>
    <div className="mb-6"><h1 className="text-2xl font-bold sm:text-3xl">让一片真实区域，拥有自己的声音</h1><p className="mt-2 text-sm leading-6 text-[#AAB4C8]">优先导入真实 POI 边界；没有轮廓时，使用多边形或圆形明确规划。</p></div>
    <div className="grid gap-5 lg:grid-cols-[390px_1fr]">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Panel className="p-4"><div className="mb-3 flex items-center gap-2"><MapPinned size={18} className="text-cyan" /><h2 className="font-semibold">1. 搜索真实地点</h2></div><div className="flex gap-2"><label className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[.05] px-3"><Search size={15} className="text-[#8793A8]" /><input value={poiQuery} onChange={(event) => setPoiQuery(event.target.value)} aria-label="搜索 POI" placeholder="例如：西湖、Central Park" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#8793A8]" /></label><Button type="button" variant="secondary" onClick={searchPoi} disabled={searching || poiQuery.trim().length < 2}>{searching ? '查询中' : '查询'}</Button></div>
          {poiSource && <p className="mt-2 text-[10px] text-[#8793A8]">{poiSource}</p>}
          <div className="mt-3 flex max-h-56 flex-col gap-2 overflow-y-auto">{poiItems.map((poi) => <button type="button" key={poi.id} onClick={() => selectPoi(poi)} className="cursor-pointer rounded-xl border border-white/[.07] p-3 text-left hover:border-cyan/30 hover:bg-cyan/[.04]"><span className="block text-sm font-medium">{poi.name}</span><span className="mt-1 line-clamp-1 block text-xs text-[#8793A8]">{poi.displayName}</span><span className={`mt-2 block text-xs ${poi.geometry ? 'text-lime' : 'text-[#FBBF24]'}`}>{poi.boundaryNote}</span></button>)}</div>
        </Panel>
        <Panel className="p-4"><div className="mb-4 flex items-center gap-2"><FilePenLine size={18} className="text-cyan" /><h2 className="font-semibold">2. 区域信息</h2></div><div className="grid gap-3"><label className="text-xs text-[#AAB4C8]">区域名称<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-white/[.05] px-3 text-sm text-white outline-none focus:border-violet/60" /></label><label className="text-xs text-[#AAB4C8]">城市<input value={city} onChange={(event) => setCity(event.target.value)} required className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-white/[.05] px-3 text-sm text-white outline-none focus:border-violet/60" /></label><label className="text-xs text-[#AAB4C8]">氛围说明<textarea value={description} onChange={(event) => setDescription(event.target.value)} required minLength={8} maxLength={500} rows={3} className="mt-2 resize-none rounded-xl border border-white/10 bg-white/[.05] p-3 text-sm leading-6 text-white outline-none focus:border-violet/60" /></label></div></Panel>
        {message && <p role="status" className={`rounded-xl border p-3 text-sm leading-6 ${message.includes('已提交') ? 'border-lime/20 bg-lime/10 text-lime' : 'border-white/10 bg-white/[.04] text-[#AAB4C8]'}`}>{message.includes('已提交') && <CheckCircle2 className="mr-2 inline" size={16} />}{message}</p>}
        <Button type="submit" size="lg" disabled={pending}>{pending ? '正在提交…' : editId && (existing.data?.region.totalVotes ?? 0) > 0 ? '提交新版本审核' : editId ? '保存区域修改' : '发布声景区域'}</Button>
      </form>
      <Panel className="flex min-w-0 flex-col p-3 sm:p-4"><div className="mb-3 flex flex-wrap items-center gap-2"><div className="flex rounded-xl bg-white/[.05] p-1"><Button type="button" variant={mode === 'polygon' ? 'primary' : 'ghost'} size="sm" onClick={() => setMode('polygon')}><Hexagon size={15} />多边形</Button><Button type="button" variant={mode === 'circle' ? 'primary' : 'ghost'} size="sm" onClick={() => setMode('circle')}><Circle size={15} />圆形</Button></div><Badge tone={source === 'poi' ? 'lime' : 'neutral'}>{source === 'poi' ? 'POI 已确认' : '手动规划'}</Badge><div className="ml-auto flex gap-1"><Button variant="ghost" size="sm" onClick={() => setPoints((current) => current.slice(0, -1))} disabled={mode !== 'polygon' || !points.length}><Undo2 size={14} />撤销</Button><Button variant="ghost" size="sm" onClick={() => setPoints([])} disabled={mode !== 'polygon' || !points.length}><RotateCcw size={14} />清空</Button></div></div>
        <div className="min-h-[380px] flex-1"><RegionEditorMap key={mapCenter.join(',')} mode={mode} points={points} onPointsChange={updatePoints} circleCenter={circleCenter} onCircleCenterChange={updateCenter} radius={radius} center={mapCenter} provider={mapProvider} config={config.data} /></div>
        <div className="mt-3 flex flex-col gap-3 rounded-xl bg-white/[.035] p-3">{mode === 'circle' ? <label className="flex items-center gap-3 text-xs text-[#AAB4C8]"><span className="w-16">半径 {radius} 米</span><input type="range" min={20} max={5000} step={20} value={radius} onChange={(event) => setRadius(Number(event.target.value))} className="flex-1 accent-[#8B5CF6]" /></label> : <p className="text-xs text-[#8793A8]">当前 {points.length} 个顶点；至少需要 3 个，提交前自动闭合。</p>}<details><summary className="cursor-pointer text-xs text-cyan">键盘坐标辅助输入</summary><div className="mt-3 flex gap-2"><textarea value={coordinateText} onChange={(event) => setCoordinateText(event.target.value)} rows={3} aria-label="WGS84 坐标，每行一个顶点" placeholder="120.155, 30.274&#10;120.161, 30.275&#10;120.160, 30.269" className="flex-1 rounded-lg border border-white/10 bg-[#070B14] p-2 font-mono text-xs text-white outline-none" /><Button variant="secondary" size="sm" onClick={applyCoordinates}>应用坐标</Button></div></details></div>
      </Panel>
    </div>
    <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} />
  </main>;
}
