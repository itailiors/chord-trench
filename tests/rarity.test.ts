import { describe, expect, it } from 'vitest';
import { makeChord } from '../src/theory/chords';
import { REPEAT_TRIAD_FACTOR, chordKey, rarityMultiplier, satisfiesConstraint } from '../src/game/rarity';

describe('rarity mode prototype', () => {
  const none = new Set<string>();

  it('rewards a novel chord more than a plain triad', () => {
    const triad = rarityMultiplier(makeChord('C', 'maj'), none);
    const altered = rarityMultiplier(makeChord('C', '7#9'), none);
    expect(altered).toBeGreaterThan(triad);
  });

  it('scores a repeated plain triad very little', () => {
    const c = makeChord('C', 'maj');
    const fresh = rarityMultiplier(c, none);
    const repeated = rarityMultiplier(c, new Set([chordKey(c)]));
    expect(repeated).toBeCloseTo(fresh * REPEAT_TRIAD_FACTOR / 2);
  });

  it('keeps repeated non-triad chords at their base rarity', () => {
    const c = makeChord('C', '9');
    expect(rarityMultiplier(c, new Set([chordKey(c)]))).toBe(rarityMultiplier(c, none) / 2);
  });

  it('ranks rootless voicings above root position for the same quality', () => {
    expect(rarityMultiplier(makeChord('C', '9', 'rootless'), none))
      .toBeGreaterThan(rarityMultiplier(makeChord('C', '9', 'root'), none));
  });

  it('treats the same chord in a different voicing as a new chord', () => {
    const used = new Set([chordKey(makeChord('C', 'maj', 'root'))]);
    expect(rarityMultiplier(makeChord('C', 'maj', 'inv1'), used))
      .toBeGreaterThan(rarityMultiplier(makeChord('C', 'maj', 'root'), used));
  });

  it('checks gate constraints by root and by bass note', () => {
    expect(satisfiesConstraint(makeChord('C', 'maj'), { kind: 'root', pc: 0 })).toBe(true);
    expect(satisfiesConstraint(makeChord('D', 'min'), { kind: 'root', pc: 0 })).toBe(false);
    // C/E: bass is E (pc 4).
    expect(satisfiesConstraint(makeChord('C', 'maj', 'inv1'), { kind: 'bass', pc: 4 })).toBe(true);
    expect(satisfiesConstraint(makeChord('C', 'maj', 'inv1'), { kind: 'bass', pc: 0 })).toBe(false);
  });
});
