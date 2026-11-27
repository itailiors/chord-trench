/**
 * Reharm Daily hub record (`daily:v1:chord-trench`).
 * Contract: ReharmLab-Dailys/design/data-contract.md §1 (all games share the itailiors.github.io
 * origin, so the hub reads this straight from localStorage). dateKey is the LOCAL calendar date.
 */
import type { KV } from './persistence';
import type { DailyResult } from './persistence';
import type { Rank } from './scoring';

export const HUB_KEY = 'daily:v1:chord-trench';
export const HUB_URL = 'https://itailiors.github.io/reharm-daily/';
export const HUB_SHARE_URL = `${HUB_URL}?open=share`;
export const LAB_CHANGES_URL = 'https://itailiors.github.io/reharm-lab/?mode=changes&from=reharm-daily';

export type HubStatus = 'new' | 'in_progress' | 'done';

export interface HubRecord {
  v: 1;
  gameId: 'chord-trench';
  dateKey: string;
  puzzleNo: number;
  status: HubStatus;
  score: number | null;
  scoreLabel: string;
  tierIcon?: string;
  streak: number;
  bestScore: number | null;
  playedCount: number;
  progressLabel?: string;
  shareText?: string;
  labMove?: null;
  updatedAt: number;
}

const RANK_ICON: Record<Rank, string> = { HD: '🌋', S: '💎', A: '🔷', B: '🔹', C: '▫️' };

const prevDay = (key: string): string => {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) - 86_400_000);
  return t.toISOString().slice(0, 10);
};

export interface HubStats {
  streak: number;
  bestScore: number | null;
  playedCount: number;
}

/** Consecutive logged days ending today (or yesterday, so the streak isn't broken before you play). */
export function hubStats(all: Record<string, DailyResult>, today: string): HubStats {
  let day = all[today] ? today : prevDay(today);
  let streak = 0;
  while (all[day]) {
    streak++;
    day = prevDay(day);
  }
  const depths = Object.values(all).map((r) => r.depth);
  return { streak, bestScore: depths.length ? Math.max(...depths) : null, playedCount: depths.length };
}

export function doneRecord(dateKey: string, puzzleNo: number, r: DailyResult, stats: HubStats, now = Date.now()): HubRecord {
  const depth = r.depth.toLocaleString('en-US');
  return {
    v: 1,
    gameId: 'chord-trench',
    dateKey,
    puzzleNo,
    status: 'done',
    score: r.depth,
    scoreLabel: `${depth}m · Rank ${r.rank}`,
    tierIcon: RANK_ICON[r.rank],
    ...stats,
    shareText: `🌊 CHORD TRENCH: ${depth}m · Rank ${r.rank}${r.completed ? ' · Floor reached' : ''}`,
    labMove: null,
    updatedAt: now,
  };
}

export function progressRecord(dateKey: string, puzzleNo: number, stats: HubStats, now = Date.now()): HubRecord {
  return {
    v: 1,
    gameId: 'chord-trench',
    dateKey,
    puzzleNo,
    status: 'in_progress',
    score: null,
    scoreLabel: 'Diving…',
    progressLabel: 'Diving…',
    ...stats,
    updatedAt: now,
  };
}

/** The first finished run of a day is the official one: a done day is never overwritten. */
export function shouldReplace(prev: Partial<HubRecord> | null, next: HubRecord): boolean {
  return !(prev?.dateKey === next.dateKey && prev.status === 'done');
}

export function emitHubRecord(kv: KV | null, next: HubRecord): void {
  if (!kv) return;
  try {
    const raw = kv.getItem(HUB_KEY);
    const prev = raw ? (JSON.parse(raw) as Partial<HubRecord>) : null;
    if (shouldReplace(prev, next)) kv.setItem(HUB_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: the game still works */
  }
}
