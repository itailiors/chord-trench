/**
 * Canvas atmospherics + juice, ported from design/preview.js (pure visuals, zero game rules).
 * Coordinates passed in are normalized to the shell (0..1 of its width/height), so effects line
 * up with the real DOM layout on desktop and mobile. The oscilloscope reads a live AnalyserNode
 * when one is provided and audible, and falls back to the synthetic preview waveform otherwise.
 */
import type { Stratum } from '../theory/chords';

const STRATA: Record<Stratum, { accent: string; particle: string }> = {
  twilight: { accent: '#2cf2d5', particle: '#7efce8' },
  midnight: { accent: '#1ed6c8', particle: '#58d7ff' },
  abyssal: { accent: '#3cf2ff', particle: '#b685ff' },
  hadal: { accent: '#ffb830', particle: '#ffb830' },
};

export type BeamColor = 'accent' | 'correct' | 'wrong';

interface Particle { x: number; y: number; r: number; vy: number; vx: number; alpha: number }
interface Ring { x: number; y: number; r: number; maxR: number; life: number; color: string }
interface Beam { x: number; yStart: number; yEnd: number; life: number; color: string }
interface Shard { x: number; y: number; vx: number; vy: number; size: number; rot: number; vrot: number; life: number; color: string }

export interface VfxLayout {
  /** Emitter / piano top, normalized to shell height. */
  emitterY: number;
  /** Chasm top, normalized to shell height. */
  chasmTopY: number;
  /** Chasm horizontal centre, normalized to shell width. */
  centerX: number;
}

export class TrenchVFXEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly oscCtx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private beams: Beam[] = [];
  private shards: Shard[] = [];
  private width = 1280;
  private height = 720;
  private speedMult = 1;
  private baseSpeed = 1;
  private phase = 0;
  private last = 0;
  private stratum: Stratum = 'twilight';
  private fever = false;
  private reduced = false;
  private analyser: AnalyserNode | null = null;
  private analyserLive: () => boolean = () => false;
  private wave: Float32Array<ArrayBuffer> | null = null;
  private layout: VfxLayout = { emitterY: 0.72, chasmTopY: 0.12, centerX: 0.5 };
  /** Smoothed oscilloscope energy 0..1 (also exported to --osc-energy). */
  oscEnergy = 0.28;

  constructor(
    private readonly shell: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly oscCanvas: HTMLCanvasElement,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.oscCtx = oscCanvas.getContext('2d')!;
    this.resize();
    for (let i = 0; i < 64; i++) this.particles.push(this.makeParticle(true));
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame((t) => this.loop(t));
  }

  // ------------------------------------------------------------ public hook API

  setStratum(s: Stratum): void {
    this.stratum = s;
  }

  setFever(on: boolean): void {
    this.fever = on;
  }

  setDescentSpeed(mult: number): void {
    this.baseSpeed = Math.max(1, Math.min(3.5, mult));
  }

  setReducedMotion(on: boolean): void {
    this.reduced = on;
    const target = on ? 20 : 64;
    while (this.particles.length > target) this.particles.pop();
    while (this.particles.length < target) this.particles.push(this.makeParticle(true));
  }

  setLayout(l: VfxLayout): void {
    this.layout = l;
  }

  setAnalyser(a: AnalyserNode | null, live: () => boolean): void {
    this.analyser = a;
    this.analyserLive = live;
    this.wave = a ? new Float32Array(a.fftSize) : null;
  }

  /** Vertical sonar beam from the console up the chasm. `normX` is relative to the shell width. */
  triggerKeyBeam(normX: number, colorType: BeamColor = 'accent'): void {
    const accent = STRATA[this.stratum].accent;
    const color = colorType === 'wrong' ? '#ff3b5c' : this.fever ? '#ffd166' : colorType === 'correct' ? '#5fffe0' : accent;
    this.beams.push({
      x: this.width * normX,
      yStart: this.height * this.layout.emitterY,
      yEnd: this.height * this.layout.chasmTopY,
      life: 1,
      color,
    });
    this.oscEnergy = Math.max(this.oscEnergy, 0.92);
  }

  /** Shatter at the bulkhead (`gateYNorm` = gate centre relative to shell height). */
  triggerGateBreach(gateYNorm: number, isPerfect = false): void {
    const cx = this.width * this.layout.centerX;
    const cy = this.height * gateYNorm;
    const color = isPerfect ? '#ffd166' : '#5fffe0';
    this.rings.push({ x: cx, y: this.height * this.layout.emitterY, r: 16, maxR: 280, life: 1, color });
    if (isPerfect) this.rings.push({ x: cx, y: cy, r: 10, maxR: 220, life: 1, color: '#5fffe0' });
    const count = (isPerfect ? 34 : 22) * (this.reduced ? 0.4 : 1);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      this.shards.push({
        x: cx + (Math.random() - 0.5) * 200,
        y: cy + (Math.random() - 0.5) * 28,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 4 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 9,
        life: 1,
        color: i % 3 === 0 ? '#ffd166' : color,
      });
    }
    this.oscEnergy = 1;
    if (!this.reduced) this.speedMult = Math.max(this.speedMult, 2.2);
  }

  triggerMissImpact(gateYNorm: number): void {
    const cx = this.width * this.layout.centerX;
    const cy = this.height * gateYNorm;
    this.rings.push({ x: cx, y: cy, r: 18, maxR: 240, life: 1, color: '#ff3b5c' });
    const count = this.reduced ? 6 : 18;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 180;
      this.shards.push({
        x: cx + (Math.random() - 0.5) * 140, y: cy,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 5, rot: 0, vrot: 6, life: 1, color: '#ff3b5c',
      });
    }
  }

  triggerDescentSurge(): void {
    if (!this.reduced) this.speedMult = 3.4;
  }

  triggerVictoryBurst(): void {
    const cx = this.width * 0.5;
    const cy = this.height * 0.42;
    this.rings.push({ x: cx, y: cy, r: 20, maxR: 360, life: 1, color: '#ffd166' });
    this.rings.push({ x: cx, y: cy, r: 8, maxR: 270, life: 1, color: '#2cf2d5' });
    const count = this.reduced ? 12 : 40;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 260;
      this.shards.push({
        x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        size: 4 + Math.random() * 7, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 7,
        life: 1, color: i % 2 === 0 ? '#ffd166' : '#5fffe0',
      });
    }
  }

  resize(): void {
    const rect = this.shell.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const o = this.oscCanvas.getBoundingClientRect();
    if (o.width > 0) {
      this.oscCanvas.width = Math.round(o.width * dpr);
      this.oscCanvas.height = Math.round(o.height * dpr);
    }
  }

  // ------------------------------------------------------------ render loop

  private makeParticle(randomY = false): Particle {
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : this.height + 12,
      r: 0.8 + Math.random() * 2.1,
      vy: -(18 + Math.random() * 34),
      vx: (Math.random() - 0.5) * 10,
      alpha: 0.18 + Math.random() * 0.55,
    };
  }

  private loop(now: number): void {
    if (!this.last) this.last = now;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.phase += dt * 4.5;
    this.speedMult += (this.baseSpeed - this.speedMult) * Math.min(1, dt * 2.4);
    this.oscEnergy += (0.24 - this.oscEnergy) * Math.min(1, dt * 3.5);
    this.drawMain(dt);
    this.drawOscilloscope();
    requestAnimationFrame((t) => this.loop(t));
  }

  private drawMain(dt: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const cfg = STRATA[this.stratum];
    const mult = this.speedMult * (this.fever ? 1.85 : 1);

    for (const p of this.particles) {
      p.y += p.vy * mult * dt;
      p.x += p.vx * dt;
      if (p.y < -12) {
        p.y = this.height + 12;
        p.x = Math.random() * this.width;
      }
      ctx.fillStyle = this.fever ? '#ffd166' : cfg.particle;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!this.reduced && (this.fever || this.speedMult > 1.35)) {
      ctx.globalAlpha = this.fever ? 0.28 : 0.16;
      ctx.strokeStyle = this.fever ? '#ffd166' : cfg.accent;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        const sx = this.width * (i < 4 ? 0.21 + i * 0.03 : 0.68 + (i - 4) * 0.03);
        const sy = ((this.phase * 180 + i * 95) % (this.height + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 52);
        ctx.stroke();
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt * 2.2;
      if (b.life <= 0) {
        this.beams.splice(i, 1);
        continue;
      }
      const grad = ctx.createLinearGradient(0, b.yStart, 0, b.yEnd);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, 'transparent');
      ctx.globalAlpha = b.life * 0.55;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 6 * b.life;
      ctx.beginPath();
      ctx.moveTo(b.x, b.yStart);
      ctx.lineTo(b.x, b.yEnd);
      ctx.stroke();
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt * 1.9;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 6.5);
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = r.life * 0.78;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt * 1.45;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 220 * dt;
      s.rot += s.vrot * dt;
      if (s.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.7, 0);
      ctx.lineTo(0, s.size);
      ctx.lineTo(-s.size * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawOscilloscope(): void {
    const ctx = this.oscCtx;
    const w = this.oscCanvas.width;
    const h = this.oscCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = this.fever ? '#ffd166' : STRATA[this.stratum].accent;
    ctx.lineWidth = 2 * Math.min(2, window.devicePixelRatio || 1);
    ctx.beginPath();
    const mid = h / 2;

    if (this.analyser && this.wave && this.analyserLive()) {
      this.analyser.getFloatTimeDomainData(this.wave);
      const data = this.wave;
      // Trigger on a rising zero crossing for a stable trace.
      let start = 0;
      for (let i = 1; i < data.length / 2; i++) {
        if (data[i - 1] < 0 && data[i] >= 0) {
          start = i;
          break;
        }
      }
      const span = Math.floor(data.length / 2);
      let sumSq = 0;
      for (let x = 0; x <= w; x += 2) {
        const v = data[start + Math.floor((x / w) * span)] ?? 0;
        sumSq += v * v;
        const y = mid - Math.max(-1, Math.min(1, v * 2.6)) * (h * 0.44);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const rms = Math.sqrt(sumSq / (w / 2 + 1));
      this.oscEnergy = Math.max(this.oscEnergy * 0.9, Math.min(1, rms * 5));
    } else {
      const amp = h * 0.36 * this.oscEnergy;
      for (let x = 0; x <= w; x += 4) {
        const nx = x / w;
        const env = Math.sin(nx * Math.PI);
        const y = mid + (Math.sin(nx * 24 + this.phase * 2.2) * 0.6 + Math.sin(nx * 46 - this.phase * 3.1) * 0.4) * amp * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
}
