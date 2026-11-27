import { describe, expect, it } from 'vitest';
import { initialPlaybackState, isStaleSession, playbackReducer, type PlaybackState } from './playbackMachine';

const enter = (activated = true) => playbackReducer(initialPlaybackState, { type: 'ENTER', regionId: 'r1', trackId: 't1', activated });

describe('playback machine', () => {
  it('moves from preview to bound continuation or binding', () => {
    const previewing = playbackReducer(enter(), { type: 'PREVIEW_STARTED' });
    expect(previewing.status).toBe('previewing');
    expect(playbackReducer(previewing, { type: 'PREVIEW_ENDED', bound: true }).status).toBe('resolvingProviderTrack');
    expect(playbackReducer(previewing, { type: 'PREVIEW_ENDED', bound: false }).status).toBe('awaitingBinding');
  });

  it('requires activation before loading and supports every lifecycle state', () => {
    const waiting = enter(false);
    expect(waiting.status).toBe('awaitingUserActivation');
    expect(playbackReducer(waiting, { type: 'PREVIEW_LOADING' }).status).toBe('loadingPreview');
    const bound = playbackReducer(enter(), { type: 'BIND_REQUIRED' });
    expect(bound.status).toBe('awaitingBinding');
    expect(playbackReducer(bound, { type: 'RESOLVING' }).status).toBe('resolvingProviderTrack');
    expect(playbackReducer(bound, { type: 'FULL_REQUESTED', supportsSeek: true }).status).toBe('seeking');
    expect(playbackReducer(bound, { type: 'FULL_REQUESTED', supportsSeek: false }).status).toBe('requestingFullPlayback');
    expect(playbackReducer(bound, { type: 'FULL_STARTED' }).status).toBe('playingFull');
    expect(playbackReducer(bound, { type: 'PAUSE' }).status).toBe('paused');
    expect(playbackReducer(bound, { type: 'EXIT' }).status).toBe('outside');
    expect(playbackReducer(bound, { type: 'BLOCKED' }).status).toBe('blocked');
    expect(playbackReducer(bound, { type: 'FAIL', error: 'network' }).status).toBe('failed');
  });

  it('tracks position and distinguishes seek and full playback', () => {
    const entered = enter();
    expect(playbackReducer(entered, { type: 'POSITION', positionMs: 18400 }).previewPositionMs).toBe(18400);
    expect(playbackReducer(entered, { type: 'FULL_REQUESTED', supportsSeek: true }).status).toBe('seeking');
  });

  it('invalidates sessions changed by exit or track replacement', () => {
    const entered = enter();
    const exited = playbackReducer(entered, { type: 'EXIT' });
    expect(isStaleSession(exited, entered.session, 'r1', 't1')).toBe(true);
    expect(isStaleSession(entered, entered.session, 'r2', 't1')).toBe(true);
    expect(isStaleSession(entered, entered.session, 'r1', 't2')).toBe(true);
    expect(isStaleSession(entered, entered.session, 'r1', 't1')).toBe(false);
  });

  it('keeps unknown events idempotent', () => {
    const state = enter();
    expect(playbackReducer(state, { type: 'UNKNOWN' } as any)).toBe(state as PlaybackState);
  });
});
