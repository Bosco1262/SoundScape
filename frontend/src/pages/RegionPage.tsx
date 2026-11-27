import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, Edit3, Flag, MapPinned, Music2, Play, Plus, ShieldCheck } from 'lucide-react';
import { api, winningCandidate } from '../services/api';
import { usePlayback } from '../features/playback/PlaybackProvider';
import { Badge, Panel, Waveform } from '../components/Panel';
import { Button } from '../components/Button';
import { TrackArtwork } from '../components/TrackArtwork';
import { CandidateList } from '../features/voting/CandidateList';
import { ReportModal } from '../components/ReportModal';
import { useAuth } from '../services/auth';

export default function RegionPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { playRegion } = usePlayback();
  const { data: detail, isLoading, isError } = useQuery({ queryKey: ['region', id], queryFn: () => api.region(id), enabled: Boolean(id) });
  const [reportOpen, setReportOpen] = useState(false);
  if (isLoading) return <main className="mx-auto max-w-6xl p-6"><div className="h-64 animate-pulse rounded-3xl bg-white/[.05]" /></main>;
  if (isError || !detail) return <main className="mx-auto max-w-3xl p-6"><Panel className="p-8 text-center"><h1 className="text-xl font-bold">无法读取此区域</h1><p className="mt-3 text-sm text-[#AAB4C8]">区域可能已被隐藏，或 API 暂时不可用。</p><Link to="/" className="mt-5 inline-flex text-cyan">返回地图</Link></Panel></main>;
  const winner = winningCandidate(detail);
  return <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
    <div className="mb-5 flex items-center justify-between"><Link to="/" className="flex items-center gap-2 text-sm text-[#AAB4C8] hover:text-white"><ArrowLeft size={17} />返回地图</Link><Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}><Flag size={15} />举报</Button></div>
    <Panel className="relative mb-5 overflow-hidden p-5 sm:p-7">
      <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-violet/15 blur-[90px]" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-end">
        {winner ? <TrackArtwork src={winner.track.artworkUrl} title={winner.track.title} className="h-40 w-40 rounded-3xl shadow-glow sm:h-48 sm:w-48" priority /> : <div className="flex h-40 w-40 items-center justify-center rounded-3xl border border-dashed border-white/15 bg-white/[.03]"><Music2 size={42} className="text-cyan" /></div>}
        <div className="min-w-0 flex-1"><div className="mb-3 flex flex-wrap gap-2"><Badge tone="cyan">{detail.region.city}</Badge><Badge tone="violet">{detail.region.geometry.type === 'circle' ? '圆形区域' : '真实多边形'}</Badge><Badge>{detail.region.source === 'poi' ? 'POI 边界已确认' : '社区规划'}</Badge></div><h1 className="text-2xl font-bold leading-tight sm:text-3xl">{detail.region.name}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-[#AAB4C8]">{detail.region.description}</p><div className="mt-5 flex items-center gap-3"><Waveform active={Boolean(winner)} bars={22} /><span className="text-xs text-[#8793A8]">进入区域后播放 30 秒试听，可续接已绑定服务</span></div></div>
        <div className="flex shrink-0 flex-row gap-2 md:flex-col"><Button onClick={() => playRegion(id)} disabled={!winner}><Play size={17} />试听当前配乐</Button><Link to={`/propose/${id}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-violet px-5 text-sm font-semibold shadow-glow transition hover:bg-[#9D71F8]"><Plus size={17} />为此区域荐歌</Link>{user?.id === detail.region.createdBy && <Link to={`/create?region=${id}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.05] px-4 text-sm hover:bg-white/10"><Edit3 size={16} />编辑区域</Link>}</div>
      </div>
    </Panel>
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <Panel className="p-4 sm:p-5"><CandidateList detail={detail} /></Panel>
      <aside className="flex flex-col gap-4">
        <Panel className="p-5"><div className="mb-4 flex items-center gap-2"><ShieldCheck size={18} className="text-lime" /><h2 className="font-semibold">当前配乐规则</h2></div>{winner ? <div><p className="truncate font-semibold text-lime">{winner.track.title}</p><p className="mt-1 text-sm text-[#AAB4C8]">{winner.track.artist}</p><p className="mt-4 text-xs leading-5 text-[#8793A8]">以 {winner.supportCount} 票领先。平票时，较早进入候选的歌曲优先。</p></div> : <p className="text-sm leading-6 text-[#AAB4C8]">暂无有效支持票。社区选出第一首歌曲后，这里会成为区域配乐。</p>}</Panel>
        <Panel className="p-5"><h2 className="mb-4 font-semibold">区域信息</h2><dl className="flex flex-col gap-4 text-sm"><div className="flex gap-3"><MapPinned size={17} className="text-cyan" /><div><dt className="text-[#8793A8]">边界来源</dt><dd className="mt-1">{detail.region.source === 'poi' ? '地图 POI，经创建者确认' : '用户手动规划'}</dd></div></div><div className="flex gap-3"><CalendarClock size={17} className="text-cyan" /><div><dt className="text-[#8793A8]">当前版本</dt><dd className="mt-1">v{detail.region.version} · {new Date(detail.region.updatedAt).toLocaleDateString('zh-CN')}</dd></div></div></dl><p className="mt-5 border-t border-white/[.07] pt-4 text-xs leading-5 text-[#8793A8]">产生投票后，边界修改将进入管理员审核，避免影响既有社区选择。</p></Panel>
      </aside>
    </div>
    <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} targetType="region" targetId={id} />
  </main>;
}
