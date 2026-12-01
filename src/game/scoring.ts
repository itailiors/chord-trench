/** Pure run-state transitions: score, combo, Harmonic Bloom (fever), hull, accuracy and rank. */

export type GateOutcome = 'perfect' | 'hit' | 'miss';
export type Rank = 'C' | 'B' | 'A' | 'S' | 'HD';

export const HULL_MAX = 4;
export const FEVER_DURATION = 8;
export const IFRAME_SECONDS = 1.2;
/** Gate position (0 top … 1 threshold) before which a clean breach is PERFECT. */
export const PERFECT_WINDOW = 0.35;

const MULTIPLIER_STEPS: [streak: number, mult: number][] = [
  [22, 12],
  [14, 8],
  [8, 4],
  [4, 2],
  [0, 1],
];

export function comboMultiplier(streak: number): number {
  for (const [min, mult] of MULTIPLIER_STEPS) if (streak >= min) return mult;
  return 1;
}

export interface RunState {
  score: number;
  streak: number;
  multiplier: number;
  peakMultiplier: number;
  /** Harmonic Bloom gauge 0..1. During fever it shows remaining fever time. */
  charge: number;
  fever: boolean;
  feverLeft: number;
  hull: number;
  iframes: number;
  breached: number;
  perfects: number;
  missed: number;
  notesCorrect: number;
  notesWrong: number;
  notesMissed: number;
  outcomes: GateOutcome[];
  hardest: { difficulty: number; text: string } | null;
}

export function newRun(): RunState {
  return {
    score: 0, streak: 0, multiplier: 1, peakMultiplier: 1, charge: 0, fever: false, feverLeft: 0,
    hull: HULL_MAX, iframes: 0, breached: 0, perfects: 0, missed: 0,
    notesCorrect: 0, notesWrong: 0, notesMissed: 0, outcomes: [], hardest: null,
  };
}

export interface BreachInput {
  /** Gate position when solved (0..1). */
  gateY: number;
  /** No wrong notes struck at this gate. */
  clean: boolean;
  /** Lowest note matched the target bass. */
  bassOk: boolean;
  difficulty: number;
  noteCount: number;
  chordText: string;
}

export interface BreachResult {
  state: RunState;
  perfect: boolean;
  points: number;
  feverStarted: boolean;
}

export function basePoints(difficulty: number, noteCount: number): number {
  return 100 + difficulty * 8 + Math.max(0, noteCount - 3) * 15;
}

export function applyBreach(s: RunState, b: BreachInput): BreachResult {
  const perfect = b.clean && b.gateY < PERFECT_WINDOW;
  const streak = s.streak + 1;
  const multiplier = comboMultiplier(streak);
  const base = basePoints(b.difficulty, b.noteCount);
  const timing = base * (1 - Math.min(1, b.gateY)) * 0.8;
  let raw = (base + timing) * (perfect ? 1.5 : 1) * (b.bassOk ? 1.1 : 1) * multiplier * (s.fever ? 2 : 1);
  raw = Math.round(raw / 10) * 10;

  let { charge, fever, feverLeft } = s;
  let feverStarted = false;
  if (!fever) {
    charge = Math.min(1, charge + (perfect ? 0.14 : 0.08));
    if (charge >= 1) {
      fever = true;
      feverLeft = FEVER_DURATION;
      feverStarted = true;
    }
  }
  const hardest =
    !s.hardest || b.difficulty > s.hardest.difficulty ? { difficulty: b.difficulty, text: b.chordText } : s.hardest;

  return {
    perfect,
    points: raw,
    feverStarted,
    state: {
      ...s,
      score: s.score + raw,
      streak,
      multiplier,
      peakMultiplier: Math.max(s.peakMultiplier, multiplier),
      charge,
      fever,
      feverLeft,
      breached: s.breached + 1,
      perfects: s.perfects + (perfect ? 1 : 0),
      outcomes: [...s.outcomes, perfect ? 'perfect' : 'hit'],
      hardest,
    },
  };
}

/** Gate crossed the threshold unsolved. `damage` is false in Warmup Lab. */
export function applyMiss(s: RunState, requiredNotes: number, damage: boolean): RunState {
  const hit = damage && s.iframes <= 0;
  return {
    ...s,
    streak: 0,
    multiplier: 1,
    charge: s.fever ? s.charge : s.charge * 0.5,
    hull: hit ? Math.max(0, s.hull - 1) : s.hull,
    iframes: hit ? IFRAME_SECONDS : s.iframes,
    missed: s.missed + 1,
    notesMissed: s.notesMissed + requiredNotes,
    outcomes: [...s.outcomes, 'miss'],
  };
}

export function applyNote(s: RunState, correct: boolean): RunState {
  if (correct) return { ...s, notesCorrect: s.notesCorrect + 1 };
  return { ...s, notesWrong: s.notesWrong + 1, charge: s.fever ? s.charge : Math.max(0, s.charge - 0.04) };
}

export interface TickResult {
  state: RunState;
  feverEnded: boolean;
}

export function tick(s: RunState, dt: number): TickResult {
  let { fever, feverLeft, charge } = s;
  let feverEnded = false;
  if (fever) {
    feverLeft = Math.max(0, feverLeft - dt);
    charge = feverLeft / FEVER_DURATION;
    if (feverLeft <= 0) {
      fever = false;
      charge = 0;
      feverEnded = true;
    }
  }
  const iframes = Math.max(0, s.iframes - dt);
  if (!fever && !feverEnded && iframes === s.iframes) return { state: s, feverEnded };
  return { state: { ...s, fever, feverLeft, charge, iframes }, feverEnded };
}

/** Chord tones struck / (all notes struck + chord tones never played at missed gates). */
export function accuracy(s: RunState): number {
  const total = s.notesCorrect + s.notesWrong + s.notesMissed;
  return total === 0 ? 0 : s.notesCorrect / total;
}

export function rankFor(maxDepth: number, acc: number): Rank {
  if (maxDepth >= 7000 && acc >= 0.9) return 'HD';
  if (maxDepth >= 5250 && acc >= 0.85) return 'S';
  if (maxDepth >= 3500 && acc >= 0.75) return 'A';
  if (maxDepth >= 1500 && acc >= 0.6) return 'B';
  return 'C';
}
