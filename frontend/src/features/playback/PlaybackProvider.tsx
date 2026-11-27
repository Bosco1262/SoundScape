import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MusicBinding, Position, Region, RegionDetail, Track } from '@soundscape/contracts';
import { api, winningCandidate } from '../../services/api';
import { useAuth } from '../../services/auth';
import { useSettings } from '../../services/market';
import { containsPosition, selectNearestRegion, selectOverlapRegion, type RegionMatch } from '../location/geo';
import { AudioController } from './AudioController';
import { initialPlaybackState, playbackReducer, type PlaybackState } from './playbackMachine';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { AuthModal } from '../../components/AuthModal';

interface CurrentPlayback { detail: RegionDetail; track: Track }
interface PlaybackContextValue {
  state: PlaybackState;
  current: CurrentPlayback | null;
  message: string;
  locationStatus: string;
  locationEnabled: boolean;
  overlapOptions: RegionMatch[];
  canContinue: boolean;
  enableLocation: () => void;
  disableLocation: () => void;
  playRegion: (regionId: string) => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  continueFull: () => void;
  requestBinding: () => void;
  bindDemo: () => void;
  selectOverlap: (regionId: string) => void;
}
const PlaybackContext = createContext<PlaybackContextValue | null>(null);

export function PlaybackProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { market, strategy, autoContinue } = useSettings();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducerWithState();
  const [current, setCurrent] = useState<CurrentPlayback | null>(null);
  const [message, setMessage] = useState('');
  const [locationStatus, setLocationStatus] = useState('位置未启用');
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [overlapOptions, setOverlapOptions] = useState<RegionMatch[]>([]);
  const [canContinue, setCanContinue] = useState(false);
  const [bindingOpen, setBindingOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const audioRef = useRef<AudioController | null>(null);
  if (!audioRef.current) audioRef.current = new AudioController();
  const sessionRef = useRef(0);
  const watchRef = useRef<number | null>(null);
  const currentRef = useRef<CurrentPlayback | null>(null);
  const pendingDetailRef = useRef<RegionDetail | null>(null);
  const modeRef = useRef<'preview' | 'full'>('preview');
  const lastPositionRef = useRef<Position | null>(null);
  const enteredAtRef = useRef(new Map<string, number>());
  const confirmRef = useRef({ id: '', count: 0, exits: 0 });
  const regions = useQuery({ queryKey: ['playback-regions', market], queryFn: ({ signal }) => api.regions(market, undefined, signal), staleTime: 30_000 });
  const bindings = useQuery({ queryKey: ['bindings'], queryFn: api.bindings, enabled: Boolean(user) });
  const regionsRef = useRef<Region[]>([]);
  regionsRef.current = regions.data?.items ?? [];
  const actionsRef = useRef<any>({});

  function stop() {
    sessionRef.current += 1;
    audioRef.current?.stop();
    currentRef.current = null;
    pendingDetailRef.current = null;
    setCurrent(null); setCanContinue(false); setBindingOpen(false); setOverlapOptions([]);
    dispatch({ type: 'EXIT' });
  }
  function fail(text: string, blocked = false) {
    setMessage(text);
    if (blocked) dispatch({ type: 'BLOCKED' }); else dispatch({ type: 'FAIL', error: text });
  }
  function startPreview(detail: RegionDetail) {
    const winner = winningCandidate(detail);
    if (!winner) { fail('这个区域还没有生效配乐。'); return; }
    const ref = winner.track.providerRefs.find((entry) => entry.previewUrl);
    if (!ref?.previewUrl) { fail('当前歌曲没有可用的试听片段。'); return; }
    const session = ++sessionRef.current;
    audioRef.current?.stop();
    const next = { detail, track: winner.track };
    currentRef.current = next; pendingDetailRef.current = detail; setCurrent(next); setCanContinue(false); setMessage('');
    modeRef.current = 'preview';
    dispatch({ type: 'ENTER', regionId: detail.region.id, trackId: winner.track.id, activated: true });
    audioRef.current!.start({
      url: ref.previewUrl, stopAfterSeconds: 30,
      onPlay: () => { if (session === sessionRef.current) dispatch({ type: 'PREVIEW_STARTED' }); },
      onTime: (seconds) => { if (session === sessionRef.current) dispatch({ type: 'POSITION', positionMs: seconds * 1000 }); },
      onEnd: () => { if (session === sessionRef.current) actionsRef.current.finishPreview(session); },
      onError: (text: string) => { if (session === sessionRef.current) fail(text); }
    }).catch((error: Error) => {
      if (session !== sessionRef.current) return;
      if (error.name === 'NotAllowedError') fail('浏览器阻止了自动播放，请点击继续。', true);
      else fail(`试听无法开始：${error.message}`);
    });
  }
  function playRegion(regionId: string) {
    const request = ++sessionRef.current;
    audioRef.current?.stop(); setMessage('正在确认区域当前配乐…');
    api.region(regionId).then((detail) => {
      if (request === sessionRef.current) startPreview(detail);
    }).catch((error: Error) => { if (request === sessionRef.current) fail(error.message); });
  }
  function continueFull(detail: RegionDetail, session: number, override?: MusicBinding[]) {
    if (session !== sessionRef.current) return;
    const accounts = (override ?? bindings.data?.items ?? []).filter((entry) => entry.status === 'connected');
    if (!accounts.length) { pendingDetailRef.current = detail; dispatch({ type: 'BIND_REQUIRED' }); setBindingOpen(true); return; }
    dispatch({ type: 'RESOLVING' });
    const winner = winningCandidate(detail);
    if (!winner) { stop(); return; }
    let selectedRef: Track['providerRefs'][number] | undefined;
    for (const account of accounts) {
      const found = winner.track.providerRefs.find((ref) => ref.provider === account.provider && ref.previewUrl);
      if (found) { selectedRef = found; break; }
    }
    if (!selectedRef) { fail('已绑定服务没有这首歌曲的已确认映射。可重新试听或绑定其他服务。'); return; }
    if (selectedRef.provider !== 'demo') { fail('该服务商的 Web 播放适配器尚未完成真实账号验证。'); return; }
    const supportsSeek = selectedRef.supportsSeek;
    modeRef.current = 'full'; setCanContinue(false); pendingDetailRef.current = detail;
    if (!supportsSeek) setMessage('当前服务不支持定位续播，将从头播放。'); else setMessage('正在从试听位置续播…');
    dispatch({ type: 'FULL_REQUESTED', supportsSeek });
    audioRef.current!.start({
      url: selectedRef.previewUrl!, startSeconds: supportsSeek ? 30 : 0,
      onPlay: () => { if (session === sessionRef.current) { dispatch({ type: 'FULL_STARTED' }); setMessage(supportsSeek ? '已从试听位置续播。' : '当前服务从头播放。'); } },
      onTime: (seconds) => { if (session === sessionRef.current) dispatch({ type: 'POSITION', positionMs: seconds * 1000 }); },
      onEnd: () => { if (session === sessionRef.current) { dispatch({ type: 'PAUSE' }); setMessage('完整播放已结束。'); } },
      onError: (text: string) => { if (session === sessionRef.current) fail(text); }
    }).catch((error: Error) => { if (session === sessionRef.current) fail(error.message, error.name === 'NotAllowedError'); });
  }
  function finishPreview(session: number) {
    if (session !== sessionRef.current) return;
    audioRef.current?.stop();
    const active = currentRef.current;
    if (!active) return;
    dispatch({ type: 'POSITION', positionMs: 30000 });
    api.region(active.detail.region.id).then((latest) => {
      if (session !== sessionRef.current) return;
      const winner = winningCandidate(latest);
      if (!winner) { stop(); return; }
      if (winner.track.id !== active.track.id) { setMessage('区域配乐已变化，正在播放最新胜曲。'); startPreview(latest); return; }
      currentRef.current = { detail: latest, track: winner.track }; setCurrent(currentRef.current);
      if (!autoContinue) { pendingDetailRef.current = latest; setCanContinue(true); dispatch({ type: 'PAUSE' }); setMessage('30 秒试听结束，点击继续以连接已绑定服务。'); }
      else continueFull(latest, session);
    }).catch((error: Error) => { if (session === sessionRef.current) fail(`续播前校验失败：${error.message}`); });
  }
  actionsRef.current = { finishPreview, continueFull };

  function processPosition(position: Position) {
    lastPositionRef.current = position;
    const now = Date.now();
    const matches = regionsRef.current.filter((region) => containsPosition(region.geometry, position)).map((region) => ({ region, enteredAt: enteredAtRef.current.get(region.id) ?? now }));
    const activeIds = new Set(matches.map((match) => match.region.id));
    for (const [id] of enteredAtRef.current) if (!activeIds.has(id)) enteredAtRef.current.delete(id);
    matches.forEach((match) => { if (!enteredAtRef.current.has(match.region.id)) enteredAtRef.current.set(match.region.id, now); });
    if (!matches.length) {
      setOverlapOptions([]); setLocationStatus('当前不在已规划区域内');
      if (currentRef.current && ++confirmRef.current.exits >= 2) stop();
      return;
    }
    confirmRef.current.exits = 0;
    if (strategy === 'manual' && matches.length > 1) { setOverlapOptions(matches); setLocationStatus('发现重叠区域，请手动选择'); return; }
    setOverlapOptions([]);
    const target = strategy === 'nearest_center' ? selectNearestRegion(matches, position) : selectOverlapRegion(matches, strategy === 'manual' ? 'keep_current' : strategy, currentRef.current?.detail.region.id);
    if (!target || currentRef.current?.detail.region.id === target.region.id) return;
    if (confirmRef.current.id === target.region.id) confirmRef.current.count += 1;
    else confirmRef.current = { id: target.region.id, count: 1, exits: 0 };
    setLocationStatus(`正在确认进入 ${target.region.name}`);
    if (confirmRef.current.count >= 2) playRegion(target.region.id);
  }
  actionsRef.current.processPosition = processPosition;
  function enableLocation() {
    if (!navigator.geolocation) { setLocationStatus('此浏览器不支持定位，可手动试听'); return; }
    setLocationEnabled(true); setLocationStatus('正在请求定位权限…');
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = navigator.geolocation.watchPosition((position) => {
      if (position.coords.accuracy > 200) { setLocationStatus('定位精度较低，等待更准确的信号'); return; }
      actionsRef.current.processPosition([position.coords.longitude, position.coords.latitude]);
    }, (error) => setLocationStatus(`定位不可用：${error.message}。仍可手动试听。`), { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 });
  }
  function disableLocation() {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null; setLocationEnabled(false); setLocationStatus('位置未启用'); stop();
  }
  function pause() { audioRef.current?.pause(); dispatch({ type: 'PAUSE' }); }
  function resume() {
    audioRef.current?.resume().then(() => dispatch({ type: modeRef.current === 'full' ? 'FULL_STARTED' : 'PREVIEW_STARTED' })).catch((error: Error) => fail(error.message, true));
  }
  function bindDemo() {
    if (!user) { setBindingOpen(false); setLoginOpen(true); return; }
    api.bind('demo').then(({ binding }) => {
      const next = [binding, ...(bindings.data?.items ?? []).filter((entry) => entry.provider !== 'demo')];
      queryClient.setQueryData(['bindings'], { items: next });
      setBindingOpen(false); setMessage('演示服务已绑定。');
      const detail = pendingDetailRef.current ?? currentRef.current?.detail;
      if (detail) continueFull(detail, sessionRef.current, next);
    }).catch((error: Error) => fail(error.message));
  }
  useEffect(() => {
    if (lastPositionRef.current) processPosition(lastPositionRef.current);
  }, [strategy]);
  useEffect(() => {
    if (user && state.status === 'awaitingBinding' && pendingDetailRef.current) setBindingOpen(true);
  }, [user, state.status]);
  useEffect(() => {
    const visibility = () => {
      if (document.hidden && audioRef.current && !audioRef.current.paused) { audioRef.current.pause(); dispatch({ type: 'PAUSE' }); setMessage('页面进入后台，播放已暂停。'); }
      else if (!document.hidden && locationEnabled) setLocationStatus('页面已恢复，重新确认位置后可一键继续。');
    };
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, [locationEnabled]);
  useEffect(() => () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    audioRef.current?.stop();
  }, []);

  return <PlaybackContext.Provider value={{ state, current, message, locationStatus, locationEnabled, overlapOptions, canContinue, enableLocation, disableLocation, playRegion, stop, pause, resume, continueFull: () => { const detail = pendingDetailRef.current ?? currentRef.current?.detail; if (detail) continueFull(detail, sessionRef.current); }, requestBinding: () => setBindingOpen(true), bindDemo, selectOverlap: playRegion }}>
    {children}
    <Modal open={bindingOpen} onClose={() => setBindingOpen(false)} title="续接音乐服务"><div className="flex flex-col gap-4"><p className="text-sm leading-6 text-[#AAB4C8]">30 秒试听已结束。绑定服务后，只会通过当前 Track 的已确认映射续播，不会静默替换歌曲。</p><Button onClick={bindDemo}>绑定 Mock Continuation 并续播</Button><p className="text-xs leading-5 text-[#8793A8]">这是明确标注的演示服务。真实 Spotify、Apple、QQ 音乐或网易云需账号与服务端授权。</p></div></Modal>
    <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} />
  </PlaybackContext.Provider>;
}

function useReducerWithState() {
  const [state, dispatchRaw] = useState(initialPlaybackState);
  const dispatch = (event: any) => dispatchRaw((current) => playbackReducer(current, event));
  return [state, dispatch] as const;
}

export function usePlayback(): PlaybackContextValue {
  const value = useContext(PlaybackContext);
  if (!value) throw new Error('usePlayback must be used inside PlaybackProvider');
  return value;
}
