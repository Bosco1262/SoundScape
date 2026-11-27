import { Link2, LoaderCircle, LocateFixed, MapPin, Pause, Play, Square } from 'lucide-react';
import { usePlayback } from '../features/playback/PlaybackProvider';
import { TrackArtwork } from './TrackArtwork';
import { Badge, Waveform } from './Panel';
import { Button } from './Button';

const statusLabels: Record<string, string> = {
  idle: '等待进入区域', outside: '区域外', inside: '区域内', awaitingUserActivation: '等待启用声音',
  loadingPreview: '加载试听', previewing: '30 秒试听', awaitingBinding: '等待绑定服务',
  resolvingProviderTrack: '确认跨商曲目', requestingFullPlayback: '连接完整播放', seeking: '定位续播位置',
  playingFull: '完整播放', paused: '已暂停', blocked: '需要手动播放', failed: '播放失败', exiting: '退出区域'
};

export function PlayerBar() {
  const { state, current, message, locationStatus, locationEnabled, overlapOptions, canContinue, enableLocation, disableLocation, stop, pause, resume, continueFull, requestBinding, selectOverlap } = usePlayback();
  const isPlaying = state.status === 'previewing' || state.status === 'playingFull';
  const isLoading = ['loadingPreview', 'resolvingProviderTrack', 'requestingFullPlayback', 'seeking'].includes(state.status);
  const progress = current ? Math.min(100, (state.previewPositionMs / (state.status === 'playingFull' ? current.track.durationMs : 30000)) * 100) : 0;
  return <section aria-label="声景播放器" className="fixed inset-x-3 bottom-[84px] z-[60] overflow-hidden rounded-2xl border border-white/10 bg-[#101827]/95 shadow-[0_18px_60px_rgba(0,0,0,.45)] backdrop-blur-2xl lg:bottom-4 lg:left-1/2 lg:right-auto lg:w-[min(760px,calc(100%-48px))] lg:-translate-x-1/2">
    <div className="h-[2px] bg-white/[.05]"><div className="h-full bg-gradient-to-r from-violet to-cyan transition-[width] duration-200" style={{ width: `${progress}%` }} /></div>
    <div className="flex items-center gap-2 p-3 sm:gap-3">
      {current ? <TrackArtwork src={current.track.artworkUrl} title={current.track.title} className="h-12 w-12" priority /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet/15 text-[#C4B5FD]"><LocateFixed size={19} /></span>}
      <div className="min-w-0 flex-1">{current ? <><div className="flex items-center gap-2"><p className="truncate text-sm font-semibold">{current.track.title}</p><Badge tone={state.status === 'failed' || state.status === 'blocked' ? 'rose' : state.status === 'playingFull' ? 'lime' : 'cyan'}>{statusLabels[state.status]}</Badge></div><p className="mt-1 flex items-center gap-1 truncate text-[11px] text-[#8793A8]"><MapPin size={11} />{current.detail.region.name}<span className="hidden sm:inline">· {current.track.artist}</span></p></> : <><p className="text-sm font-semibold">进入区域，听见社区的选择</p><p className="mt-1 truncate text-[11px] text-[#8793A8]">{locationStatus} · 也可在区域卡片手动试听</p></>}{message && <p className="mt-1 truncate text-[10px] text-cyan" title={message}>{message}</p>}</div>
      {current && <div className="hidden sm:block"><Waveform active={isPlaying} bars={10} /></div>}
      {overlapOptions.length > 0 && <select aria-label="选择重叠区域" defaultValue="" onChange={(event) => { if (event.target.value) selectOverlap(event.target.value); }} className="hidden h-9 max-w-36 rounded-lg border border-cyan/20 bg-[#182235] px-2 text-xs outline-none md:block"><option value="" disabled>选择区域</option>{overlapOptions.map(({ region }) => <option key={region.id} value={region.id}>{region.name}</option>)}</select>}
      {current && (state.status === 'awaitingBinding' ? <Button size="sm" onClick={requestBinding}><Link2 size={15} /><span className="hidden sm:inline">绑定续播</span></Button> : canContinue ? <Button size="sm" onClick={continueFull}><Link2 size={15} />继续</Button> : <Button size="icon" variant="secondary" onClick={isPlaying ? pause : resume} disabled={isLoading} aria-label={isPlaying ? '暂停' : '继续播放'}>{isLoading ? <LoaderCircle size={18} className="animate-spin" /> : isPlaying ? <Pause size={18} /> : <Play size={18} />}</Button>)}
      <Button size={current ? 'icon' : 'sm'} variant={locationEnabled ? 'secondary' : 'primary'} onClick={locationEnabled ? disableLocation : enableLocation} aria-label={locationEnabled ? '关闭区域定位' : '启用区域定位'}><LocateFixed size={15} /><span className={current ? 'hidden' : 'hidden sm:inline'}>{locationEnabled ? '关闭定位' : '启用定位'}</span></Button>
      {current && <Button size="icon" variant="ghost" onClick={stop} aria-label="停止播放"><Square size={15} /></Button>}
    </div>
  </section>;
}
