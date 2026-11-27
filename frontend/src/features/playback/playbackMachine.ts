export type PlaybackStatus =
  | 'idle' | 'outside' | 'inside' | 'awaitingUserActivation' | 'loadingPreview'
  | 'previewing' | 'awaitingBinding' | 'resolvingProviderTrack'
  | 'requestingFullPlayback' | 'seeking' | 'playingFull' | 'paused'
  | 'blocked' | 'failed' | 'exiting';

export interface PlaybackState {
  status: PlaybackStatus;
  session: number;
  regionId: string | null;
  trackId: string | null;
  previewPositionMs: number;
  error: string | null;
}

export type PlaybackEvent =
  | { type: 'ENTER'; regionId: string; trackId: string; activated: boolean }
  | { type: 'PREVIEW_LOADING' }
  | { type: 'PREVIEW_STARTED' }
  | { type: 'POSITION'; positionMs: number }
  | { type: 'PREVIEW_ENDED'; bound: boolean }
  | { type: 'RESOLVING' }
  | { type: 'FULL_REQUESTED'; supportsSeek: boolean }
  | { type: 'FULL_STARTED' }
  | { type: 'BIND_REQUIRED' }
  | { type: 'PAUSE' }
  | { type: 'EXIT' }
  | { type: 'BLOCKED' }
  | { type: 'FAIL'; error: string };

export const initialPlaybackState: PlaybackState = {
  status: 'idle', session: 0, regionId: null, trackId: null, previewPositionMs: 0, error: null
};

export function playbackReducer(state: PlaybackState, event: PlaybackEvent): PlaybackState {
  switch (event.type) {
    case 'ENTER':
      return {
        ...initialPlaybackState,
        session: state.session + 1,
        regionId: event.regionId,
        trackId: event.trackId,
        status: event.activated ? 'loadingPreview' : 'awaitingUserActivation'
      };
    case 'PREVIEW_LOADING': return { ...state, status: 'loadingPreview', error: null };
    case 'PREVIEW_STARTED': return { ...state, status: 'previewing', error: null };
    case 'POSITION': return { ...state, previewPositionMs: event.positionMs };
    case 'PREVIEW_ENDED': return { ...state, status: event.bound ? 'resolvingProviderTrack' : 'awaitingBinding' };
    case 'RESOLVING': return { ...state, status: 'resolvingProviderTrack', error: null };
    case 'FULL_REQUESTED': return { ...state, status: event.supportsSeek ? 'seeking' : 'requestingFullPlayback' };
    case 'FULL_STARTED': return { ...state, status: 'playingFull', error: null };
    case 'BIND_REQUIRED': return { ...state, status: 'awaitingBinding' };
    case 'PAUSE': return { ...state, status: 'paused' };
    case 'EXIT': return { ...initialPlaybackState, session: state.session + 1, status: 'outside' };
    case 'BLOCKED': return { ...state, status: 'blocked', error: '浏览器阻止了自动播放，请手动继续。' };
    case 'FAIL': return { ...state, status: 'failed', error: event.error };
    default: return state;
  }
}

export function isStaleSession(state: PlaybackState, session: number, regionId: string, trackId: string): boolean {
  return state.session !== session || state.regionId !== regionId || state.trackId !== trackId;
}
