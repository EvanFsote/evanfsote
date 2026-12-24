import type { AttackType, SurfaceType } from '../shared/protocol';

class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private humGain: GainNode | null = null;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.initialized && this.ctx) {
      this.initialized = true;
      this.buildNoiseBuffer();
      this.startAmbientHum();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(m ? 0 : 0.018, this.ctx.currentTime, 0.08);
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private startAmbientHum(): void {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 60;
    osc2.type = 'triangle';
    osc2.frequency.value = 120.4;
    filter.type = 'lowpass';
    filter.frequency.value = 185;
    gain.gain.value = this.muted ? 0 : 0.018;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc1.start();
    osc2.start();
    this.humGain = gain;
  }

  public playSlap(surface: SurfaceType, intensity = 0.7): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.28, 0.08 + intensity * 0.16);

    // Body thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    let baseFreq = 115;
    if (surface === 'metal' || surface === 'pipe') baseFreq = 220;
    else if (surface === 'vent') baseFreq = 165;
    else if (surface === 'glass') baseFreq = 390;

    osc.type = surface === 'pipe' || surface === 'metal' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // Hand skin snap noise
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = surface === 'glass' ? 2400 : surface === 'metal' ? 1400 : 750;
      filter.Q.value = surface === 'metal' ? 3 : 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.07);
    }
  }

  public playRoar(distanceFactor = 1): void {
    if (this.muted || !this.ctx || distanceFactor < 0.08) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.24, 0.22 * distanceFactor);

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.55);

    osc2.frequency.setValueAtTime(55, now);
    osc2.frequency.exponentialRampToValueAtTime(34, now + 0.55);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.55);
    filter.Q.value = 1.8;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.62);
    osc2.stop(now + 0.62);
  }

  public playAttack(type: AttackType, isLocalPlayer: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const mult = isLocalPlayer ? 1.0 : 0.45;

    // Heavy bass impact
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'punch' ? 160 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    g.gain.setValueAtTime(0.36 * mult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);

    // Visceral rip / crunch for dismemberment attacks
    if (type !== 'punch' && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(type === 'dismember' ? 950 : 1350, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.28);
      filter.Q.value = 0.9;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32 * mult, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (type === 'dismember' ? 0.42 : 0.26));
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.44);

      if (type === 'decapitate' || type === 'bisect' || type === 'dismember') {
        const snap = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        snap.type = 'sawtooth';
        snap.frequency.setValueAtTime(480, now + 0.04);
        snap.frequency.exponentialRampToValueAtTime(95, now + 0.22);
        sg.gain.setValueAtTime(0.16 * mult, now + 0.04);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        snap.connect(sg);
        sg.connect(this.ctx.destination);
        snap.start(now + 0.04);
        snap.stop(now + 0.26);
      }
    }
  }

  public playMonkeyScream(distanceFactor = 1): void {
    if (this.muted || !this.ctx || distanceFactor < 0.08) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.16, 0.16 * distanceFactor);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 520 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.26);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playFusePickup(exitOpened: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = exitOpened ? [440, 554.37, 659.25, 880] : [523.25, 659.25];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playEscape(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playPickaxeHit(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playCrusherGrind(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.linearRampToValueAtTime(620, now + 0.35);
      filter.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.5);
    }
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.25 + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playSplash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.32);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.36);
  }

  public playDogSnarl(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.22);
    osc.frequency.linearRampToValueAtTime(160, now + 0.32);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.5);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.54);
  }

  public playGretterScream(distanceFactor = 1): void {
    if (this.muted || !this.ctx || distanceFactor < 0.05) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.32, 0.28 * distanceFactor);
    // Dissonant terrifying double-shriek exclusively for GRETTER easter egg
    [680, 742, 1310].forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (i % 2 === 0 ? 1.55 : 0.62), now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, now + 0.85);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * (i === 2 ? 0.4 : 0.7), now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.92);
    });
  }

  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 256;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const k = Math.max(1, amount);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  private makeHardClipCurve(drive: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Brutal blown-speaker square-ish saturation mimicking Slendytubbies clipping
      curve[i] = Math.max(-0.98, Math.min(0.98, Math.tanh(x * drive) * 1.18));
    }
    return curve;
  }

  public playGretterDeepScream(distanceFactor = 1): void {
    if (this.muted || !this.ctx || distanceFactor < 0.04) return;
    const now = this.ctx.currentTime;
    const dur = 5.5;
    const vol = Math.min(0.56, 0.52 * distanceFactor);

    // Dual-stage blown-out saturation like Tinky Winky in Slendytubbies
    const preGain = this.ctx.createGain();
    preGain.gain.setValueAtTime(6.5, now);
    preGain.gain.linearRampToValueAtTime(9.0, now + 0.8);
    preGain.gain.setValueAtTime(8.5, now + 4.1);
    preGain.gain.exponentialRampToValueAtTime(1.5, now + dur);

    const shaper1 = this.ctx.createWaveShaper();
    shaper1.curve = this.makeHardClipCurve(24);
    shaper1.oversample = '2x';

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'lowpass';
    formant.frequency.setValueAtTime(1800, now);
    formant.frequency.linearRampToValueAtTime(920, now + 1.8);
    formant.frequency.linearRampToValueAtTime(1350, now + 3.1);
    formant.frequency.exponentialRampToValueAtTime(420, now + dur);
    formant.Q.value = 4.6;

    const shaper2 = this.ctx.createWaveShaper();
    shaper2.curve = this.makeDistortionCurve(700);
    shaper2.oversample = '2x';

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(vol, now + 0.04);
    master.gain.setValueAtTime(vol * 0.96, now + 4.3);
    master.gain.exponentialRampToValueAtTime(0.001, now + dur);

    preGain.connect(shaper1);
    shaper1.connect(formant);
    formant.connect(shaper2);
    shaper2.connect(master);
    master.connect(this.ctx.destination);

    // Violent irregular vibrato LFO for raw screaming vocal instability
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.setValueAtTime(22, now);
    lfo.frequency.linearRampToValueAtTime(38, now + 2.5);
    lfo.frequency.linearRampToValueAtTime(14, now + dur);
    lfoGain.gain.setValueAtTime(26, now);
    lfo.connect(lfoGain);
    lfo.start(now);
    lfo.stop(now + dur + 0.1);

    // Ultra-deep dissonant layered roar-scream
    const layers = [
      { start: 190, mid1: 158, mid2: 172, end: 52, type: 'sawtooth' as OscillatorType, g: 1.0 },
      { start: 204, mid1: 146, mid2: 161, end: 49, type: 'square' as OscillatorType, g: 0.9 },
      { start: 96, mid1: 78, mid2: 86, end: 32, type: 'sawtooth' as OscillatorType, g: 1.1 },
      { start: 342, mid1: 274, mid2: 308, end: 94, type: 'sawtooth' as OscillatorType, g: 0.65 },
      { start: 142, mid1: 112, mid2: 129, end: 41, type: 'square' as OscillatorType, g: 0.85 },
    ];
    for (const layer of layers) {
      const osc = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      osc.type = layer.type;
      osc.frequency.setValueAtTime(layer.start, now);
      osc.frequency.exponentialRampToValueAtTime(layer.mid1, now + 1.5);
      osc.frequency.exponentialRampToValueAtTime(layer.mid2, now + 3.2);
      osc.frequency.exponentialRampToValueAtTime(layer.end, now + dur - 0.05);
      lfoGain.connect(osc.frequency);
      lg.gain.value = layer.g;
      osc.connect(lg);
      lg.connect(preGain);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    }

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const ng = this.ctx.createGain();
      ng.gain.value = 0.88;
      src.connect(ng);
      ng.connect(preGain);
      src.start(now);
      src.stop(now + dur + 0.05);
    }
  }

  public playNullerBacteriaScream(distanceFactor = 1): void {
    if (this.muted || !this.ctx || distanceFactor < 0.04) return;
    const now = this.ctx.currentTime;
    const dur = 5.2;
    const vol = Math.min(0.54, 0.5 * distanceFactor);

    // Extreme double-stage saturation blending Kane Pixels Bacteria + Slendytubbies clipping
    const preGain = this.ctx.createGain();
    preGain.gain.setValueAtTime(6.0, now);
    preGain.gain.linearRampToValueAtTime(9.2, now + 1.1);
    preGain.gain.setValueAtTime(8.4, now + 4.0);
    preGain.gain.exponentialRampToValueAtTime(1.5, now + dur);

    const shaper1 = this.ctx.createWaveShaper();
    shaper1.curve = this.makeHardClipCurve(26);
    shaper1.oversample = '2x';

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(2250, now + 0.6);
    bp.frequency.exponentialRampToValueAtTime(480, now + 1.9);
    bp.frequency.exponentialRampToValueAtTime(1920, now + 3.0);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur - 0.1);
    bp.Q.value = 4.4;

    const shaper2 = this.ctx.createWaveShaper();
    shaper2.curve = this.makeDistortionCurve(760);
    shaper2.oversample = '2x';

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(vol, now + 0.04);
    master.gain.setValueAtTime(vol * 0.95, now + 4.1);
    master.gain.exponentialRampToValueAtTime(0.001, now + dur);

    preGain.connect(shaper1);
    shaper1.connect(bp);
    bp.connect(shaper2);
    shaper2.connect(master);
    master.connect(this.ctx.destination);

    // Non-human echoing FM warble + deep sub-scream underlayer
    const carrier1 = this.ctx.createOscillator();
    const carrier2 = this.ctx.createOscillator();
    const subScream = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();

    carrier1.type = 'sawtooth';
    carrier2.type = 'square';
    subScream.type = 'sawtooth';
    mod.type = 'triangle';

    carrier1.frequency.setValueAtTime(360, now);
    carrier1.frequency.linearRampToValueAtTime(860, now + 0.7);
    carrier1.frequency.linearRampToValueAtTime(240, now + 2.1);
    carrier1.frequency.linearRampToValueAtTime(760, now + 3.4);
    carrier1.frequency.exponentialRampToValueAtTime(140, now + dur - 0.05);

    carrier2.frequency.setValueAtTime(381, now);
    carrier2.frequency.linearRampToValueAtTime(910, now + 0.7);
    carrier2.frequency.linearRampToValueAtTime(215, now + 2.1);
    carrier2.frequency.linearRampToValueAtTime(715, now + 3.4);
    carrier2.frequency.exponentialRampToValueAtTime(125, now + dur - 0.05);

    subScream.frequency.setValueAtTime(148, now);
    subScream.frequency.linearRampToValueAtTime(118, now + 2.2);
    subScream.frequency.exponentialRampToValueAtTime(42, now + dur - 0.05);

    mod.frequency.setValueAtTime(42, now);
    mod.frequency.linearRampToValueAtTime(88, now + 1.2);
    mod.frequency.linearRampToValueAtTime(52, now + 2.9);
    mod.frequency.linearRampToValueAtTime(21, now + dur);
    modGain.gain.setValueAtTime(290, now);

    mod.connect(modGain);
    modGain.connect(carrier1.frequency);
    modGain.connect(carrier2.frequency);
    carrier1.connect(preGain);
    carrier2.connect(preGain);
    subScream.connect(preGain);

    mod.start(now);
    carrier1.start(now);
    carrier2.start(now);
    subScream.start(now);
    mod.stop(now + dur + 0.1);
    carrier1.stop(now + dur + 0.1);
    carrier2.stop(now + dur + 0.1);
    subScream.stop(now + dur + 0.1);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const ng = this.ctx.createGain();
      ng.gain.value = 0.75;
      src.connect(ng);
      ng.connect(preGain);
      src.start(now);
      src.stop(now + dur + 0.05);
    }
  }

  public playHeavyStomp(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.32);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + 0.28);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.32);
    }
  }

  public playEerieWhisper(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.linearRampToValueAtTime(820, now + 0.7);
    filter.frequency.exponentialRampToValueAtTime(190, now + 1.5);
    filter.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 1.65);
  }

  public playRoboticLoquendoVoice(text: string): void {
    if (this.muted || typeof window === 'undefined') return;
    const clean = text.trim();
    if (!clean) return;

    // 1) Very robotic monotone browser TTS (Loquendo-like flat low pitch & slow cadence)
    try {
      const synth = window.speechSynthesis;
      if (synth) {
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'es-ES';
        utter.rate = 0.68;
        utter.pitch = 0.12;
        utter.volume = 0.92;
        const voices = synth.getVoices();
        const preferred =
          voices.find((v) => /es[-_](ES|MX|US)/i.test(v.lang)) ||
          voices.find((v) => /en[-_](US|GB)/i.test(v.lang)) ||
          voices[0];
        if (preferred) utter.voice = preferred;
        synth.speak(utter);
      }
    } catch {
      // Ignore SpeechSynthesis errors in restricted environments
    }

    // 2) Guaranteed Web Audio robotic ring-modulated buzz / formant speech layer
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const words = clean.split(/\s+/).filter(Boolean);
    const totalSyllables = Math.min(12, Math.max(3, clean.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚ]/g, '').length / 2));
    const stepDur = 0.13;
    const totalDur = Math.max(0.75, words.length * 0.34, totalSyllables * stepDur);

    const carrier = this.ctx.createOscillator();
    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(98, now);

    const ringMod = this.ctx.createOscillator();
    ringMod.type = 'square';
    ringMod.frequency.setValueAtTime(34, now);
    const ringDepth = this.ctx.createGain();
    ringDepth.gain.setValueAtTime(0.45, now);

    const ringGain = this.ctx.createGain();
    ringGain.gain.setValueAtTime(0.55, now);
    ringMod.connect(ringDepth);
    ringDepth.connect(ringGain.gain);

    const formant1 = this.ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.Q.setValueAtTime(6.5, now);

    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.Q.setValueAtTime(8, now);

    const vowelFormants: Array<[number, number]> = [
      [520, 1480],
      [380, 2150],
      [660, 1120],
      [320, 880],
      [440, 1850],
    ];

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);

    let t = now + 0.02;
    let charIdx = 0;
    for (let i = 0; i < totalSyllables && t < now + totalDur; i += 1) {
      const ch = clean[charIdx % clean.length] || 'a';
      charIdx += 2;
      const isSpace = ch === ' ';
      const pair = vowelFormants[(ch.charCodeAt(0) + i) % vowelFormants.length];
      formant1.frequency.setValueAtTime(pair[0], t);
      formant2.frequency.setValueAtTime(pair[1], t);
      // Flat robotic pitch with tiny quantized glitches
      const glitchPitch = i % 4 === 3 ? 86 : i % 3 === 0 ? 104 : 96;
      carrier.frequency.setValueAtTime(glitchPitch, t);
      if (isSpace) {
        amp.gain.setTargetAtTime(0.001, t, 0.015);
      } else {
        amp.gain.setTargetAtTime(0.11, t, 0.012);
        amp.gain.setTargetAtTime(0.012, t + stepDur * 0.72, 0.016);
      }
      t += stepDur;
    }
    amp.gain.setTargetAtTime(0.0001, t, 0.04);

    const crusher = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i += 1) {
      const x = (i * 2) / 256 - 1;
      curve[i] = Math.round(x * 6) / 6;
    }
    crusher.curve = curve;

    carrier.connect(ringGain);
    ringGain.connect(formant1);
    ringGain.connect(formant2);
    formant1.connect(crusher);
    formant2.connect(crusher);
    crusher.connect(amp);
    amp.connect(this.ctx.destination);

    carrier.start(now);
    ringMod.start(now);
    const stopAt = t + 0.18;
    carrier.stop(stopAt);
    ringMod.stop(stopAt);
  }

  public playRadarPing(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.45);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.55);
  }
}

export const labAudio = new LabAudioEngine();


