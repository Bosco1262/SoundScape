import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioController } from './AudioController';

class FakeAudio {
  static current: FakeAudio | null = null;
  src = '';
  paused = true;
  currentTime = 0;
  duration = 120;
  preload = '';
  onplay: (() => void) | null = null;
  ontimeupdate: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  listeners = new Map<string, () => void>();
  constructor() { FakeAudio.current = this; }
  addEventListener(name: string, callback: () => void) { this.listeners.set(name, callback); }
  removeAttribute() { this.src = ''; }
  load() {}
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

const callbacks = () => ({ onPlay: vi.fn(), onTime: vi.fn(), onEnd: vi.fn(), onError: vi.fn() });

describe('AudioController', () => {
  beforeEach(() => vi.stubGlobal('Audio', FakeAudio));
  afterEach(() => vi.unstubAllGlobals());

  it('starts one audio, reports time, seeks and enforces preview stop', async () => {
    const controller = new AudioController();
    const handlers = callbacks();
    await controller.start({ url: 'https://media.example/track.mp3', startSeconds: 30, stopAfterSeconds: 30, ...handlers });
    const audio = FakeAudio.current!;
    expect(audio.src).toContain('track.mp3');
    audio.listeners.get('loadedmetadata')?.();
    expect(audio.currentTime).toBe(30);
    audio.onplay?.();
    expect(handlers.onPlay).toHaveBeenCalledOnce();
    audio.currentTime = 12;
    audio.ontimeupdate?.();
    expect(handlers.onTime).toHaveBeenCalledWith(12);
    audio.currentTime = 31;
    audio.ontimeupdate?.();
    expect(handlers.onEnd).toHaveBeenCalled();
    expect(controller.paused).toBe(false);
    controller.pause();
    expect(controller.paused).toBe(true);
    await controller.resume();
    expect(controller.paused).toBe(false);
  });

  it('stops audio, removes handlers and rejects resume without media', async () => {
    const controller = new AudioController();
    await controller.start({ url: 'https://media.example/track.mp3', ...callbacks() });
    const audio = FakeAudio.current!;
    controller.stop();
    expect(audio.onplay).toBeNull();
    expect(audio.src).toBe('');
    await expect(controller.resume()).rejects.toThrow('没有可恢复的音频');
  });

  it('surfaces media errors', async () => {
    const controller = new AudioController();
    const handlers = callbacks();
    await controller.start({ url: 'https://media.example/track.mp3', ...handlers });
    FakeAudio.current!.onerror?.();
    expect(handlers.onError).toHaveBeenCalledWith(expect.stringContaining('音频加载失败'));
  });
});
