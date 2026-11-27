/**
 * Merges QWERTY, pointer/multi-touch and Web MIDI into one note stream. A note sounds while any
 * source holds it, so overlapping sources never cause stuck or double notes.
 */
import { DEFAULT_BASE, OCTAVE_DOWN, OCTAVE_UP, QWERTY_LAYOUT, clampBase } from './keymap';

export type Source = 'key' | 'pointer' | 'midi';

export interface NoteListener {
  noteOn(midi: number, velocity: number, source: Source): void;
  noteOff(midi: number, source: Source): void;
}

export interface MidiStatus {
  state: 'unsupported' | 'pending' | 'denied' | 'none' | 'ready';
  devices: string[];
}

export class InputHub {
  private holders = new Map<number, Set<string>>();
  private listeners: NoteListener[] = [];
  midiStatus: MidiStatus = { state: 'pending', devices: [] };
  onMidiStatus: (s: MidiStatus) => void = () => {};
  private midiAccess: MIDIAccess | null = null;

  listen(l: NoteListener): void {
    this.listeners.push(l);
  }

  press(midi: number, holder: string, source: Source, velocity = 0.8): void {
    let set = this.holders.get(midi);
    if (!set) this.holders.set(midi, (set = new Set()));
    if (set.has(holder)) return;
    set.add(holder);
    if (set.size === 1) for (const l of this.listeners) l.noteOn(midi, velocity, source);
  }

  release(midi: number, holder: string, source: Source): void {
    const set = this.holders.get(midi);
    if (!set || !set.delete(holder)) return;
    if (set.size === 0) {
      this.holders.delete(midi);
      for (const l of this.listeners) l.noteOff(midi, source);
    }
  }

  releaseAll(): void {
    for (const [midi] of this.holders) for (const l of this.listeners) l.noteOff(midi, 'key');
    this.holders.clear();
    this.keyDown.clear();
  }

  held(): number[] {
    return [...this.holders.keys()];
  }

  // ------------------------------------------------------------- QWERTY (Reharm Lab layout)

  /** MIDI note under A. Always a C. */
  qwertyBase = DEFAULT_BASE;
  onOctave: (base: number) => void = () => {};
  /** physical key → the note it started, so key-up releases the right pitch after an octave shift */
  private keyDown = new Map<string, number>();

  setQwertyBase(base: number): void {
    this.qwertyBase = clampBase(base);
  }

  /** Returns true if the event was a piano key or octave key (and was handled). */
  handleKey(e: KeyboardEvent, down: boolean): boolean {
    // Key-up always releases (even with a modifier held), or the note would stick.
    if (down && (e.ctrlKey || e.metaKey || e.altKey)) return false;
    if (!down) {
      const midi = this.keyDown.get(e.code);
      if (midi === undefined) return false;
      e.preventDefault();
      this.keyDown.delete(e.code);
      this.release(midi, `key:${e.code}`, 'key');
      return true;
    }
    const offset = QWERTY_LAYOUT[e.code];
    const isShift = e.code === OCTAVE_DOWN || e.code === OCTAVE_UP;
    if (offset === undefined && !isShift) return false;
    e.preventDefault();
    if (e.repeat) return true; // auto-repeat is not a new strike
    if (isShift) {
      const next = clampBase(this.qwertyBase + (e.code === OCTAVE_UP ? 12 : -12));
      if (next !== this.qwertyBase) {
        this.qwertyBase = next;
        this.onOctave(next);
      }
      return true;
    }
    if (this.keyDown.has(e.code)) return true;
    const midi = this.qwertyBase + offset;
    this.keyDown.set(e.code, midi);
    this.press(midi, `key:${e.code}`, 'key');
    return true;
  }

  // ------------------------------------------------------------- Pointer (glissando-safe multi-touch)

  /**
   * Bind pointer input to the piano bed. Each pointer holds at most one key; sliding a finger
   * across keys releases the old key and presses the new one (glissando).
   */
  bindPointer(bed: HTMLElement, onPress?: (midi: number, el: HTMLElement) => void): void {
    const current = new Map<number, number>();
    const keyAt = (x: number, y: number): HTMLElement | null => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.ct-key');
      return el && bed.contains(el) ? el : null;
    };
    const set = (pointerId: number, el: HTMLElement | null) => {
      const midi = el ? Number(el.dataset.midi) : undefined;
      const prev = current.get(pointerId);
      if (prev === midi) return;
      if (prev !== undefined) this.release(prev, `ptr:${pointerId}`, 'pointer');
      if (midi === undefined) {
        current.delete(pointerId);
        return;
      }
      current.set(pointerId, midi);
      this.press(midi, `ptr:${pointerId}`, 'pointer');
      onPress?.(midi, el!);
    };
    bed.addEventListener('pointerdown', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.ct-key');
      if (!el) return;
      e.preventDefault();
      bed.setPointerCapture?.(e.pointerId);
      set(e.pointerId, el);
    });
    bed.addEventListener('pointermove', (e) => {
      if (!current.has(e.pointerId)) return;
      set(e.pointerId, keyAt(e.clientX, e.clientY));
    });
    const end = (e: PointerEvent) => set(e.pointerId, null);
    bed.addEventListener('pointerup', end);
    bed.addEventListener('pointercancel', end);
    bed.addEventListener('lostpointercapture', end);
    bed.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ------------------------------------------------------------- Web MIDI

  async initMidi(): Promise<void> {
    if (!('requestMIDIAccess' in navigator)) {
      this.setMidiStatus({ state: 'unsupported', devices: [] });
      return;
    }
    try {
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      this.midiAccess.onstatechange = () => this.scanMidi();
      this.scanMidi();
    } catch {
      this.setMidiStatus({ state: 'denied', devices: [] });
    }
  }

  /** Re-enumerate inputs (Rescan button). */
  async rescanMidi(): Promise<void> {
    if (!this.midiAccess) await this.initMidi();
    else this.scanMidi();
  }

  private scanMidi(): void {
    const access = this.midiAccess;
    if (!access) return;
    const devices: string[] = [];
    access.inputs.forEach((input) => {
      if (input.state === 'disconnected') return;
      devices.push(input.name || 'MIDI Device');
      input.onmidimessage = (msg) => this.handleMidi(input.id, msg.data);
    });
    this.setMidiStatus({ state: devices.length ? 'ready' : 'none', devices });
  }

  private handleMidi(inputId: string, data: Uint8Array | null): void {
    if (!data || data.length < 3) return;
    const cmd = data[0] & 0xf0;
    const ch = data[0] & 0x0f;
    const note = data[1];
    const vel = data[2];
    const holder = `midi:${inputId}:${ch}:${note}`;
    if (cmd === 0x90 && vel > 0) this.press(note, holder, 'midi', vel / 127);
    else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) this.release(note, holder, 'midi');
    else if (cmd === 0xb0 && (note === 123 || note === 120)) {
      // All Notes Off / All Sound Off
      for (const [midi, set] of this.holders) for (const h of [...set]) if (h.startsWith(`midi:${inputId}:${ch}:`)) this.release(midi, h, 'midi');
    }
  }

  private setMidiStatus(s: MidiStatus): void {
    this.midiStatus = s;
    this.onMidiStatus(s);
  }
}
