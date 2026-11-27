/** Chord qualities, depth-tiered chord library, chord targets and their display formatting. */
import { type Spelling, parseSpelling, pc, spellInterval, spellingPc, spellingText } from './notes';

export type Stratum = 'twilight' | 'midnight' | 'abyssal' | 'hadal';
export const STRATA: readonly Stratum[] = ['twilight', 'midnight', 'abyssal', 'hadal'];

/** Depth band lower bounds (metres). */
export const STRATUM_FLOOR: Record<Stratum, number> = { twilight: 0, midnight: 1000, abyssal: 3500, hadal: 7000 };

export function stratumForDepth(depth: number): Stratum {
  if (depth >= 7000) return 'hadal';
  if (depth >= 3500) return 'abyssal';
  if (depth >= 1000) return 'midnight';
  return 'twilight';
}

export type QualityId =
  | 'maj' | 'min'
  | 'dim' | 'aug' | 'sus2' | 'sus4' | '7' | 'maj7' | 'm7'
  | 'm7b5' | 'dim7' | '9'
  | '7#9' | '7b9' | 'maj9' | 'm9';

export interface Quality {
  id: QualityId;
  /** Display suffix with true Unicode accidentals. */
  suffix: string;
  intervals: number[];
  /** Scale degree of each interval (for spelling). */
  degrees: number[];
  /** Intervals that may be omitted (and still count) — e.g. the 5th of a 9th chord. */
  optional: number[];
  /** Stratum index (0..3) at which the quality first appears. */
  tier: number;
  /** Uses flat-side root names for minor-family chords (C♯m, not D♭m). */
  minorFamily: boolean;
}

const q = (
  id: QualityId, suffix: string, intervals: number[], degrees: number[], tier: number,
  minorFamily: boolean, optional: number[] = [],
): Quality => ({ id, suffix, intervals, degrees, optional, tier, minorFamily });

export const QUALITIES: Record<QualityId, Quality> = {
  maj: q('maj', '', [0, 4, 7], [1, 3, 5], 0, false),
  min: q('min', 'm', [0, 3, 7], [1, 3, 5], 0, true),
  dim: q('dim', 'dim', [0, 3, 6], [1, 3, 5], 1, true),
  aug: q('aug', '+', [0, 4, 8], [1, 3, 5], 1, false),
  sus2: q('sus2', 'sus2', [0, 2, 7], [1, 2, 5], 1, false),
  sus4: q('sus4', 'sus4', [0, 5, 7], [1, 4, 5], 1, false),
  '7': q('7', '7', [0, 4, 7, 10], [1, 3, 5, 7], 1, false),
  maj7: q('maj7', 'maj7', [0, 4, 7, 11], [1, 3, 5, 7], 1, false),
  m7: q('m7', 'm7', [0, 3, 7, 10], [1, 3, 5, 7], 1, true),
  m7b5: q('m7b5', 'm7♭5', [0, 3, 6, 10], [1, 3, 5, 7], 2, true),
  dim7: q('dim7', 'dim7', [0, 3, 6, 9], [1, 3, 5, 7], 2, true),
  '9': q('9', '9', [0, 4, 7, 10, 14], [1, 3, 5, 7, 9], 2, false, [7]),
  '7#9': q('7#9', '7♯9', [0, 4, 7, 10, 15], [1, 3, 5, 7, 9], 3, false, [7]),
  '7b9': q('7b9', '7♭9', [0, 4, 7, 10, 13], [1, 3, 5, 7, 9], 3, false, [7]),
  maj9: q('maj9', 'maj9', [0, 4, 7, 11, 14], [1, 3, 5, 7, 9], 3, false, [7]),
  m9: q('m9', 'm9', [0, 3, 7, 10, 14], [1, 3, 5, 7, 9], 3, true, [7]),
};

export type Voicing = 'root' | 'inv1' | 'inv2' | 'rootless';

export const VOICING_BADGE: Record<Voicing, string> = {
  root: 'ROOT POSITION',
  inv1: '1ST INV',
  inv2: '2ND INV',
  rootless: 'ROOTLESS VOICING',
};

/** Root names used for generated chords. */
const ROOTS_MAJOR = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const ROOTS_MINOR = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];

export function rootSpelling(rootPc: number, quality: Quality): Spelling {
  return parseSpelling((quality.minorFamily ? ROOTS_MINOR : ROOTS_MAJOR)[pc(rootPc)]);
}

/** A concrete chord the player must play. */
export interface ChordTarget {
  root: Spelling;
  quality: Quality;
  voicing: Voicing;
  /** Pitch classes that must all be present. */
  required: number[];
  /** Pitch classes that may additionally be present. */
  optional: number[];
  /** Pitch class that must be lowest in Exact Voicing mode. */
  bassPc: number;
  /** Spelled chord tones in voicing order (bass first). */
  tones: Spelling[];
  /** Difficulty used for scoring and "hardest chord". */
  difficulty: number;
}

export function makeChord(root: Spelling | string, qualityId: QualityId, voicing: Voicing = 'root'): ChordTarget {
  const r = typeof root === 'string' ? parseSpelling(root) : root;
  const quality = QUALITIES[qualityId];
  const rootPc = spellingPc(r);
  const spelled = quality.intervals.map((iv, i) => ({ iv, sp: spellInterval(r, iv, quality.degrees[i]) }));

  let ordered = spelled;
  let required = quality.intervals.filter((iv) => !quality.optional.includes(iv));
  let optional = [...quality.optional];
  if (voicing === 'inv1') ordered = [...spelled.slice(1), spelled[0]];
  if (voicing === 'inv2') ordered = [...spelled.slice(2), ...spelled.slice(0, 2)];
  if (voicing === 'rootless') {
    // Rootless: drop root (and the optional 5th); 3rd sits in the bass. Root stays allowed.
    ordered = spelled.filter((s) => s.iv !== 0 && !quality.optional.includes(s.iv));
    required = required.filter((iv) => iv !== 0);
    optional = [...optional, 0];
  }
  const toPcs = (ivs: number[]) => ivs.map((iv) => pc(rootPc + iv));
  const reqPcs = toPcs(required);
  const difficulty = quality.tier * 10 + reqPcs.length + (voicing === 'root' ? 0 : 3);
  return {
    root: r,
    quality,
    voicing,
    required: reqPcs,
    optional: toPcs(optional).filter((p) => !reqPcs.includes(p)),
    bassPc: pc(rootPc + ordered[0].iv),
    tones: ordered.map((s) => s.sp),
    difficulty,
  };
}

/** Plain-text symbol, e.g. "F♯m7♭5", "C/E". */
export function chordText(c: ChordTarget): string {
  return spellingText(c.root) + c.quality.suffix + slashPart(c);
}

function slashPart(c: ChordTarget): string {
  return c.voicing === 'inv1' || c.voicing === 'inv2' ? '/' + spellingText(c.tones[0]) : '';
}

/** Structured markup: root letter, `.ct-acc` accidental, `.ct-ext` quality / slash bass. */
export function chordHtml(c: ChordTarget): string {
  const acc = spellingText(c.root).slice(1);
  const ext = c.quality.suffix + slashPart(c);
  return (
    c.root.letter +
    (acc ? `<span class="ct-acc">${acc}</span>` : '') +
    (ext ? `<span class="ct-ext">${ext}</span>` : '')
  );
}

/** "C · E · G · B" in voicing order. */
export function chordToneText(c: ChordTarget): string {
  return c.tones.map(spellingText).join(' · ');
}

/** Choose concrete MIDI notes for the hint voicing inside [lo, hi], centred in the range. */
export function voiceInRange(c: ChordTarget, lo: number, hi: number): number[] {
  const pcs = c.tones.map(spellingPc);
  const center = (lo + hi) / 2;
  let best: number[] | null = null;
  let bestScore = Infinity;
  for (let base = lo - 12; base <= hi; base++) {
    if (pc(base) !== pcs[0]) continue;
    const notes = [base];
    for (const p of pcs.slice(1)) {
      let n = notes[notes.length - 1] + 1;
      while (pc(n) !== p) n++;
      notes.push(n);
    }
    if (notes[0] < lo || notes[notes.length - 1] > hi) continue;
    const mean = notes.reduce((a, b) => a + b, 0) / notes.length;
    const score = Math.abs(mean - center + 2);
    if (score < bestScore) {
      bestScore = score;
      best = notes;
    }
  }
  if (best) return best;
  // Range too narrow for a close voicing: fold each tone into range.
  return pcs.map((p) => {
    let n = lo;
    while (pc(n) !== p) n++;
    return n;
  });
}
