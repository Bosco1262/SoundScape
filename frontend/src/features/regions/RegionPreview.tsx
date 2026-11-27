import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin, Music2, Play, Users } from 'lucide-react';
import type { RegionDetail } from '@soundscape/contracts';
import { winningCandidate } from '../../services/api';
import { usePlayback } from '../playback/PlaybackProvider';
import { Button } from '../../components/Button';
import { Badge, Panel, Waveform } from '../../components/Panel';
import { TrackArtwork } from '../../components/TrackArtwork';

export function RegionPreview({ detail, loading }: { detail?: RegionDetail; loading: boolean }) {
  const { playRegion } = usePlayback();
  if (loading) return <Panel className="p-5"><div className="flex animate-pulse flex-col gap-4"><div className="h-5 w-1/3 rounded bg-white/10" /><div className="h-24 rounded-2xl bg-white/[.06]" /><div className="h-10 rounded-xl bg-white/[.06]" /></div></Panel>;
  if (!detail) return <Panel className="p-6 text-center"><MapPin className="mx-auto mb-3 text-cyan" /><h2 className="font-semibold">选择一个声景区域</h2><p className="mt-2 text-sm leading-6 text-[#AAB4C8]">点击地图描边或音乐标记，听听社区为这里选出的歌。</p></Panel>;
  const winner = winningCandidate(detail);
  return <Panel className="animate-slide-up min-h-[390px] overflow-hidden">
    <div className="relative p-5">
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-violet/15 to-transparent" />
      <div className="relative flex items-start justify-between gap-4">
        <div><div className="mb-2 flex gap-2"><Badge tone="cyan">{detail.region.city}</Badge><Badge>v{detail.region.version}</Badge></div><h2 className="text-xl font-bold leading-7">{detail.region.name}</h2></div>
        <Link to={`/region/${detail.region.id}`} aria-label="查看区域详情" className="rounded-lg p-2 text-[#AAB4C8] hover:bg-white/10 hover:text-white"><ArrowUpRight size={20} /></Link>
      </div>
      <p className="relative mt-2 line-clamp-2 text-sm leading-6 text-[#AAB4C8]">{detail.region.description}</p>
    </div>
    {winner ? <div className="mx-4 rounded-2xl border border-lime/15 bg-gradient-to-br from-lime/[.09] to-transparent p-4">
      <div className="mb-3 flex items-center justify-between"><Badge tone="lime">当前胜出</Badge><Waveform active bars={12} /></div>
      <div className="flex items-center gap-3"><TrackArtwork src={winner.track.artworkUrl} title={winner.track.title} className="h-16 w-16" priority /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{winner.track.title}</p><p className="mt-1 truncate text-sm text-[#AAB4C8]">{winner.track.artist}</p><p className="mt-2 text-xs text-lime">{winner.supportCount} 张支持票</p></div></div>
    </div> : <div className="mx-4 rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-[#AAB4C8]">这里还没有胜出歌曲，第一首有效支持将决定配乐。</div>}
    <div className="flex items-center gap-4 px-5 py-4 text-xs text-[#8793A8]"><span className="flex items-center gap-1"><Music2 size={14} />{detail.region.candidateCount} 首候选</span><span className="flex items-center gap-1"><Users size={14} />{detail.region.totalVotes} 次参与</span><span>{detail.region.geometry.type === 'circle' ? '圆形区域' : '多边形区域'}</span></div>
    <div className="flex gap-2 border-t border-white/[.07] p-4"><Button variant="secondary" size="icon" onClick={() => playRegion(detail.region.id)} disabled={!winner} aria-label="试听当前配乐"><Play size={16} /></Button><Link to={`/region/${detail.region.id}`} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-violet px-4 text-sm font-semibold transition hover:bg-[#9D71F8]">探索候选<ArrowUpRight size={16} /></Link><Link to={`/propose/${detail.region.id}`} className="inline-flex h-10 items-center justify-center rounded-xl border border-white/10 bg-white/[.06] px-4 text-sm font-semibold transition hover:bg-white/[.12]">荐歌</Link></div>
  </Panel>;
}
