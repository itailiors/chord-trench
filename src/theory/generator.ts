/** Depth-scaled chord generation. Pure: same rng stream → same chord sequence. */
import { type ChordTarget, QUALITIES, type QualityId, STRATA, type Voicing, makeChord, rootSpelling, stratumForDepth } from './chords';

export type Rng = () => number;

const TIER_POOLS: QualityId[][] = [
  ['maj', 'min'],
  ['dim', 'aug', 'sus2', 'sus4', '7', 'maj7', 'm7'],
  ['m7b5', 'dim7', '9'],
  ['7#9', '7b9', 'maj9', 'm9'],
];

/** Qualities that may appear inverted in the abyssal tier. */
const INVERTIBLE: QualityId[] = ['maj', 'min', '7', 'maj7', 'm7'];
const ROOTLESS: QualityId[] = ['9', 'maj9', 'm9'];

const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length) % items.length];

/** Generate one chord for a gate at `depth` metres. `avoid` prevents immediate repeats. */
export function generateChord(rng: Rng, depth: number, avoid?: ChordTarget): ChordTarget {
  for (let attempt = 0; attempt < 8; attempt++) {
    const chord = rollChord(rng, depth);
    if (!avoid || chordKey(chord) !== chordKey(avoid)) return chord;
  }
  return rollChord(rng, depth);
}

function chordKey(c: ChordTarget): string {
  return `${c.root.letter}${c.root.acc}-${c.quality.id}-${c.voicing}`;
}

function rollChord(rng: Rng, depth: number): ChordTarget {
  const tier = STRATA.indexOf(stratumForDepth(depth));
  // 60% the newest tier, otherwise a review chord from an earlier tier.
  const useTier = tier === 0 || rng() < 0.6 ? tier : Math.floor(rng() * tier);
  const rootPc = Math.floor(rng() * 12) % 12;
  let qualityId: QualityId;
  let voicing: Voicing = 'root';

  if (useTier === 2 && rng() < 0.45) {
    qualityId = pick(rng, INVERTIBLE);
    voicing = rng() < 0.5 ? 'inv1' : 'inv2';
  } else if (useTier === 3 && rng() < 0.35) {
    qualityId = pick(rng, ROOTLESS);
    voicing = 'rootless';
  } else {
    qualityId = pick(rng, TIER_POOLS[useTier]);
  }
  return makeChord(rootSpelling(rootPc, QUALITIES[qualityId]), qualityId, voicing);
}
