/**
 * Rarity mode prototype (docs/TODO.md): pure helpers. GameSession uses them when created with
 * `rarity: true` (off by default, engine only: no UI toggle yet).
 *
 * A gate sets a constraint (root or bass note). A chord that satisfies the constraint "breaches"
 * the gate. Rarer qualities and voicings, and chords not yet used this run, earn bigger multipliers;
 * repeating plain triads scores little.
 */
import { type ChordTarget, type QualityId } from '../theory/chords';
import { pc, spellingPc } from '../theory/notes';

export type GateConstraint = { kind: 'root'; pc: number } | { kind: 'bass'; pc: number };

/** Base rarity per chord quality. Plain triads are the floor. */
export const QUALITY_RARITY: Record<QualityId, number> = {
  maj: 1, min: 1,
  sus2: 1.25, sus4: 1.25,
  aug: 1.5, dim: 1.5, '7': 1.5, m7: 1.5,
  maj7: 1.75,
  m7b5: 2, '9': 2, dim7: 2.25,
  maj9: 2.5, m9: 2.5,
  '7#9': 3, '7b9': 3,
};

const PLAIN_TRIADS: ReadonlySet<QualityId> = new Set<QualityId>(['maj', 'min']);

/** Voicing multipliers: inversions and rootless voicings are harder to spot. */
export const VOICING_RARITY = { root: 1, inv1: 1.25, inv2: 1.25, rootless: 1.5 } as const;

/** Multiplier for a chord nobody has played yet this run. */
export const NOVEL_BONUS = 2;
/** Multiplier for a plain triad already used this run (repeating it scores little). */
export const REPEAT_TRIAD_FACTOR = 0.25;

/** Stable identity of a chord for "used this run" tracking: root pitch class, quality, voicing. */
export function chordKey(c: ChordTarget): string {
  return `${spellingPc(c.root)}|${c.quality.id}|${c.voicing}`;
}

/** Score multiplier for playing `c` given the chord keys already used this run. */
export function rarityMultiplier(c: ChordTarget, used: ReadonlySet<string>): number {
  const base = QUALITY_RARITY[c.quality.id] * VOICING_RARITY[c.voicing];
  const key = chordKey(c);
  if (!used.has(key)) return base * NOVEL_BONUS;
  return PLAIN_TRIADS.has(c.quality.id) ? base * REPEAT_TRIAD_FACTOR : base;
}

/** Flag: rarity mode is off unless a session is created with `rarity: true`. */
export const RARITY_MODE_DEFAULT = false;

/** Draw a gate constraint from a seeded rng: 2/3 root, 1/3 bass note. */
export function generateConstraint(rng: () => number): GateConstraint {
  const kind = rng() < 2 / 3 ? 'root' : 'bass';
  return { kind, pc: Math.floor(rng() * 12) };
}

/** Short label for a constraint, e.g. "root C" or "bass E♭". */
export function constraintText(c: GateConstraint): string {
  const names = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  return `${c.kind} ${names[pc(c.pc)]}`;
}

/** True when the chord satisfies the gate's constraint, i.e. it breaches the gate. */
export function satisfiesConstraint(c: ChordTarget, constraint: GateConstraint): boolean {
  if (constraint.kind === 'root') return spellingPc(c.root) === pc(constraint.pc);
  return c.bassPc === pc(constraint.pc);
}
