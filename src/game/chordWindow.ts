/**
 * Collects the notes that form the player's current chord attempt: everything held, plus notes
 * struck within the arpeggio window. After a breach the notes are consumed, so a held chord can't
 * also solve the next gate until it is struck again.
 */
export const ARPEGGIO_WINDOW_MS = 650;

interface NoteEntry {
  pressedAt: number;
  held: boolean;
  consumed: boolean;
}

export class ChordWindow {
  private notes = new Map<number, NoteEntry>();

  constructor(private readonly windowMs = ARPEGGIO_WINDOW_MS) {}

  press(midi: number, now: number): void {
    this.notes.set(midi, { pressedAt: now, held: true, consumed: false });
  }

  release(midi: number): void {
    const n = this.notes.get(midi);
    if (n) n.held = false;
  }

  /** Notes that currently count toward a chord attempt. */
  active(now: number): number[] {
    const out: number[] = [];
    for (const [midi, n] of this.notes) {
      if (n.consumed) {
        if (!n.held) this.notes.delete(midi);
        continue;
      }
      if (n.held || now - n.pressedAt <= this.windowMs) out.push(midi);
      else this.notes.delete(midi);
    }
    return out.sort((a, b) => a - b);
  }

  consume(): void {
    for (const n of this.notes.values()) n.consumed = true;
  }

  clear(): void {
    this.notes.clear();
  }
}
