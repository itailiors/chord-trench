/** Pitch classes, MIDI notes and enharmonic-safe spelling with true Unicode accidentals. */

export const SHARP = '♯';
export const FLAT = '♭';

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = (typeof LETTERS)[number];
const NATURAL_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A spelled pitch: letter plus accidental offset (-2..2). */
export interface Spelling {
  letter: Letter;
  acc: number;
}

/** Full rendered range of the console (desktop C3–B4 ∪ mobile C4–F5). */
export const MIDI_MIN = 48;
export const MIDI_MAX = 77;

export const pc = (midi: number): number => ((midi % 12) + 12) % 12;
export const octaveOf = (midi: number): number => Math.floor(midi / 12) - 1;

export function accidentalText(acc: number): string {
  if (acc > 0) return SHARP.repeat(acc);
  if (acc < 0) return FLAT.repeat(-acc);
  return '';
}

export function spellingPc(s: Spelling): number {
  return pc(NATURAL_PC[s.letter] + s.acc);
}

export function spellingText(s: Spelling): string {
  return s.letter + accidentalText(s.acc);
}

/** Parse "F♯", "Bb", "E♭", "C#" into a Spelling. */
export function parseSpelling(name: string): Spelling {
  const letter = name[0].toUpperCase() as Letter;
  if (!LETTERS.includes(letter)) throw new Error(`Bad note name: ${name}`);
  let acc = 0;
  for (const ch of name.slice(1)) {
    if (ch === '♯' || ch === '#') acc++;
    else if (ch === '♭' || ch === 'b') acc--;
  }
  return { letter, acc };
}

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Key label as printed on the console (sharps), e.g. 61 → "C♯4". */
export function midiName(midi: number): string {
  return SHARP_NAMES[pc(midi)] + octaveOf(midi);
}

export function isBlackKey(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(pc(midi));
}

/** Simplest single-accidental spelling for a pitch class, biased toward ♭ or ♯. */
export function simpleSpelling(p: number, preferFlat: boolean): Spelling {
  const n = pc(p);
  for (const letter of LETTERS) if (NATURAL_PC[letter] === n) return { letter, acc: 0 };
  if (preferFlat) {
    const letter = LETTERS.find((l) => NATURAL_PC[l] === n + 1)!;
    return { letter, acc: -1 };
  }
  const letter = LETTERS.find((l) => NATURAL_PC[l] === n - 1)!;
  return { letter, acc: 1 };
}

/**
 * Spell the chord tone `semis` above `root` that functions as scale degree `degree` (1-based,
 * 9 = 2, 11 = 4, 13 = 6). Double accidentals collapse to the simplest enharmonic so display text
 * never needs 𝄪/𝄫 glyphs.
 */
export function spellInterval(root: Spelling, semis: number, degree: number): Spelling {
  const rootIdx = LETTERS.indexOf(root.letter);
  const letter = LETTERS[(rootIdx + ((degree - 1) % 7)) % 7];
  const target = pc(spellingPc(root) + semis);
  let acc = target - NATURAL_PC[letter];
  if (acc > 6) acc -= 12;
  if (acc < -6) acc += 12;
  if (Math.abs(acc) >= 2) return simpleSpelling(target, root.acc < 0 || acc < 0);
  return { letter, acc };
}

/** Fold a MIDI note by octaves into [lo, hi] (used for out-of-range MIDI controllers). */
export function foldIntoRange(midi: number, lo: number, hi: number): number {
  let m = midi;
  while (m < lo) m += 12;
  while (m > hi) m -= 12;
  return m;
}
