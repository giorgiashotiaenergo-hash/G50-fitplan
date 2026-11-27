// Synthesized Web Audio cues for gym timer, countdown, and completion
class SoundEffects {
  private ctx: AudioContext | null = null;
  private soundEnabled: boolean = true;

  constructor() {
    // AudioContext will be initialized on first user interaction
  }

  public setEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  public isEnabled(): boolean {
    return this.soundEnabled;
  }

  private getContext(): AudioContext | null {
    if (!this.soundEnabled) return null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.ctx && AudioCtx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  // Short click/tick sound
  public playTick() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);

      if ('vibrate' in navigator) {
        navigator.vibrate(20);
      }
    } catch {
      // Ignore audio errors gracefully
    }
  }

  // Timer complete sound (double alert beep)
  public playTimerAlert() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [0, 0.15, 0.3].forEach((delay, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 2 ? 880 : 784, now + delay);
        gain.gain.setValueAtTime(0.2, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.12);
      });

      if ('vibrate' in navigator) {
        navigator.vibrate([100, 50, 150]);
      }
    } catch {
      // Ignore
    }
  }

  // Set / Exercise completion triumph chord
  public playCompleteChord() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.18, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.35);
      });

      if ('vibrate' in navigator) {
        navigator.vibrate([40, 30, 80]);
      }
    } catch {
      // Ignore
    }
  }

  // Big celebratory sound for completing an entire workout
  public playWorkoutFinish() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.25, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.6);
      });

      if ('vibrate' in navigator) {
        navigator.vibrate([100, 50, 100, 50, 250]);
      }
    } catch {
      // Ignore
    }
  }

  // Synthesized soft applause burst for mid/final set celebrations
  public playApplauseBurst(strong = false) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const claps = strong ? 7 : 4;
      for (let i = 0; i < claps; i++) {
        const delay = i * (strong ? 0.095 : 0.12);
        const bufferSize = Math.floor(ctx.sampleRate * 0.065);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let j = 0; j < bufferSize; j++) {
          data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufferSize * 0.28));
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1100 + (i % 3) * 260, now + delay);
        filter.Q.setValueAtTime(1.4, now + delay);

        const gain = ctx.createGain();
        const peak = strong ? 0.22 : 0.14;
        gain.gain.setValueAtTime(peak, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.065);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(now + delay);
      }

      if ('vibrate' in navigator) {
        navigator.vibrate(strong ? [40, 30, 50, 30, 90] : [30, 25, 40]);
      }
    } catch {
      // Ignore
    }
  }
}

export const sound = new SoundEffects();
