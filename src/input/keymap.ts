/** QWERTY → MIDI map (by KeyboardEvent.code, so it is layout-independent) and keycap labels. */

/** [code, cap label, midi] — Z..M row = C3–B3, Q..U = C4–B4, I O P [ = C5–F5, black keys on the row above. */
const MAP: [string, string, number][] = [
  ['KeyZ', 'Z', 48], ['KeyS', 'S', 49], ['KeyX', 'X', 50], ['KeyD', 'D', 51], ['KeyC', 'C', 52],
  ['KeyV', 'V', 53], ['KeyG', 'G', 54], ['KeyB', 'B', 55], ['KeyH', 'H', 56], ['KeyN', 'N', 57],
  ['KeyJ', 'J', 58], ['KeyM', 'M', 59],
  ['KeyQ', 'Q', 60], ['Digit2', '2', 61], ['KeyW', 'W', 62], ['Digit3', '3', 63], ['KeyE', 'E', 64],
  ['KeyR', 'R', 65], ['Digit5', '5', 66], ['KeyT', 'T', 67], ['Digit6', '6', 68], ['KeyY', 'Y', 69],
  ['Digit7', '7', 70], ['KeyU', 'U', 71],
  ['KeyI', 'I', 72], ['Digit9', '9', 73], ['KeyO', 'O', 74], ['Digit0', '0', 75], ['KeyP', 'P', 76],
  ['BracketLeft', '[', 77],
];

export const CODE_TO_MIDI = new Map(MAP.map(([code, , midi]) => [code, midi]));
export const MIDI_TO_CAP = new Map(MAP.map(([, cap, midi]) => [midi, cap]));
