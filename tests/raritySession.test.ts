import { describe, expect, it } from 'vitest';
import { GameSession, type BreachEvent } from '../src/game/session';

function setup(rarity?: boolean) {
  const breaches: BreachEvent[] = [];
  const s = new GameSession({ mode: 'endless', seed: 7, strictness: 'any', rarity, events: { breach: (e) => breaches.push(e) } });
  s.update(0.7); // gap -> spawn
  return { s, breaches };
}

/** Play a major triad on `rootPc`; it satisfies either a root or a bass constraint on that pc. */
function playTriad(s: GameSession, rootPc: number, now: number) {
  for (const iv of [0, 4, 7]) s.noteOn(48 + rootPc + iv, now);
}

describe('rarity mode in GameSession', () => {
  it('is off by default: gates carry no constraint', () => {
    const { s } = setup();
    expect(s.rarity).toBe(false);
    expect(s.gate?.constraint).toBeUndefined();
  });

  it('gives each gate a constraint when enabled', () => {
    const { s } = setup(true);
    expect(s.gate?.constraint).toBeDefined();
  });

  it('breaches on any chord meeting the constraint and reports its multiplier', () => {
    const { s, breaches } = setup(true);
    playTriad(s, s.gate!.constraint!.pc, 0);
    expect(breaches).toHaveLength(1);
    expect(breaches[0].played?.multiplier).toBeGreaterThan(1); // novel chord
    expect(breaches[0].points).toBeGreaterThan(0);
    expect(s.run.score).toBe(breaches[0].points);
  });

  it('does not breach when the chord misses the constraint', () => {
    const { s, breaches } = setup(true);
    playTriad(s, s.gate!.constraint!.pc + 1, 0);
    expect(breaches).toHaveLength(0);
    expect(s.run.hull).toBeGreaterThan(0);
  });
});
