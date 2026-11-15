export type MusicTrackId = 'lounge' | 'turbo' | 'chill';

export interface MusicTrackOption {
  id: MusicTrackId;
  name: string;
  bpm: number;
  mood: string;
}

export const MUSIC_TRACKS: MusicTrackOption[] = [
  { id: 'lounge', name: 'Skyline Lounge', bpm: 108, mood: 'Warm synth chords & groove' },
  { id: 'turbo', name: 'Turbo Runway', bpm: 124, mood: 'Upbeat arcade pulse' },
  { id: 'chill', name: 'Midnight Radar', bpm: 92, mood: 'Ambient deep flight' },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private musicTrack: MusicTrackId = 'lounge';
  private musicVolume = 0.4;
  private loopTimer: number | null = null;
  private stepIndex = 0;
  private unlockBound = false;

  public bindAutoStart() {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    const onFirstGesture = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', onFirstGesture);
        window.removeEventListener('keydown', onFirstGesture);
        window.removeEventListener('touchstart', onFirstGesture);
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true });
  }

  private ensureContext(requireGesture = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      if (requireGesture) return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.32 : 0;
      this.musicGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && this.loopTimer === null) {
      this.startMusicLoop();
    }
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    const now = ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);

    if (enabled) {
      this.musicGain.gain.linearRampToValueAtTime(this.musicVolume * 0.32, now + 0.25);
      this.startMusicLoop();
    } else {
      this.musicGain.gain.linearRampToValueAtTime(0, now + 0.18);
      this.stopMusicLoop();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicTrack(track: MusicTrackId) {
    this.musicTrack = track;
    this.stepIndex = 0;
    if (this.musicEnabled) {
      this.stopMusicLoop();
      this.startMusicLoop();
    }
  }

  public getMusicTrack(): MusicTrackId {
    return this.musicTrack;
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.musicGain && this.musicEnabled) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
      this.musicGain.gain.linearRampToValueAtTime(this.musicVolume * 0.32, now + 0.08);
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  private startMusicLoop() {
    if (this.loopTimer !== null || typeof window === 'undefined') return;
    const trackMeta = MUSIC_TRACKS.find((t) => t.id === this.musicTrack) || MUSIC_TRACKS[0];
    const stepMs = (60 / trackMeta.bpm / 2) * 1000; // Eighth-note pulse

    this.scheduleMusicStep();
    this.loopTimer = window.setInterval(() => {
      if (this.musicEnabled) {
        this.scheduleMusicStep();
      }
    }, stepMs);
  }

  private stopMusicLoop() {
    if (this.loopTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private scheduleMusicStep() {
    const ctx = this.ctx;
    const dest = this.musicGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = this.stepIndex % 16;
    this.stepIndex += 1;

    if (this.musicTrack === 'lounge') {
      // Smooth warm ambient sub-bass + soft lowpass pads + gentle chime arp
      const bassNotes = [110, 0, 0, 110, 130.81, 0, 98, 0, 87.31, 0, 0, 87.31, 98, 0, 110, 0];
      const arpNotes = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 493.88];
      const bass = bassNotes[step];
      if (bass > 0) {
        this.playTone(ctx, dest, bass, 'sine', now, 0.38, 0.26, 320);
      }
      if (step % 2 === 0) {
        const arp = arpNotes[(step / 2) % arpNotes.length];
        this.playTone(ctx, dest, arp, 'sine', now, 0.3, 0.11, 1400);
      }
      if (step % 4 === 0) {
        // Warm pad chord root+5th
        this.playTone(ctx, dest, 220, 'sine', now, 0.65, 0.11, 900);
        this.playTone(ctx, dest, 329.63, 'sine', now, 0.65, 0.08, 900);
      }
    } else if (this.musicTrack === 'turbo') {
      // Driving synthwave pulse
      const bassPattern = [110, 110, 220, 110, 130.81, 130.81, 261.63, 130.81, 98, 98, 196, 98, 87.31, 98, 110, 130.81];
      const leadPattern = [440, 0, 523.25, 659.25, 0, 587.33, 523.25, 0, 392, 0, 493.88, 587.33, 0, 659.25, 587.33, 523.25];
      this.playTone(ctx, dest, bassPattern[step], 'sawtooth', now, 0.16, 0.14, 480);
      if (leadPattern[step] > 0) {
        this.playTone(ctx, dest, leadPattern[step], 'triangle', now, 0.15, 0.15);
      }
      if (step % 4 === 0) {
        this.playKick(ctx, dest, now, 0.28);
      }
    } else {
      // Chill midnight radar ambient
      const padSteps = [220, 0, 0, 0, 196, 0, 0, 0, 174.61, 0, 0, 0, 164.81, 0, 0, 0];
      const bellSteps = [0, 659.25, 0, 523.25, 0, 587.33, 0, 0, 0, 523.25, 0, 440, 0, 493.88, 0, 0];
      if (padSteps[step] > 0) {
        this.playTone(ctx, dest, padSteps[step], 'sine', now, 0.9, 0.22);
        this.playTone(ctx, dest, padSteps[step] * 1.5, 'sine', now, 0.9, 0.12);
      }
      if (bellSteps[step] > 0) {
        this.playTone(ctx, dest, bellSteps[step], 'sine', now, 0.36, 0.12);
      }
    }
  }

  private playTone(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    peakGain: number,
    filterCutoff?: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    if (filterCutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterCutoff, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playKick(ctx: AudioContext, dest: AudioNode, startTime: number, peakGain: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.15);
  }

  public playBetClick() {
    this.unlock();
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playTakeoff() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.26);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playCashOut() {
    this.unlock();
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.095, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playCrash() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.35);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(840, now);
    filter.frequency.exponentialRampToValueAtTime(130, now + 0.35);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playValidationSuccess() {
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    fanfare.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.075;
      osc.type = idx >= 4 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }
}

export const soundEngine = new SoundEngine();
