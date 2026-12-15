import {
  midiToHz,
  MUSIC_CHORDS,
  MUSIC_SCALE,
  SoundLimiter,
  volumeToGain,
  type SoundName,
} from './sounds.ts';

/**
 * All game audio, synthesised with the Web Audio API (no audio files to load or license).
 * Buses: ambience (sea, gulls) and effects share the "effects" volume; music has its own.
 * The context starts on the first user gesture, as browsers require.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private effectsBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly limiter = new SoundLimiter();
  private musicVolume = 0;
  private effectsVolume = 0;
  private portView = false;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private gullTimer: ReturnType<typeof setTimeout> | null = null;
  private nextBar = 0;
  private bar = 0;

  /** Call from a user gesture (click, key, touch); safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && document.visibilityState === 'visible') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtor = window.AudioContext as typeof AudioContext | undefined;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.ctx = ctx;
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.effectsBus = ctx.createGain();
    this.ambienceBus = ctx.createGain();
    this.musicBus.connect(master);
    this.effectsBus.connect(master);
    this.ambienceBus.connect(this.effectsBus);
    this.noise = this.makeNoise(ctx);
    this.applyVolumes();
    this.startSea();
    this.scheduleGull();
    this.musicTimer = setInterval(() => this.scheduleMusic(), 250);
  }

  setVolumes(music: number, effects: number): void {
    this.musicVolume = music;
    this.effectsVolume = effects;
    this.applyVolumes();
  }

  /** Closer to the water in the port view: the sea gets louder. */
  setPortView(port: boolean): void {
    this.portView = port;
    this.applyVolumes();
  }

  /** Silence while the app is in the background (saves battery). */
  setVisible(visible: boolean): void {
    if (!this.ctx) return;
    if (visible) void this.ctx.resume();
    else void this.ctx.suspend();
  }

  play(name: SoundName): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.effectsVolume === 0) return;
    if (!this.limiter.allow(name, performance.now())) return;
    const t = ctx.currentTime + 0.01;
    switch (name) {
      case 'click':
        this.tone(1300, t, 0.04, 0.12, 'sine');
        break;
      case 'coin':
        this.tone(1319, t, 0.12, 0.18, 'triangle');
        this.tone(1976, t + 0.07, 0.3, 0.16, 'triangle');
        break;
      case 'build':
        this.knock(t, 0.35);
        this.knock(t + 0.12, 0.25);
        break;
      case 'horn':
        this.horn(t);
        break;
      case 'warning':
        this.tone(523, t, 0.16, 0.14, 'square', 1800);
        this.tone(392, t + 0.16, 0.24, 0.14, 'square', 1800);
        break;
      case 'success':
        [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.09, 0.35, 0.16, 'triangle'));
        break;
      case 'fanfare':
        [523, 659, 784, 1047].forEach((f, i) =>
          this.tone(f, t + i * 0.14, 0.6, 0.18, 'sawtooth', 2400),
        );
        break;
      case 'defeat':
        [392, 349, 311, 262].forEach((f, i) => this.tone(f, t + i * 0.22, 0.5, 0.15, 'triangle'));
        break;
      case 'thunder':
        this.thunder(t);
        break;
    }
  }

  private applyVolumes(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || !this.effectsBus || !this.ambienceBus) return;
    const t = ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(volumeToGain(this.musicVolume) * 0.5, t, 0.2);
    this.effectsBus.gain.setTargetAtTime(volumeToGain(this.effectsVolume), t, 0.1);
    this.ambienceBus.gain.setTargetAtTime(this.portView ? 0.55 : 0.3, t, 0.8);
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    // Brown noise: smoother and deeper than white noise, closer to surf.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    return buffer;
  }

  private noiseSource(): AudioBufferSourceNode | null {
    if (!this.ctx || !this.noise) return null;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    return source;
  }

  /** Two noise layers whose loudness swells slowly like waves. */
  private startSea(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambienceBus) return;
    const layers = [
      { filter: 'lowpass' as BiquadFilterType, freq: 420, gain: 0.9, lfo: 0.09 },
      { filter: 'bandpass' as BiquadFilterType, freq: 1400, gain: 0.25, lfo: 0.13 },
    ];
    for (const layer of layers) {
      const source = this.noiseSource();
      if (!source) return;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = layer.filter;
      filter.frequency.value = layer.freq;
      const gain = ctx.createGain();
      gain.gain.value = layer.gain * 0.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = layer.lfo;
      const depth = ctx.createGain();
      depth.gain.value = layer.gain * 0.4;
      lfo.connect(depth).connect(gain.gain);
      source.connect(filter).connect(gain).connect(this.ambienceBus);
      source.start();
      lfo.start();
    }
  }

  /** A gull now and then: a few quick falling cries. */
  private scheduleGull(): void {
    const delay = 9_000 + Math.random() * 16_000;
    this.gullTimer = setTimeout(() => {
      const ctx = this.ctx;
      if (ctx?.state === 'running' && this.ambienceBus && this.effectsVolume > 0) {
        const cries = 2 + Math.floor(Math.random() * 3);
        const pitch = 0.85 + Math.random() * 0.3;
        for (let i = 0; i < cries; i++) {
          const t = ctx.currentTime + 0.05 + i * 0.28;
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(1500 * pitch, t);
          osc.frequency.exponentialRampToValueAtTime(950 * pitch, t + 0.2);
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1700 * pitch;
          filter.Q.value = 2;
          const gain = this.envelope(t, 0.02, 0.2, this.portView ? 0.12 : 0.06);
          osc.connect(filter).connect(gain).connect(this.ambienceBus);
          osc.start(t);
          osc.stop(t + 0.3);
        }
      }
      this.scheduleGull();
    }, delay);
  }

  private envelope(start: number, attack: number, length: number, peak: number): GainNode {
    const ctx = this.ctx as AudioContext;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    return gain;
  }

  private tone(
    freq: number,
    start: number,
    length: number,
    peak: number,
    type: OscillatorType,
    lowpass?: number,
    bus: GainNode | null = this.effectsBus,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.envelope(start, Math.min(0.02, length / 4), length, peak);
    let node: AudioNode = osc;
    if (lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      node = osc.connect(filter);
    }
    node.connect(gain).connect(bus);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  private knock(start: number, peak: number): void {
    const ctx = this.ctx;
    const source = this.noiseSource();
    if (!ctx || !source || !this.effectsBus) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    filter.Q.value = 3;
    source
      .connect(filter)
      .connect(this.envelope(start, 0.005, 0.12, peak))
      .connect(this.effectsBus);
    source.start(start);
    source.stop(start + 0.15);
  }

  private horn(start: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambienceBus) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.15);
    gain.gain.setValueAtTime(0.25, start + 1.0);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
    filter.connect(gain).connect(this.ambienceBus);
    for (const freq of [110, 138.6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + 1.6);
    }
  }

  private thunder(start: number): void {
    const ctx = this.ctx;
    const source = this.noiseSource();
    if (!ctx || !source || !this.ambienceBus) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, start);
    filter.frequency.exponentialRampToValueAtTime(120, start + 2.5);
    source
      .connect(filter)
      .connect(this.envelope(start, 0.05, 3, 0.8))
      .connect(this.ambienceBus);
    source.start(start);
    source.stop(start + 3.1);
  }

  /**
   * Generative music: a slow pad on D – Bm – G – A with a sparse plucked melody on the
   * D major pentatonic. Scheduled a little ahead so timers jitter does not show.
   */
  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.musicBus || this.musicVolume === 0) {
      if (ctx) this.nextBar = Math.max(this.nextBar, ctx.currentTime + 0.1);
      return;
    }
    const barLength = 4.8; // 4 beats at 50 bpm
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.1;
    while (this.nextBar < ctx.currentTime + 1) {
      const start = this.nextBar;
      const chord = MUSIC_CHORDS[this.bar % MUSIC_CHORDS.length] ?? MUSIC_CHORDS[0];
      for (const note of chord) this.pad(midiToHz(note), start, barLength);
      // 2–4 melody notes per bar on random beats.
      const notes = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        const beat = Math.floor(Math.random() * 8) / 2;
        const pitch = MUSIC_SCALE[Math.floor(Math.random() * MUSIC_SCALE.length)] ?? 74;
        this.tone(midiToHz(pitch), start + beat * 1.2, 1.4, 0.07, 'triangle', 2200, this.musicBus);
      }
      this.bar += 1;
      this.nextBar += barLength;
    }
  }

  private pad(freq: number, start: number, length: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.045, start + 1.2);
    gain.gain.setValueAtTime(0.045, start + length - 1);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length + 0.6);
    osc.connect(gain).connect(this.musicBus);
    osc.start(start);
    osc.stop(start + length + 0.7);
  }

  /** For tests in the browser: is audio running? */
  get state(): AudioContextState | 'off' {
    return this.ctx?.state ?? 'off';
  }

  dispose(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (this.gullTimer) clearTimeout(this.gullTimer);
    void this.ctx?.close();
    this.ctx = null;
  }
}

export const sound = new SoundEngine();
