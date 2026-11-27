/** HUD number formatting (tabular, zero-padded like the design reference). */
import type { Stratum } from '../theory/chords';

/** 640 → "0,640"; 12345 → "12,345". */
export function depthPadded(m: number): string {
  return Math.max(0, Math.round(m)).toString().padStart(4, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 24850 → "024,850". */
export function scorePadded(n: number): string {
  return Math.max(0, Math.round(n)).toString().padStart(6, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export const thousands = (n: number): string => Math.round(n).toLocaleString('en-US');

export const STRATUM_LABEL: Record<Stratum, string> = {
  twilight: 'TWILIGHT ZONE',
  midnight: 'MIDNIGHT ZONE',
  abyssal: 'ABYSSAL ZONE',
  hadal: 'HADAL FLOOR',
};

export const STRATUM_SHORT: Record<Stratum, string> = {
  twilight: 'TWILIGHT',
  midnight: 'MIDNIGHT',
  abyssal: 'ABYSSAL',
  hadal: 'HADAL',
};

/** Five altimeter ticks around the current depth (shallow → deep); the middle one is live. */
export function altimeterTicks(depth: number): number[] {
  const base = Math.round(depth / 100) * 100;
  return [base - 200, base - 100, depth, base + 100, base + 200].map((v) => Math.max(0, Math.round(v)));
}
