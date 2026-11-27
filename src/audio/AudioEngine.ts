/**
 * Web Audio synthesizer + SFX. No audio files: every sound is synthesized.
 * Graph: voices/sfx → dry + reverb send → master gain → compressor → analyser → destination.
 */
import type { Patch } from '../game/persistence';

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface Voice {
  out: GainNode;
  stop(when: number): void;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private reverbSend!: GainNode;
  private noiseBuf!: AudioBuffer;
  private voices = new Map<number, Voice>();
  private volume = 0.82;
  private muted = false;
  patch: Patch = 'rhodes';

  /** Create/resume the context. Call from a user gesture. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.build(this.ctx);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get audible(): boolean {
    return this.ready && !this.muted && this.volume > 0;
  }

  private build(ctx: AudioContext): void {
    this.master = ctx.createGain();
    this.applyGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.master.connect(comp).connect(this.analyser).connect(ctx.destination);

    this.bus = ctx.createGain();
    this.bus.gain.value = 0.9;
    this.bus.connect(this.master);

    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(ctx, 2.6);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.32;
    this.bus.connect(this.reverbSend).connect(reverb).connect(this.master);

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  private impulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return buf;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyGain();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    const target = this.muted ? 0 : this.volume * this.volume * 0.9;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  // ------------------------------------------------------------------ notes

  noteOn(midi: number, velocity = 0.8): void {
    if (!this.ctx) return;
    this.voices.get(midi)?.stop(this.ctx.currentTime);
    const v = this.makeVoice(midi, velocity, this.ctx.currentTime);
    this.voices.set(midi, v);
    if (this.voices.size > 28) {
      const [oldest] = this.voices.keys();
      this.noteOff(oldest);
    }
  }

  noteOff(midi: number): void {
    const v = this.voices.get(midi);
    if (!v || !this.ctx) return;
    v.stop(this.ctx.currentTime);
    this.voices.delete(midi);
  }

  allNotesOff(): void {
    for (const m of [...this.voices.keys()]) this.noteOff(m);
  }

  /** Play a chord with automatic release (Ear-Only target, breach resolution). */
  playChord(midis: number[], seconds = 1.4, strum = 0.03, velocity = 0.7): void {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + 0.01;
    midis.forEach((m, i) => {
      const v = this.makeVoice(m, velocity, t0 + i * strum);
      v.stop(t0 + i * strum + seconds);
    });
  }

  private makeVoice(midi: number, vel: number, t: number): Voice {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.connect(this.bus);
    const f = midiHz(midi);
    const nodes: AudioScheduledSourceNode[] = [];
    const osc = (type: OscillatorType, freq: number, dest: AudioNode, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      o.connect(dest);
      o.start(t);
      nodes.push(o);
      return o;
    };
    let release = 0.35;
    const peak = 0.22 * vel;

    if (this.patch === 'rhodes') {
      // 2-op FM tine: carrier + modulator at 1:1 with decaying index, plus a bright 14:1 tine click.
      const env = ctx.createGain();
      env.connect(out);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.006);
      env.gain.setTargetAtTime(peak * 0.35, t + 0.01, 0.9);
      const car = osc('sine', f, env);
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(f * 2.2 * vel, t);
      modGain.gain.setTargetAtTime(f * 0.35, t, 0.25);
      osc('sine', f, modGain);
      modGain.connect(car.frequency);
      const tine = ctx.createGain();
      tine.gain.setValueAtTime(peak * 0.25, t);
      tine.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      tine.connect(out);
      osc('sine', f * 14, tine);
      release = 0.4;
    } else if (this.patch === 'bell') {
      // Inharmonic additive bell partials with individual exponential decays.
      const partials: [ratio: number, amp: number, decay: number][] = [
        [1, 1, 2.4], [2.76, 0.5, 1.4], [5.4, 0.28, 0.8], [8.93, 0.14, 0.45], [2, 0.3, 1.8],
      ];
      for (const [ratio, amp, decay] of partials) {
        const g = ctx.createGain();
        g.connect(out);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak * amp * 0.8, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc('sine', f * ratio, g, (Math.random() - 0.5) * 6);
      }
      release = 0.8;
    } else {
      // Sub pad: detuned saws through a resonant low-pass with slow attack and filter swell.
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 4;
      lp.frequency.setValueAtTime(f * 1.5, t);
      lp.frequency.linearRampToValueAtTime(Math.min(8000, f * 6), t + 0.6);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(peak * 0.7, t + 0.18);
      lp.connect(env).connect(out);
      osc('sawtooth', f, lp, -9);
      osc('sawtooth', f, lp, 9);
      osc('triangle', f / 2, lp);
      release = 1.1;
    }

    return {
      out,
      stop: (when: number) => {
        out.gain.cancelScheduledValues(when);
        out.gain.setValueAtTime(1, when);
        out.gain.setTargetAtTime(0, when, release / 4);
        for (const n of nodes) n.stop(when + release * 1.5);
        setTimeout(() => out.disconnect(), (when - ctx.currentTime + release * 1.6) * 1000 + 50);
      },
    };
  }

  // ------------------------------------------------------------------ SFX

  private tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, gain: number, dest: AudioNode = this.master): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(t: number, dur: number, gain: number, filter: BiquadFilterType, f0: number, f1 = f0, dest: AudioNode = this.master): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = filter;
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(dest);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Gate Breach: rising harmonic shimmer built from the chord's own tones. */
  breach(midis: number[]): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const pcs = [...new Set(midis.map((m) => m % 12))].sort((a, b) => a - b);
    pcs.forEach((p, i) => this.tone('triangle', midiHz(84 + p), midiHz(84 + p), t + i * 0.035, 0.5, 0.05, this.bus));
    this.noise(t, 0.35, 0.05, 'highpass', 6000, 12000, this.bus);
  }

  /** Perfect Timing chime: bright fifth + octave bell. */
  perfect(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sine', 1567.98, 1567.98, t, 0.7, 0.08, this.bus);
    this.tone('sine', 2349.32, 2349.32, t + 0.06, 0.8, 0.06, this.bus);
    this.tone('sine', 3135.96, 3135.96, t + 0.12, 0.6, 0.035, this.bus);
  }

  /** Dissonant Miss: low-passed hull thud + two-tone pressure alarm. */
  miss(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.tone('sine', 130, 38, t, 0.55, 0.5);
    this.noise(t, 0.4, 0.35, 'lowpass', 900, 120);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    lp.connect(this.master);
    this.tone('square', 466, 466, t + 0.12, 0.16, 0.05, lp);
    this.tone('square', 349, 349, t + 0.3, 0.2, 0.05, lp);
    setTimeout(() => lp.disconnect(), 900);
  }

  /** Wrong note in the attempt: short muted buzz. */
  wrong(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    lp.connect(this.master);
    this.tone('sawtooth', 92, 80, t, 0.14, 0.07, lp);
    setTimeout(() => lp.disconnect(), 400);
  }

  /** Harmonic Bloom activation: filtered noise riser + rising saw swell. */
  bloom(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.noise(t, 1.2, 0.12, 'bandpass', 400, 6000, this.bus);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(5000, t + 1.1);
    lp.connect(this.bus);
    for (const m of [48, 55, 64, 71, 76]) this.tone('sawtooth', midiHz(m) * 0.5, midiHz(m), t, 1.4, 0.035, lp);
    setTimeout(() => lp.disconnect(), 1800);
  }

  /** Stratum transition: sonar ping with a feedback-delay echo trail. */
  sonarPing(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.34;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(this.bus);
    const dry = ctx.createGain();
    dry.connect(this.bus);
    dry.connect(delay);
    this.tone('sine', 1320, 1180, t, 1.2, 0.14, dry);
    setTimeout(() => {
      delay.disconnect();
      fb.disconnect();
      wet.disconnect();
      dry.disconnect();
    }, 3500);
  }

  /** Run over: descending low sweep. */
  collapse(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sawtooth', 220, 40, t, 1.4, 0.12);
    this.noise(t, 1.4, 0.2, 'lowpass', 1200, 80);
  }

  /** Daily complete / record: major arpeggio fanfare. */
  victory(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((m, i) => this.tone('triangle', midiHz(m), midiHz(m), t + i * 0.08, 0.9, 0.07, this.bus));
  }
}
