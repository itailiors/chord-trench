import { describe, expect, it } from 'vitest';
import { HUB_KEY, doneRecord, emitHubRecord, hubStats, progressRecord } from '../src/game/hubRecord';
import type { DailyResult, KV } from '../src/game/persistence';
import { InputHub } from '../src/input/InputHub';
import { clampBase, keycapLabels } from '../src/input/keymap';

const key = (code: string, extra: Partial<KeyboardEvent> = {}) =>
  ({ code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {}, ...extra }) as KeyboardEvent;

describe('computer keyboard (Reharm Lab layout)', () => {
  const setup = () => {
    const hub = new InputHub();
    const on: number[] = [];
    const off: number[] = [];
    hub.listen({ noteOn: (m) => on.push(m), noteOff: (m) => off.push(m) });
    return { hub, on, off };
  };

  it('home row is white keys from C, upper row black keys', () => {
    const { hub, on } = setup();
    for (const c of ['KeyA', 'KeyW', 'KeyD', 'KeyG', 'KeyJ', 'KeyK', 'Quote']) hub.handleKey(key(c), true);
    expect(on).toEqual([60, 61, 64, 67, 71, 72, 77]);
  });

  it('Z / X shift the octave, and key-up releases the note the key started', () => {
    const { hub, on, off } = setup();
    let base = 0;
    hub.onOctave = (b) => (base = b);
    hub.handleKey(key('KeyA'), true);
    hub.handleKey(key('KeyZ'), true);
    expect(base).toBe(48);
    hub.handleKey(key('KeyA'), false);
    expect(off).toEqual([60]);
    hub.handleKey(key('KeyA'), true);
    expect(on).toEqual([60, 48]);
  });

  it('ignores auto-repeat and modifier chords; clamps the octave', () => {
    const { hub, on } = setup();
    hub.handleKey(key('KeyA'), true);
    hub.handleKey(key('KeyA', { repeat: true }), true);
    expect(hub.handleKey(key('KeyS', { ctrlKey: true }), true)).toBe(false);
    expect(on).toEqual([60]);
    expect(clampBase(12)).toBe(36);
    expect(clampBase(100)).toBe(72);
  });

  it('releases on key-up even while a modifier is held', () => {
    const { hub, off } = setup();
    hub.handleKey(key('KeyA'), true);
    hub.handleKey(key('KeyA', { ctrlKey: true }), false);
    expect(off).toEqual([60]);
  });

  it('labels keycaps where the notes actually land, folding into the drawn deck', () => {
    const desk = keycapLabels(60, 48, 71); // desktop deck C3–B4, A = C4
    expect(desk.get(60)).toBe('A/K'); // K = C5 folds onto C4
    expect(desk.get(65)).toBe("F/'");
    expect(desk.get(71)).toBe('J');
    expect(desk.get(59)).toBeUndefined();
    const mobile = keycapLabels(48, 60, 77); // mobile deck C4–F5 after Z
    expect(mobile.get(60)).toBe('A/K');
    expect(mobile.get(72)).toBeUndefined();
    expect(keycapLabels(48, 48, 71).get(48)).toBe('A');
  });
});

describe('Reharm Daily hub record (daily:v1:chord-trench)', () => {
  const r = (depth: number): DailyResult => ({ depth, score: 1, rank: 'A', accuracy: 0.9, breached: 20, completed: false });

  it('computes streak, best and played count from logged dailies', () => {
    const all = { '2026-11-25': r(1000), '2026-11-26': r(3000), '2026-11-27': r(2000) };
    expect(hubStats(all, '2026-11-27')).toEqual({ streak: 3, bestScore: 3000, playedCount: 3 });
    expect(hubStats(all, '2026-11-28').streak).toBe(3); // today not played yet: streak still alive
    expect(hubStats(all, '2026-11-29').streak).toBe(0);
  });

  it('writes the contract shape and never regresses a finished day', () => {
    const mem = new Map<string, string>();
    const kv: KV = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
    const stats = { streak: 1, bestScore: 4375, playedCount: 1 };
    emitHubRecord(kv, progressRecord('2026-11-27', 1, stats, 1));
    expect(JSON.parse(mem.get(HUB_KEY)!).status).toBe('in_progress');
    emitHubRecord(kv, doneRecord('2026-11-27', 1, r(4375), stats, 2));
    const done = JSON.parse(mem.get(HUB_KEY)!);
    expect(done).toMatchObject({
      v: 1, gameId: 'chord-trench', dateKey: '2026-11-27', puzzleNo: 1, status: 'done', score: 4375,
      scoreLabel: '4,375m · Rank A', shareText: '🌊 CHORD TRENCH: 4,375m · Rank A',
    });
    emitHubRecord(kv, progressRecord('2026-11-27', 1, stats, 3));
    expect(JSON.parse(mem.get(HUB_KEY)!).status).toBe('done');
    emitHubRecord(kv, progressRecord('2026-11-28', 2, stats, 4));
    expect(JSON.parse(mem.get(HUB_KEY)!).dateKey).toBe('2026-11-28');
  });
});
