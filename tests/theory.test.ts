import { describe, expect, it } from 'vitest';
import { STRATA, chordHtml, chordText, chordToneText, makeChord, stratumForDepth, voiceInRange } from '../src/theory/chords';
import { generateChord } from '../src/theory/generator';
import { detectChord, matchChord, notesText } from '../src/theory/matcher';
import { foldIntoRange, midiName, parseSpelling, pc, spellInterval, spellingText } from '../src/theory/notes';
import { mulberry32 } from '../src/game/rng';

describe('notes', () => {
  it('names MIDI keys with Unicode sharps', () => {
    expect(midiName(48)).toBe('C3');
    expect(midiName(61)).toBe('C♯4');
    expect(midiName(77)).toBe('F5');
  });

  it('spells intervals enharmonically by degree', () => {
    const fs = parseSpelling('F♯');
    expect(spellingText(spellInterval(fs, 3, 3))).toBe('A');
    expect(spellingText(spellInterval(fs, 6, 5))).toBe('C');
    expect(spellingText(spellInterval(parseSpelling('E♭'), 4, 3))).toBe('G');
    expect(spellingText(spellInterval(parseSpelling('A♭'), 3, 3))).toBe('C♭');
  });

  it('folds out-of-range MIDI notes by octaves', () => {
    expect(foldIntoRange(36, 48, 71)).toBe(48);
    expect(foldIntoRange(84, 48, 71)).toBe(60);
    expect(foldIntoRange(55, 48, 71)).toBe(55);
  });
});

describe('chord library formatting', () => {
  it('renders structured symbol markup with true accidentals', () => {
    const c = makeChord('F♯', 'm7b5');
    expect(chordText(c)).toBe('F♯m7♭5');
    expect(chordHtml(c)).toBe('F<span class="ct-acc">♯</span><span class="ct-ext">m7♭5</span>');
    expect(chordToneText(c)).toBe('F♯ · A · C · E');
  });

  it('builds inversions with slash bass and bass pitch class', () => {
    const c = makeChord('C', 'maj', 'inv1');
    expect(chordText(c)).toBe('C/E');
    expect(c.bassPc).toBe(4);
    expect(chordToneText(c)).toBe('E · G · C');
    expect(chordText(makeChord('C', 'maj', 'inv2'))).toBe('C/G');
  });

  it('rootless voicings drop root and 5th but allow the root', () => {
    const c = makeChord('G', '9', 'rootless');
    expect(c.required.sort()).toEqual([pc(59), pc(65), pc(69)].sort());
    expect(c.optional).toContain(7);
    expect(c.bassPc).toBe(11);
  });

  it('voices hints inside the visible range', () => {
    for (const [lo, hi] of [[48, 71], [60, 77]]) {
      const v = voiceInRange(makeChord('E♭', 'maj9'), lo, hi);
      expect(v.length).toBe(5);
      expect(Math.min(...v)).toBeGreaterThanOrEqual(lo);
      expect(Math.max(...v)).toBeLessThanOrEqual(hi);
    }
  });
});

describe('chord generation across strata', () => {
  const sample = (depth: number, n = 300) => {
    const rng = mulberry32(1234);
    return Array.from({ length: n }, () => generateChord(rng, depth));
  };

  it('maps depth to strata bands', () => {
    expect(stratumForDepth(0)).toBe('twilight');
    expect(stratumForDepth(999)).toBe('twilight');
    expect(stratumForDepth(1000)).toBe('midnight');
    expect(stratumForDepth(3500)).toBe('abyssal');
    expect(stratumForDepth(7000)).toBe('hadal');
    expect(STRATA.length).toBe(4);
  });

  it('twilight: only root-position major/minor triads', () => {
    for (const c of sample(500)) {
      expect(['maj', 'min']).toContain(c.quality.id);
      expect(c.voicing).toBe('root');
    }
  });

  it('midnight: introduces dim/aug/sus/7ths, never deeper tiers', () => {
    const ids = new Set(sample(2000).map((c) => c.quality.id));
    for (const id of ['dim', 'aug', 'sus2', 'sus4', '7', 'maj7', 'm7']) expect(ids).toContain(id);
    for (const c of sample(2000)) expect(c.quality.tier).toBeLessThanOrEqual(1);
  });

  it('abyssal: half-diminished, dim7, 9ths and inversions', () => {
    const chords = sample(5000);
    const ids = new Set(chords.map((c) => c.quality.id));
    for (const id of ['m7b5', 'dim7', '9']) expect(ids).toContain(id);
    expect(chords.some((c) => c.voicing === 'inv1')).toBe(true);
    expect(chords.some((c) => c.voicing === 'inv2')).toBe(true);
    for (const c of chords) expect(c.quality.tier).toBeLessThanOrEqual(2);
  });

  it('hadal: altered dominants, maj9/m9 and rootless voicings', () => {
    const chords = sample(8000);
    const ids = new Set(chords.map((c) => c.quality.id));
    for (const id of ['7#9', '7b9', 'maj9', 'm9']) expect(ids).toContain(id);
    expect(chords.some((c) => c.voicing === 'rootless')).toBe(true);
  });

  it('never repeats the same chord twice in a row when asked to avoid it', () => {
    const rng = mulberry32(7);
    let prev = generateChord(rng, 0);
    for (let i = 0; i < 200; i++) {
      const c = generateChord(rng, 0, prev);
      expect(chordText(c) === chordText(prev) && c.voicing === prev.voicing).toBe(false);
      prev = c;
    }
  });
});

describe('matching', () => {
  const cmaj7 = makeChord('C', 'maj7');

  it('Any Inversion matches the pitch-class set in any voicing/octave', () => {
    expect(matchChord(cmaj7, [60, 64, 67, 71], 'any').match).toBe(true);
    expect(matchChord(cmaj7, [52, 59, 60, 67], 'any').match).toBe(true);
    expect(matchChord(cmaj7, [48, 60, 64, 67, 71], 'any').match).toBe(true);
  });

  it('rejects incomplete or dissonant input', () => {
    expect(matchChord(cmaj7, [60, 64, 67], 'any').match).toBe(false);
    const r = matchChord(cmaj7, [60, 64, 67, 71, 61], 'any');
    expect(r.match).toBe(false);
    expect(r.wrong).toEqual([1]);
  });

  it('Exact Voicing requires the target bass note', () => {
    const inv1 = makeChord('C', 'maj', 'inv1');
    expect(matchChord(inv1, [60, 64, 67], 'any').match).toBe(true);
    expect(matchChord(inv1, [60, 64, 67], 'exact').match).toBe(false);
    expect(matchChord(inv1, [52, 55, 60], 'exact').match).toBe(true);
    expect(matchChord(inv1, [52, 55, 60], 'exact').bassOk).toBe(true);
  });

  it('optional 5th may be omitted from 9th chords', () => {
    const g9 = makeChord('G', '9');
    expect(matchChord(g9, [55, 59, 65, 69], 'any').match).toBe(true);
    expect(matchChord(g9, [55, 59, 62, 65, 69], 'any').match).toBe(true);
  });

  it('detects chords and inversions for the INPUT pill', () => {
    expect(detectChord([60, 64, 67])).toBe('C');
    expect(detectChord([60, 64, 67, 71])).toBe('Cmaj7');
    expect(detectChord([52, 55, 60])).toBe('C/E');
    expect(detectChord([54, 57, 60, 64])).toBe('F♯m7♭5');
    expect(detectChord([60, 64])).toBeNull();
    expect(notesText([67, 60, 64])).toBe('C4 · E4 · G4');
  });
});
