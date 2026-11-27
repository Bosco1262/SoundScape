import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Disc3, Music2, Search, Sparkles } from 'lucide-react';
import type { Track } from '@soundscape/contracts';
import { useAuth } from '../services/auth';
import { useSettings } from '../services/market';
import { api } from '../services/api';
import { Badge, Panel, Waveform } from '../components/Panel';
import { Button } from '../components/Button';
import { TrackArtwork } from '../components/TrackArtwork';
import { AuthModal } from '../components/AuthModal';

export default function ProposePage() {
  const { regionId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { market } = useSettings();
  const region = useQuery({ queryKey: ['region', regionId], queryFn: () => api.region(regionId) });
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState<Track | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setDebounced(query.trim()), 350); return () => clearTimeout(timer); }, [query]);
  const results = useQuery({ queryKey: ['track-search', debounced, market], queryFn: ({ signal }) => api.searchTracks(debounced, market, signal), enabled: debounced.length >= 2, staleTime: 5 * 60_000 });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!user) { setLoginOpen(true); return; }
    if (!selected) { setMessage('请先搜索并选择一首歌曲。'); return; }
    setPending(true); setMessage('');
    api.addCandidate({ regionId, track: selected }).then(() => navigate(`/region/${regionId}`)).catch((error: Error) => setMessage(error.message)).finally(() => setPending(false));
  };
  return <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
    <Link to={`/region/${regionId}`} className="mb-5 inline-flex items-center gap-2 text-sm text-[#AAB4C8] hover:text-white"><ArrowLeft size={17} />返回 {region.data?.region.name ?? '区域'}</Link>
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><Badge tone="violet">为区域推荐</Badge><h1 className="mt-3 text-2xl font-bold sm:text-3xl">哪首歌，最像这里的此刻？</h1><p className="mt-2 text-sm text-[#AAB4C8]">{region.data?.region.name ?? '正在读取区域…'} · 同一首歌只会形成一个候选</p></div><div className="flex items-center gap-2 text-xs text-[#8793A8]"><Sparkles size={15} className="text-lime" />推荐后由社区单选决定配乐</div></div>
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_330px]">
      <Panel className="p-4 sm:p-5"><label className="flex h-12 items-center gap-3 rounded-2xl border border-white/10 bg-white/[.05] px-4 focus-within:border-cyan/50 focus-within:ring-2 focus-within:ring-cyan/10"><Search size={19} className="text-cyan" /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜索歌曲或艺人" placeholder="输入歌曲名或艺人，例如 Midnight City" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[#8793A8]" /><kbd className="hidden rounded border border-white/10 px-2 py-1 text-[10px] text-[#8793A8] sm:block">350ms 防抖</kbd></label>
        <div className="mt-3 flex min-h-8 items-center justify-between text-xs"><span className="text-[#8793A8]">{debounced.length >= 2 ? `搜索“${debounced}”` : '输入至少两个字符开始搜索'}</span>{results.data && <Badge tone={results.data.mode === 'live' ? 'cyan' : 'neutral'}>{results.data.mode === 'live' ? 'Apple Search 实时目录' : '演示目录降级'}</Badge>}</div>
        <div className="mt-2 flex max-h-[540px] flex-col gap-2 overflow-y-auto">
          {results.isFetching && <div className="flex items-center gap-3 p-4 text-sm text-[#AAB4C8]"><Waveform active /><span>正在寻找与这里相契的歌曲…</span></div>}
          {results.isError && <p role="alert" className="p-4 text-sm text-[#FDA4AF]">歌曲目录暂时不可用，请稍后重试。</p>}
          {results.data?.items.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center"><Music2 className="mx-auto mb-3 text-[#8793A8]" /><p className="text-sm">没有找到带试听片段的歌曲</p><p className="mt-2 text-xs text-[#8793A8]">尝试更短的歌曲名或艺人名称。</p></div>}
          {results.data?.items.map((track) => <button type="button" key={`${track.id}-${track.providerRefs[0]?.providerTrackId}`} onClick={() => setSelected(track)} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition ${selected?.id === track.id ? 'border-cyan/40 bg-cyan/[.07]' : 'border-white/[.06] bg-white/[.02] hover:bg-white/[.05]'}`}><TrackArtwork src={track.artworkUrl} title={track.title} className="h-14 w-14" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{track.title}</span><span className="mt-1 block truncate text-xs text-[#AAB4C8]">{track.artist} · {track.album}</span><span className="mt-2 block text-[10px] text-[#8793A8]">30 秒试听 · {track.providerRefs.map((ref) => ref.provider).join(' / ')}</span></span><span className={`flex h-6 w-6 items-center justify-center rounded-full border ${selected?.id === track.id ? 'border-cyan bg-cyan text-[#070B14]' : 'border-white/15'}`}>{selected?.id === track.id && <Check size={14} />}</span></button>)}
        </div>
      </Panel>
      <div className="flex flex-col gap-4"><Panel className="p-5"><h2 className="mb-4 font-semibold">推荐确认</h2>{selected ? <div><TrackArtwork src={selected.artworkUrl} title={selected.title} className="mb-4 aspect-square w-full rounded-2xl" priority /><h3 className="truncate text-lg font-bold">{selected.title}</h3><p className="mt-1 truncate text-sm text-[#AAB4C8]">{selected.artist}</p><div className="mt-4 flex flex-wrap gap-2"><Badge tone="cyan">30 秒试听</Badge><Badge>{selected.providerRefs.length} 个服务引用</Badge></div><p className="mt-4 text-xs leading-5 text-[#8793A8]">提交后仍保有内部 Track ID。用户绑定其他服务时，只通过已确认的跨商映射续播。</p></div> : <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center"><Disc3 className="mx-auto mb-3 text-violet" size={30} /><p className="text-sm text-[#AAB4C8]">从左侧选择一首歌曲</p></div>}</Panel>
        {message && <p role="alert" className="rounded-xl border border-[#FB7185]/20 bg-[#FB7185]/10 p-3 text-sm text-[#FDA4AF]">{message}</p>}
        <Button type="submit" size="lg" disabled={pending}>{pending ? '正在推荐…' : '确认推荐这首歌曲'}</Button>
      </div>
    </form>
    <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} />
  </main>;
}
