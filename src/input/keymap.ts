/**
 * Computer-keyboard piano, same layout as Reharm Lab (TheWoodshed apps/web/src/midi/qwerty.ts):
 *
 *     W E   T Y U   O P
 *    A S D F G H J K L ; '
 *    C D E F G A B C D E F
 *
 * The home row is the white keys, the row above the black keys, Z / X shift the octave.
 * Matched on KeyboardEvent.code (the physical key), so AZERTY/QWERTZ keep the same shape.
 */

/** physical key → semitones above the base C */
export const QWERTY_LAYOUT: Record<string, number> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11,
  KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17,
};

/** The letter printed on each key, by offset, for keycap badges. */
export const QWERTY_LABELS: Record<number, string> = {
  0: 'A', 1: 'W', 2: 'S', 3: 'E', 4: 'D', 5: 'F', 6: 'T', 7: 'G', 8: 'Y', 9: 'H', 10: 'U', 11: 'J',
  12: 'K', 13: 'O', 14: 'L', 15: 'P', 16: ';', 17: "'",
};

export const OCTAVE_DOWN = 'KeyZ';
export const OCTAVE_UP = 'KeyX';

/** Lowest / highest allowed base C (C2 … C5); notes outside the drawn deck fold onto it. */
const BASE_MIN = 36;
const BASE_MAX = 72;
export const DEFAULT_BASE = 60;

export function clampBase(b: number): number {
  return Math.min(BASE_MAX, Math.max(BASE_MIN, Math.round(b / 12) * 12));
}

/** Keycap label for `midi` when A sits on `base`, or '' if the key isn't under the fingers. */
export function capFor(midi: number, base: number): string {
  return QWERTY_LABELS[midi - base] ?? '';
}
