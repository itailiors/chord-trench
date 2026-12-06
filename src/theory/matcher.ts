/** Chord matching (Any Inversion / Exact Voicing) and live chord detection for the INPUT pill. */
import { type ChordTarget, QUALITIES, type QualityId, chordText, makeChord, rootSpelling } from './chords';
import { midiName, pc, spellingText } from './notes';

export type Strictness = 'any' | 'exact';

export interface MatchResult {
  /** Counts as a breach under the given strictness. */
  match: boolean;
  /** Lowest sounding note is the target bass. */
  bassOk: boolean;
  /** Every required pitch class is present. */
  complete: boolean;
  /** Pitch classes outside the chord. */
  wrong: number[];
}

export function isChordTone(target: ChordTarget, midi: number): boolean {
  const p = pc(midi);
  return target.required.includes(p) || target.optional.includes(p);
}

export function matchChord(target: ChordTarget, midis: readonly number[], strictness: Strictness): MatchResult {
  if (midis.length === 0) return { match: false, bassOk: false, complete: false, wrong: [] };
  const pcs = new Set(midis.map(pc));
  const wrong = [...pcs].filter((p) => !target.required.includes(p) && !target.optional.includes(p));
  const complete = target.required.every((p) => pcs.has(p));
  const bassOk = pc(Math.min(...midis)) === target.bassPc;
  const match = complete && wrong.length === 0 && (strictness === 'any' || bassOk);
  return { match, bassOk, complete, wrong };
}

const DETECT_ORDER: QualityId[] = [
  'maj', 'min', '7', 'maj7', 'm7', 'dim', 'aug', 'sus4', 'sus2', 'm7b5', 'dim7', '9', 'maj9', 'm9', '7b9', '7#9',
];

/**
 * Name the chord formed by `midis` (≥3 distinct pitch classes), e.g. "Cmaj7" or "C/E".
 * Returns null if it is not a chord in the library.
 */
export function detectChord(midis: readonly number[]): string | null {
  return detectChordTarget(midis)?.text ?? null;
}

/**
 * Like detectChord, but also returns the chord as a ChordTarget (voicing guessed from the bass:
 * root, 1st or 2nd inversion). Used by rarity mode to score whatever the player chose to play.
 */
export function detectChordTarget(midis: readonly number[]): { text: string; chord: ChordTarget } | null {
  const pcs = new Set(midis.map(pc));
  if (pcs.size < 3) return null;
  const bass = pc(Math.min(...midis));
  let best: { text: string; score: number; chord: ChordTarget } | null = null;
  for (const id of DETECT_ORDER) {
    const quality = QUALITIES[id];
    for (let rootPc = 0; rootPc < 12; rootPc++) {
      const full = quality.intervals.map((iv) => pc(rootPc + iv));
      const req = quality.intervals.filter((iv) => !quality.optional.includes(iv)).map((iv) => pc(rootPc + iv));
      if (!req.every((p) => pcs.has(p)) || ![...pcs].every((p) => full.includes(p))) continue;
      // Prefer exact full sets, the root in the bass, and simpler qualities.
      const score = (full.length - pcs.size) * 10 + (rootPc === bass ? 0 : 5) + DETECT_ORDER.indexOf(id) * 0.1;
      if (best && score >= best.score) continue;
      const rootChord = makeChord(rootSpelling(rootPc, quality), id);
      let text = chordText(rootChord);
      let chord = rootChord;
      if (rootPc !== bass) {
        // Root-position tones follow interval order, so the bass tone shares the interval's index.
        const idx = quality.intervals.findIndex((iv) => pc(rootPc + iv) === bass);
        text += '/' + spellingText(rootChord.tones[idx]);
        if (idx === 1) chord = makeChord(rootChord.root, id, 'inv1');
        else if (idx === 2) chord = makeChord(rootChord.root, id, 'inv2');
      }
      best = { text, score, chord };
    }
  }
  return best ? { text: best.text, chord: best.chord } : null;
}

/** "C4 · E4 · G4" for the INPUT pill. */
export function notesText(midis: readonly number[]): string {
  return [...midis].sort((a, b) => a - b).map(midiName).join(' · ');
}
