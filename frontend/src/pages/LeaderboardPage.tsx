import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Award, MapPin, Music2, Trophy, Users } from 'lucide-react';
import { api } from '../services/api';
import { useSettings } from '../services/market';
import { Badge, Panel } from '../components/Panel';
import { TrackArtwork } from '../components/TrackArtwork';

export default function LeaderboardPage() {
  const { market } = useSettings();
  const [type, setType] = useState<'tracks' | 'architects'>('tracks');
  const { data, isLoading } = useQuery({ queryKey: ['leaderboard', market, type], queryFn: () => api.leaderboard(market, type) });
  const items = data?.items ?? [];
  const top = items.slice(0, 3);
  return <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><Badge tone="lime"><Trophy size={12} />社区共鸣榜</Badge><h1 className="mt-3 text-3xl font-bold">这座城市，正在循环什么</h1><p className="mt-2 text-sm text-[#AAB4C8]">{market === 'cn' ? '中国大陆' : '海外'} · 仅统计有效提议与支持票，不使用位置或播放历史。</p></div><div className="flex rounded-xl border border-white/10 bg-white/[.04] p-1"><button onClick={() => setType('tracks')} className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm transition ${type === 'tracks' ? 'bg-violet text-white' : 'text-[#AAB4C8]'}`}><Music2 size={16} />热门歌曲</button><button onClick={() => setType('architects')} className={`flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm transition ${type === 'architects' ? 'bg-violet text-white' : 'text-[#AAB4C8]'}`}><Users size={16} />声景设计师</button></div></div>
    {isLoading ? <Panel className="mt-7 h-64 animate-pulse" /> : items.length === 0 ? <Panel className="mt-7 p-10 text-center"><Trophy className="mx-auto mb-4 text-violet" size={34} /><h2 className="text-lg font-semibold">榜单正在等待第一段共鸣</h2><p className="mt-2 text-sm text-[#AAB4C8]">为附近区域荐歌并投票，即可形成城市榜单。</p><Link to="/" className="mt-5 inline-flex text-cyan">回到地图</Link></Panel> : <>
      <section className="mt-7 grid gap-3 md:grid-cols-3" aria-label="前三名">{top.map((item, index) => <article key={item.id} className={`relative overflow-hidden rounded-3xl border p-5 ${index === 0 ? 'border-lime/25 bg-gradient-to-br from-lime/[.12] to-[#101827]' : 'border-white/[.08] bg-[#101827]'}`}><span className="absolute right-4 top-3 font-mono text-5xl font-black text-white/[.06]">0{index + 1}</span><Award className={index === 0 ? 'text-lime' : 'text-violet'} size={24} /><div className="mt-6 flex items-center gap-3">{type === 'tracks' ? <TrackArtwork src={item.artworkUrl} title={item.name} className="h-14 w-14" /> : <span className="flex h-14 w-14 items-center justify-center rounded-full bg-violet/20 text-lg font-bold text-[#C4B5FD]">{item.name.slice(0, 1)}</span>}<div className="min-w-0"><h2 className="truncate font-bold">{item.name}</h2><p className="mt-1 truncate text-xs text-[#AAB4C8]">{type === 'tracks' ? item.artist : `${item.proposals} 个声景提议`}</p></div></div><p className="mt-5 text-sm text-lime">{item.support} 次支持</p></article>)}</section>
      <Panel className="mt-5 overflow-hidden"><div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4"><h2 className="font-semibold">完整排名</h2><span className="text-xs text-[#8793A8]">确定性排序 · 实时聚合</span></div><div className="flex flex-col">{items.map((item) => <div key={item.id} className="flex items-center gap-4 border-b border-white/[.05] px-4 py-3 last:border-0 hover:bg-white/[.025]"><span className={`w-8 font-mono text-sm ${item.rank <= 3 ? 'text-lime' : 'text-[#8793A8]'}`}>{String(item.rank).padStart(2, '0')}</span>{type === 'tracks' && <TrackArtwork src={item.artworkUrl} title={item.name} className="h-11 w-11" />}<div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.name}</p><p className="mt-1 text-xs text-[#8793A8]">{type === 'tracks' ? item.artist : `${item.proposals} 个提议 · ${item.support} 次支持`}</p></div>{type === 'tracks' && <span className="hidden items-center gap-1 text-xs text-[#8793A8] sm:flex"><MapPin size={13} />区域配乐候选</span>}<span className="text-sm text-cyan">{item.support}</span>{type === 'tracks' && <Link to={`/region/${item.regionId}`} aria-label={`查看${item.name}所在区域`} className="rounded-lg p-2 text-[#AAB4C8] hover:bg-white/10 hover:text-white"><ArrowUpRight size={17} /></Link>}</div>)}</div></Panel>
    </>}
  </main>;
}
