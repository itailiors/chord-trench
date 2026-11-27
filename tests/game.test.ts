import { describe, expect, it } from 'vitest';
import { chordText, voiceInRange } from '../src/theory/chords';
import { ChordWindow } from '../src/game/chordWindow';
import { DAILY_GATES, dailyLabel, dailyNumber, dailySeed, localDateKey, shareCardText, strataBlocks } from '../src/game/daily';
import { Persistence, type KV } from '../src/game/persistence';
import * as S from '../src/game/scoring';
import { GameSession, type RunSummary } from '../src/game/session';

const breach = (over: Partial<S.BreachInput> = {}): S.BreachInput => ({
  gateY: 0.3, clean: true, bassOk: false, difficulty: 3, noteCount: 3, chordText: 'C', ...over,
});

describe('Daily Trench seeding', () => {
  it('uses the local calendar date (like the Reharm Daily hub) and a sequential run number', () => {
    expect(localDateKey(new Date(2026, 10, 27, 23, 59))).toBe('2026-11-27');
    expect(localDateKey(new Date(2026, 10, 28, 0, 1))).toBe('2026-11-28');
    expect(dailyNumber('2026-11-27')).toBe(1);
    expect(dailyNumber('2026-11-28')).toBe(2);
    expect(dailyLabel('2026-12-05')).toBe('DEC 5 · #9');
  });

  it('gives every player the same chord sequence for a date', () => {
    const seq = (date: string) => {
      const s = new GameSession({ mode: 'daily', seed: dailySeed(date), strictness: 'any' });
      const out: string[] = [];
      let t = 0;
      const phase = (): string => s.phase; // re-read after mutations (defeats TS narrowing)
      while (phase() !== 'ended') {
        while (phase() !== 'descending' && phase() !== 'ended') s.update(0.1);
        if (phase() === 'ended') break;
        out.push(chordText(s.gate!.chord));
        t += 1000;
        for (const m of voiceInRange(s.gate!.chord, 48, 71)) s.noteOn(m, t);
      }
      return out;
    };
    const a = seq('2026-11-27');
    expect(a.length).toBe(DAILY_GATES);
    expect(seq('2026-11-27')).toEqual(a);
    expect(seq('2026-11-28')).not.toEqual(a);
  });
});

describe('scoring, combo and fever', () => {
  it('steps the combo multiplier ×1 → ×2 → ×4 → ×8 → ×12', () => {
    expect([0, 3, 4, 8, 14, 22, 50].map(S.comboMultiplier)).toEqual([1, 1, 2, 4, 8, 12, 12]);
  });

  it('early clean breaches are PERFECT, late or dirty ones are not', () => {
    const s = S.newRun();
    expect(S.applyBreach(s, breach({ gateY: 0.3 })).perfect).toBe(true);
    expect(S.applyBreach(s, breach({ gateY: 0.7 })).perfect).toBe(false);
    expect(S.applyBreach(s, breach({ gateY: 0.3, clean: false })).perfect).toBe(false);
    expect(S.applyBreach(s, breach({ gateY: 0.3 })).points).toBeGreaterThan(S.applyBreach(s, breach({ gateY: 0.7 })).points);
  });

  it('charges Harmonic Bloom to 100%, then doubles score and drains over time', () => {
    let s = S.newRun();
    let started = false;
    for (let i = 0; i < 8 && !started; i++) {
      const r = S.applyBreach(s, breach());
      s = r.state;
      started = r.feverStarted;
    }
    expect(started).toBe(true);
    expect(s.fever).toBe(true);
    const normal = S.applyBreach({ ...s, fever: false }, breach()).points;
    expect(S.applyBreach(s, breach()).points).toBe(normal * 2);
    const half = S.tick(s, S.FEVER_DURATION / 2).state;
    expect(half.charge).toBeCloseTo(0.5);
    const done = S.tick(half, S.FEVER_DURATION);
    expect(done.feverEnded).toBe(true);
    expect(done.state.fever).toBe(false);
    expect(done.state.charge).toBe(0);
  });

  it('a miss resets the streak, halves charge and cracks one tube with i-frames', () => {
    let s = S.applyBreach(S.newRun(), breach()).state;
    s = S.applyMiss(s, 3, true);
    expect(s.streak).toBe(0);
    expect(s.hull).toBe(3);
    expect(s.iframes).toBeGreaterThan(0);
    expect(S.applyMiss(s, 3, true).hull).toBe(3); // still invulnerable
    expect(S.applyMiss(S.newRun(), 3, false).hull).toBe(4); // warmup
  });

  it('computes accuracy and rank', () => {
    const s = { ...S.newRun(), notesCorrect: 90, notesWrong: 5, notesMissed: 5 };
    expect(S.accuracy(s)).toBeCloseTo(0.9);
    expect(S.rankFor(7200, 0.92)).toBe('HD');
    expect(S.rankFor(7200, 0.86)).toBe('S');
    expect(S.rankFor(4000, 0.8)).toBe('A');
    expect(S.rankFor(1600, 0.65)).toBe('B');
    expect(S.rankFor(600, 0.99)).toBe('C');
  });
});

describe('session', () => {
  it('breaches on a correct arpeggio and loses hull when a gate reaches the threshold', () => {
    let summary: RunSummary | null = null;
    const s = new GameSession({ mode: 'endless', seed: 1, strictness: 'any', events: { end: (r) => (summary = r) } });
    s.update(1);
    const notes = voiceInRange(s.gate!.chord, 48, 71);
    notes.forEach((m, i) => s.noteOn(m, i * 100));
    expect(s.run.breached).toBe(1);
    expect(s.run.outcomes[0]).toBe('perfect');
    for (let i = 0; i < 1000 && s.phase !== 'ended'; i++) s.update(0.1);
    expect(s.run.hull).toBe(0);
    expect(summary).not.toBeNull();
    expect(summary!.faced).toBe(5);
  });

  it('warmup stalls at the threshold without damage', () => {
    const s = new GameSession({ mode: 'practice', seed: 2, strictness: 'any' });
    for (let i = 0; i < 150; i++) s.update(0.1);
    expect(s.phase).toBe('stalled');
    expect(s.run.hull).toBe(4);
  });
});

describe('chord window', () => {
  it('keeps recently struck notes for arpeggios and consumes after a breach', () => {
    const w = new ChordWindow(500);
    w.press(60, 0);
    w.release(60);
    w.press(64, 200);
    expect(w.active(300)).toEqual([60, 64]);
    expect(w.active(800)).toEqual([64]);
    w.consume();
    expect(w.active(800)).toEqual([]);
  });
});

describe('share card and persistence', () => {
  it('builds an accurate share card', () => {
    const outcomes: S.GateOutcome[] = [...Array(10).fill('perfect'), 'miss', ...Array(4).fill('hit')];
    expect(strataBlocks(outcomes, 50)).toBe('🟩🟩🟥⬛⬛⬛⬛⬛⬛⬛');
    const text = shareCardText({
      mode: 'daily', dateKey: '2026-11-27', maxDepth: 2625, rank: 'B', breached: 14, faced: 15,
      accuracy: 0.946, peakMultiplier: 4, outcomes,
    });
    expect(text.split('\n')).toEqual([
      'CHORD TRENCH · DAILY #1',
      '🟩🟩🟥⬛⬛⬛⬛⬛⬛⬛',
      '2,625m · RANK B',
      '14/15 gates breached · 94.6% accuracy · Peak ×4',
    ]);
  });

  it('persists settings, endless best and first daily result', () => {
    const mem = new Map<string, string>();
    const kv: KV = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
    const p = new Persistence(kv);
    p.saveSettings({ ...p.loadSettings(), patch: 'bell', volume: 0.4 });
    expect(new Persistence(kv).loadSettings().patch).toBe('bell');
    expect(p.recordEndless(1000, 5000)).toBe(true);
    expect(p.recordEndless(500, 100)).toBe(false);
    expect(p.endlessBest()).toEqual({ depth: 1000, score: 5000 });
    const r = { depth: 1, score: 1, rank: 'C' as const, accuracy: 1, breached: 1, completed: false };
    expect(p.recordDaily('2026-11-27', r)).toBe(true);
    expect(p.recordDaily('2026-11-27', { ...r, score: 9 })).toBe(false);
    expect(p.daily('2026-11-27')?.score).toBe(1);
  });
});
