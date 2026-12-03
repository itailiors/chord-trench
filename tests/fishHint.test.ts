import { describe, expect, it } from 'vitest';
import { fishDue, fishHintsAllowed, pickFishTarget } from '../src/game/fishHint';

describe('fish hints', () => {
  it('never help on hard settings', () => {
    expect(fishHintsAllowed({ strictness: 'any', earOnly: false })).toBe(true);
    expect(fishHintsAllowed({ strictness: 'exact', earOnly: false })).toBe(false);
    expect(fishHintsAllowed({ strictness: 'any', earOnly: true })).toBe(false);
  });

  it('leap only once the gate is close', () => {
    expect(fishDue(0)).toBe(0);
    expect(fishDue(0.59)).toBe(0);
    expect(fishDue(0.6)).toBe(1);
    expect(fishDue(0.85)).toBe(2);
  });

  it('point at the first missing note, by pitch class', () => {
    const cmaj = [60, 64, 67];
    expect(pickFishTarget(cmaj, [], [])).toBe(60);
    expect(pickFishTarget(cmaj, [48], [])).toBe(64); // C held in another octave
    expect(pickFishTarget(cmaj, [], [60])).toBe(64);
    expect(pickFishTarget(cmaj, [64], [60])).toBe(67);
    expect(pickFishTarget(cmaj, [60, 64, 67], [])).toBeNull();
  });
});
