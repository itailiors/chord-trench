/** localStorage persistence: settings, Endless bests, Daily results per date. All access is guarded. */
import type { Strictness } from '../theory/matcher';
import type { Rank } from './scoring';

export type Patch = 'rhodes' | 'bell' | 'pad';

export interface Settings {
  keycaps: boolean;
  hints: boolean;
  earOnly: boolean;
  strictness: Strictness;
  patch: Patch;
  volume: number;
  muted: boolean;
  reducedMotion: boolean;
  /** Computer-keyboard octave: MIDI note under A (Reharm Lab layout). */
  keyboardBase: number;
}

export const DEFAULT_SETTINGS: Settings = {
  keyboardBase: 60,
  keycaps: true,
  hints: false,
  earOnly: false,
  strictness: 'any',
  patch: 'rhodes',
  volume: 0.82,
  muted: false,
  reducedMotion: false,
};

export interface EndlessBest {
  depth: number;
  score: number;
}

export interface DailyResult {
  depth: number;
  score: number;
  rank: Rank;
  accuracy: number;
  breached: number;
  completed: boolean;
}

const KEY = {
  settings: 'chord-trench:v1:settings',
  endless: 'chord-trench:v1:endless',
  daily: 'chord-trench:v1:daily',
};

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function defaultStore(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class Persistence {
  constructor(readonly store: KV | null = defaultStore()) {}

  private read<T>(key: string): T | null {
    try {
      const raw = this.store?.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      this.store?.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or blocked: play on without saving */
    }
  }

  loadSettings(): Settings {
    return { ...DEFAULT_SETTINGS, ...(this.read<Partial<Settings>>(KEY.settings) ?? {}) };
  }

  saveSettings(s: Settings): void {
    this.write(KEY.settings, s);
  }

  endlessBest(): EndlessBest {
    return this.read<EndlessBest>(KEY.endless) ?? { depth: 0, score: 0 };
  }

  /** Returns true if this run set a new depth or score record. */
  recordEndless(depth: number, score: number): boolean {
    const best = this.endlessBest();
    const record = depth > best.depth || score > best.score;
    if (record) this.write(KEY.endless, { depth: Math.max(depth, best.depth), score: Math.max(score, best.score) });
    return record;
  }

  /** Every logged Daily, by local date key. */
  allDaily(): Record<string, DailyResult> {
    return this.read<Record<string, DailyResult>>(KEY.daily) ?? {};
  }

  daily(dateKey: string): DailyResult | null {
    return this.read<Record<string, DailyResult>>(KEY.daily)?.[dateKey] ?? null;
  }

  /** First finished run of the day is the official one. Returns false if one already existed. */
  recordDaily(dateKey: string, result: DailyResult): boolean {
    const all = this.read<Record<string, DailyResult>>(KEY.daily) ?? {};
    if (all[dateKey]) return false;
    all[dateKey] = result;
    this.write(KEY.daily, all);
    return true;
  }
}
