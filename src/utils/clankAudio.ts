/**
 * Plays a single brief, real CC0 recorded glass-on-stone impact sample
 * trimmed to an isolated transient (~86ms) bundled in `/public/audio/`.
 * Uses Web Audio BufferSource (one-shot playback, zero synthesis, zero looping).
 */
class ClankAudioPlayer {
  private ctx: AudioContext | null = null;
  private softBuffer: AudioBuffer | null = null;
  private hardBuffer: AudioBuffer | null = null;
  private loadingPromise: Promise<void> | null = null;
  private lastPlayed = 0;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!this.loadingPromise) {
      this.loadingPromise = this.preload(ctx);
    }
  }

  private async preload(ctx: AudioContext): Promise<void> {
    try {
      const [softRes, hardRes] = await Promise.all([
        fetch('/audio/bottle-clink-soft.mp3'),
        fetch('/audio/bottle-clank.mp3'),
      ]);
      const [softArr, hardArr] = await Promise.all([
        softRes.arrayBuffer(),
        hardRes.arrayBuffer(),
      ]);
      const [softBuf, hardBuf] = await Promise.all([
        ctx.decodeAudioData(softArr),
        ctx.decodeAudioData(hardArr),
      ]);
      this.softBuffer = softBuf;
      this.hardBuffer = hardBuf;
    } catch {
      // Gracefully ignore decode/network edge cases
    }
  }

  /**
   * Fires exactly ONE brief isolated glass impact transient scaled to impact force (0..1).
   */
  public play(intensity: number): void {
    const now = performance.now();
    // Guard against simultaneous X+Z edge contact on the exact same collision
    if (now - this.lastPlayed < 110) return;

    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;

    const clamped = Math.max(0.08, Math.min(1.0, intensity));
    const buffer = clamped >= 0.48 ? this.hardBuffer : this.softBuffer;
    if (!buffer) {
      this.unlock();
      return;
    }

    this.lastPlayed = now;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = false;
    // Heavier hits drop slightly in pitch; subtle random micro-variation feels organic
    const pitchBase = clamped >= 0.48 ? 0.96 - clamped * 0.08 : 1.02 - clamped * 0.05;
    source.playbackRate.value = pitchBase + (Math.random() - 0.5) * 0.06;

    const gain = ctx.createGain();
    const vol = Math.pow(clamped, 1.35) * 0.72;
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(buffer.duration, 0.09 + clamped * 0.04));

    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(t);
  }
}

export const clankAudio = new ClankAudioPlayer();
