/** One dive: gate spawning/descent, note judging, timing, and run-state transitions. DOM-free. */
import { type ChordTarget, type Stratum, chordText, stratumForDepth } from '../theory/chords';
import { generateChord, type Rng } from '../theory/generator';
import { type Strictness, detectChordTarget, isChordTone, matchChord } from '../theory/matcher';
import { ChordWindow } from './chordWindow';
import { DAILY_GATES, METERS_PER_GATE } from './daily';
import { mulberry32 } from './rng';
import {
  type GateConstraint, RARITY_MODE_DEFAULT, chordKey, generateConstraint, rarityMultiplier, satisfiesConstraint,
} from './rarity';
import * as S from './scoring';

export type Mode = 'endless' | 'daily' | 'practice';

export interface ActiveGate {
  index: number;
  chord: ChordTarget;
  /** 0 = chasm top, 1 = breach threshold. */
  y: number;
  travel: number;
  clean: boolean;
  /** Rarity mode only: any chord meeting this breaches the gate (`chord` is then just a hint). */
  constraint?: GateConstraint;
}

export interface BreachEvent {
  gate: ActiveGate;
  /** Rarity mode only: the chord the player played and its rarity multiplier. */
  played?: { text: string; multiplier: number };
  perfect: boolean;
  points: number;
  bassOk: boolean;
  feverStarted: boolean;
  notes: number[];
}

export interface MissEvent {
  gate: ActiveGate;
  damaged: boolean;
}

export interface RunSummary {
  mode: Mode;
  run: S.RunState;
  maxDepth: number;
  faced: number;
  accuracy: number;
  rank: S.Rank;
  completed: boolean;
}

export interface SessionEvents {
  gateSpawn?(gate: ActiveGate, next: ChordTarget): void;
  breach?(e: BreachEvent): void;
  miss?(e: MissEvent): void;
  stall?(gate: ActiveGate): void;
  noteJudged?(midi: number, correct: boolean): void;
  stratumChange?(stratum: Stratum): void;
  feverEnd?(): void;
  end?(summary: RunSummary): void;
}

export interface SessionOptions {
  mode: Mode;
  seed: number;
  strictness: Strictness;
  events?: SessionEvents;
  /** Prototype rarity mode (docs/TODO.md). Off by default. */
  rarity?: boolean;
}

/** Seconds between a resolve and the next spawn. */
const GAP_AFTER_BREACH = 0.5;
const GAP_AFTER_MISS = 0.9;
const RESOLVE_SECONDS = 0.45;

export function travelSeconds(depth: number, noteCount: number, mode: Mode, fever: boolean): number {
  if (mode === 'practice') return 10;
  const t = Math.min(1, depth / 10_000);
  const base = 7.5 - 3.7 * t + Math.max(0, noteCount - 3) * 0.35;
  return fever ? base / 1.3 : base;
}

export function descentSpeed(depth: number, fever: boolean): number {
  return Math.min(3.5, 1 + 2 * Math.min(1, depth / 11_000) + (fever ? 0.8 : 0));
}

export class GameSession {
  readonly mode: Mode;
  strictness: Strictness;
  run = S.newRun();
  gate: ActiveGate | null = null;
  next: ChordTarget;
  phase: 'gap' | 'descending' | 'stalled' | 'resolving' | 'ended' = 'gap';
  resolved = 0;
  stratum: Stratum = 'twilight';
  private timer = 0.6;
  private readonly rng: Rng;
  private readonly window = new ChordWindow();
  private readonly events: SessionEvents;
  private pendingEnd = false;
  readonly rarity: boolean;
  /** Rarity mode: chord keys already played this run. */
  private readonly usedChords = new Set<string>();

  constructor(opts: SessionOptions) {
    this.rarity = opts.rarity ?? RARITY_MODE_DEFAULT;
    this.mode = opts.mode;
    this.strictness = opts.strictness;
    this.events = opts.events ?? {};
    this.rng = mulberry32(opts.seed);
    this.next = generateChord(this.rng, 0);
  }

  /** Current depth in metres (moves smoothly while a gate descends). */
  get depth(): number {
    const partial = this.gate && (this.phase === 'descending' || this.phase === 'stalled') ? this.gate.y : 0;
    return Math.round((this.resolved + partial) * METERS_PER_GATE);
  }

  get maxDepth(): number {
    return this.resolved * METERS_PER_GATE;
  }

  get descentSpeed(): number {
    return descentSpeed(this.depth, this.run.fever);
  }

  update(dt: number): void {
    if (this.phase === 'ended') return;
    const t = S.tick(this.run, dt);
    this.run = t.state;
    if (t.feverEnded) this.events.feverEnd?.();

    switch (this.phase) {
      case 'gap':
        this.timer -= dt;
        if (this.timer <= 0) this.spawn();
        break;
      case 'descending': {
        const g = this.gate!;
        g.y = Math.min(1, g.y + dt / g.travel);
        if (g.y >= 1) {
          if (this.mode === 'practice') {
            this.phase = 'stalled';
            this.events.stall?.(g);
          } else this.resolveMiss();
        }
        break;
      }
      case 'resolving':
        this.timer -= dt;
        if (this.timer <= 0) {
          if (this.pendingEnd) this.finish();
          else {
            this.phase = 'gap';
            this.timer = this.run.outcomes[this.run.outcomes.length - 1] === 'miss' ? GAP_AFTER_MISS : GAP_AFTER_BREACH;
          }
        }
        break;
      default:
        break;
    }
  }

  noteOn(midi: number, now: number): void {
    this.window.press(midi, now);
    const g = this.gate;
    if (!g || (this.phase !== 'descending' && this.phase !== 'stalled')) return;
    // Rarity mode has no wrong notes: only the finished chord is judged.
    const correct = this.rarity || isChordTone(g.chord, midi);
    this.run = S.applyNote(this.run, correct);
    if (!correct) g.clean = false;
    this.events.noteJudged?.(midi, correct);
    this.evaluate(now);
  }

  noteOff(midi: number, now: number): void {
    this.window.release(midi);
    if (this.gate && (this.phase === 'descending' || this.phase === 'stalled')) this.evaluate(now);
  }

  /** Notes currently forming the player's attempt. */
  attempt(now: number): number[] {
    return this.window.active(now);
  }

  /** Abort without a summary (exit to surface). */
  abort(): void {
    this.phase = 'ended';
  }

  /** End now and report (used by Warmup "end session"). */
  finish(): void {
    this.phase = 'ended';
    const acc = S.accuracy(this.run);
    const completed = this.mode === 'daily' && this.resolved >= DAILY_GATES;
    this.events.end?.({
      mode: this.mode,
      run: this.run,
      maxDepth: this.maxDepth,
      faced: this.resolved,
      accuracy: acc,
      rank: S.rankFor(this.maxDepth, acc),
      completed,
    });
  }

  private spawn(): void {
    const index = this.resolved;
    const chord = this.next;
    const depth = index * METERS_PER_GATE;
    this.gate = {
      index,
      chord,
      y: 0,
      travel: travelSeconds(depth, chord.required.length, this.mode, this.run.fever),
      clean: true,
    };
    this.next = generateChord(this.rng, (index + 1) * METERS_PER_GATE, chord);
    if (this.rarity) this.gate.constraint = generateConstraint(this.rng);
    this.phase = 'descending';
    this.window.consume();
    this.events.gateSpawn?.(this.gate, this.next);
  }

  private evaluate(now: number): void {
    const g = this.gate!;
    const notes = this.window.active(now);
    if (this.rarity) {
      this.evaluateRarity(g, notes);
      return;
    }
    const m = matchChord(g.chord, notes, this.strictness);
    if (!m.match) return;
    const r = S.applyBreach(this.run, {
      gateY: g.y,
      clean: g.clean && this.phase !== 'stalled',
      bassOk: m.bassOk,
      difficulty: g.chord.difficulty,
      noteCount: g.chord.required.length,
      chordText: chordText(g.chord),
    });
    this.run = r.state;
    this.window.consume();
    this.events.breach?.({ gate: g, perfect: r.perfect, points: r.points, bassOk: m.bassOk, feverStarted: r.feverStarted, notes });
    this.afterResolve();
  }

  /** Rarity mode: any chord meeting the gate's constraint breaches; rarer chords score more. */
  private evaluateRarity(g: ActiveGate, notes: number[]): void {
    const det = detectChordTarget(notes);
    if (!det || !g.constraint || !satisfiesConstraint(det.chord, g.constraint)) return;
    const multiplier = rarityMultiplier(det.chord, this.usedChords);
    const r = S.applyBreach(this.run, {
      gateY: g.y,
      clean: g.clean && this.phase !== 'stalled',
      bassOk: true,
      difficulty: det.chord.difficulty,
      noteCount: det.chord.required.length,
      chordText: det.text,
    });
    const points = Math.round((r.points * multiplier) / 10) * 10;
    this.run = { ...r.state, score: r.state.score + (points - r.points) };
    this.usedChords.add(chordKey(det.chord));
    this.window.consume();
    this.events.breach?.({
      gate: g, perfect: r.perfect, points, bassOk: true, feverStarted: r.feverStarted, notes,
      played: { text: det.text, multiplier },
    });
    this.afterResolve();
  }

  private resolveMiss(): void {
    const g = this.gate!;
    const before = this.run.hull;
    this.run = S.applyMiss(this.run, g.chord.required.length, true);
    this.events.miss?.({ gate: g, damaged: this.run.hull < before });
    this.afterResolve();
  }

  private afterResolve(): void {
    this.resolved++;
    this.phase = 'resolving';
    this.timer = RESOLVE_SECONDS;
    const s = stratumForDepth(this.maxDepth);
    if (s !== this.stratum) {
      this.stratum = s;
      this.events.stratumChange?.(s);
    }
    if (this.run.hull <= 0 || (this.mode === 'daily' && this.resolved >= DAILY_GATES)) this.pendingEnd = true;
  }
}
