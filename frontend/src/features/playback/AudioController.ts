export interface AudioStartOptions {
  url: string;
  startSeconds?: number;
  stopAfterSeconds?: number;
  onPlay: () => void;
  onTime: (seconds: number) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}

export class AudioController {
  private audio: HTMLAudioElement | null = null;
  private stopAfter: number | undefined;

  start(options: AudioStartOptions): Promise<void> {
    this.stop();
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = options.url;
    this.audio = audio;
    this.stopAfter = options.stopAfterSeconds;
    let seekApplied = false;
    const applySeek = () => {
      if (seekApplied || !options.startSeconds) return;
      audio.currentTime = Math.min(options.startSeconds, Number.isFinite(audio.duration) ? audio.duration : options.startSeconds);
      seekApplied = true;
    };
    audio.addEventListener('loadedmetadata', applySeek, { once: true });
    audio.onplay = options.onPlay;
    audio.ontimeupdate = () => {
      options.onTime(audio.currentTime);
      if (this.stopAfter !== undefined && audio.currentTime >= this.stopAfter) options.onEnd();
    };
    audio.onended = options.onEnd;
    audio.onerror = () => options.onError('音频加载失败，请检查网络或试听可用性。');
    return audio.play().then(() => {
      applySeek();
      if (this.stopAfter !== undefined && audio.currentTime >= this.stopAfter) options.onEnd();
    });
  }

  stop(): void {
    if (!this.audio) return;
    this.audio.onplay = null;
    this.audio.ontimeupdate = null;
    this.audio.onended = null;
    this.audio.onerror = null;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.audio = null;
    this.stopAfter = undefined;
  }

  pause(): void { this.audio?.pause(); }
  resume(): Promise<void> { return this.audio ? this.audio.play() : Promise.reject(new Error('没有可恢复的音频。')); }
  get paused(): boolean { return this.audio?.paused ?? true; }
  get currentTime(): number { return this.audio?.currentTime ?? 0; }
}
