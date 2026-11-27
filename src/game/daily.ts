/** Daily Trench: local-day date key, run number, seed and share card. */
import { type Stratum, stratumForDepth } from '../theory/chords';
import { hashString } from './rng';
import type { GateOutcome, Rank } from './scoring';

/**
 * Daily #1 is 2026-11-27. Like every Reharm Daily game, the Daily rolls over at LOCAL midnight
 * (ReharmLab-Dailys/design/data-contract.md), so the key is the player's calendar date.
 */
export const DAILY_EPOCH = '2026-11-27';
const EPOCH_UTC = Date.UTC(2026, 10, 27);
const DAY_MS = 86_400_000;

export const DAILY_GATES = 50;
export const METERS_PER_GATE = 175;

export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dailyNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.max(1, Math.floor((Date.UTC(y, m - 1, d) - EPOCH_UTC) / DAY_MS) + 1);
}

export function dailySeed(dateKey: string): number {
  return hashString(`chord-trench:daily:${dateKey}`);
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** "NOV 27 · #482" */
export function dailyLabel(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d} · #${dailyNumber(dateKey)}`;
}

const STRATUM_BLOCK: Record<Stratum, string> = { twilight: '🟩', midnight: '🟦', abyssal: '🟪', hadal: '🟨' };

/**
 * One block per 5 gates: the stratum colour if every gate in the segment was breached,
 * 🟥 if any gate in it was missed, ⬛ for segments never reached.
 */
export function strataBlocks(outcomes: readonly GateOutcome[], totalGates: number, gatesPerBlock = 5): string {
  const blocks: string[] = [];
  const count = Math.ceil(totalGates / gatesPerBlock);
  for (let b = 0; b < count; b++) {
    const seg = outcomes.slice(b * gatesPerBlock, (b + 1) * gatesPerBlock);
    if (seg.length === 0) {
      blocks.push('⬛');
      continue;
    }
    if (seg.includes('miss')) {
      blocks.push('🟥');
      continue;
    }
    const depth = b * gatesPerBlock * METERS_PER_GATE;
    blocks.push(STRATUM_BLOCK[stratumForDepth(depth)]);
  }
  return blocks.join('');
}

export interface ShareInput {
  mode: 'daily' | 'endless';
  dateKey: string;
  maxDepth: number;
  rank: Rank;
  breached: number;
  faced: number;
  accuracy: number;
  peakMultiplier: number;
  outcomes: readonly GateOutcome[];
  url?: string;
}

export function shareCardText(s: ShareInput): string {
  const head = s.mode === 'daily' ? `CHORD TRENCH · DAILY #${dailyNumber(s.dateKey)}` : 'CHORD TRENCH · ENDLESS DESCENT';
  const total = s.mode === 'daily' ? DAILY_GATES : Math.max(5, Math.ceil(s.faced / 5) * 5);
  const lines = [
    head,
    strataBlocks(s.outcomes, total),
    `${s.maxDepth.toLocaleString('en-US')}m · RANK ${s.rank}`,
    `${s.breached}/${s.faced} gates breached · ${(s.accuracy * 100).toFixed(1)}% accuracy · Peak ×${s.peakMultiplier}`,
  ];
  if (s.url) lines.push(s.url);
  return lines.join('\n');
}
