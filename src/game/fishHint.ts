/**
 * Late-gate rescue hints: once a gate gets close, a small fish leaps from the chord to one key
 * the player still needs (playtest 2026-12-03). Never on hard settings (Exact Voicing, Ear-Only).
 */
import type { Strictness } from '../theory/matcher';

/** Gate positions (0 top … 1 threshold) at which a fish leaps: one key each. */
export const FISH_HINT_AT = [0.6, 0.8] as const;

export function fishHintsAllowed(o: { strictness: Strictness; earOnly: boolean }): boolean {
  return o.strictness !== 'exact' && !o.earOnly;
}

/** How many fish should have leapt by gate position `y`. */
export function fishDue(y: number): number {
  return FISH_HINT_AT.filter((at) => y >= at).length;
}

/**
 * Next key to point at: the first note of the hint voicing (root first) whose pitch class is
 * neither held nor already hinted. Null when there is nothing left to show.
 */
export function pickFishTarget(voiced: readonly number[], held: Iterable<number>, hinted: readonly number[]): number | null {
  const pc = (m: number) => ((m % 12) + 12) % 12;
  const taken = new Set([...held, ...hinted].map(pc));
  return voiced.find((m) => !taken.has(pc(m))) ?? null;
}
