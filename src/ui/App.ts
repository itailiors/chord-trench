/**
 * UI controller: owns screens/overlays and drives every visual hook documented in
 * design/HANDOFF_FOR_LOGIC.md (data-* attributes, CSS custom properties, VFX classes and
 * TrenchVFXEngine triggers). Game rules live in GameSession; this file only translates.
 */
import { AudioEngine } from '../audio/AudioEngine';
import { dailyLabel, dailyNumber, dailySeed, shareCardText, localDateKey } from '../game/daily';
import { HUB_SHARE_URL, HUB_URL, LAB_CHANGES_URL, doneRecord, emitHubRecord, hubStats, progressRecord } from '../game/hubRecord';
import { type Patch, Persistence, type Settings } from '../game/persistence';
import { fishDue, fishHintsAllowed, pickFishTarget } from '../game/fishHint';
import { randomSeed } from '../game/rng';
import { type ActiveGate, GameSession, type Mode, type RunSummary } from '../game/session';
import { InputHub, type MidiStatus } from '../input/InputHub';
import { keycapLabels } from '../input/keymap';
import {
  type ChordTarget, STRATA, STRATUM_FLOOR, type Stratum, VOICING_BADGE, chordHtml, chordToneText, voiceInRange,
} from '../theory/chords';
import { detectChord, type Strictness, notesText } from '../theory/matcher';
import { foldIntoRange, isBlackKey, midiName } from '../theory/notes';
import { type BeamColor, TrenchVFXEngine } from '../vfx/TrenchVFXEngine';
import { STRATUM_LABEL, STRATUM_SHORT, altimeterTicks, depthPadded, scorePadded, thousands } from './format';

type Screen = 'title' | 'gameplay' | 'summary';
type Overlay = 'pause' | 'settings' | 'howto';
type KeyState = 'idle' | 'active' | 'hint' | 'correct' | 'wrong';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const DESKTOP_RANGE = { lo: 48, hi: 71 };
const MOBILE_RANGE = { lo: 60, hi: 77 };

export class App {
  private readonly shell = $('ctShell');
  private readonly chasm = $('ctChasm');
  private readonly gateEl = $('activeGate');
  private readonly pianoBed = $('pianoBed');
  private readonly store = new Persistence();
  private settings: Settings = this.store.loadSettings();
  private readonly audio = new AudioEngine();
  private readonly input = new InputHub();
  private readonly vfx = new TrenchVFXEngine(this.shell, $<HTMLCanvasElement>('ctVfxCanvas'), $<HTMLCanvasElement>('ctOscCanvas'));
  private readonly systemReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  private screen: Screen = 'title';
  private overlays: Overlay[] = [];
  private session: GameSession | null = null;
  private mode: Mode = 'endless';
  private dateKey = localDateKey();
  private practiceHints = true;
  private range = DESKTOP_RANGE;
  private keyEls = new Map<number, HTMLElement>();
  private keyStates = new Map<number, KeyState>();
  private flashes = new Map<number, { state: 'correct' | 'wrong'; until: number }>();
  private heldDisplay = new Map<number, number>();
  private hintMidis: number[] = [];
  /** Keys a fish has pointed at for the current gate (lit as hints until it resolves). */
  private fishMidis: number[] = [];
  private fishLeaps = 0;
  private lastFrame = 0;
  private lastSummary: RunSummary | null = null;
  private lastShare = '';
  private text = new Map<HTMLElement, string>();
  private gateRaf = 0;

  start(): void {
    this.audio.patch = this.settings.patch;
    this.audio.setVolume(this.settings.volume);
    this.audio.setMuted(this.settings.muted);
    this.bindGlobalInput();
    this.bindControls();
    this.input.listen({
      noteOn: (m, v) => this.onNoteOn(m, v),
      noteOff: (m) => this.onNoteOff(m),
    });
    this.input.bindPointer(this.pianoBed);
    this.input.setQwertyBase(this.settings.keyboardBase);
    // Reharm Daily family links (ReharmLab-Dailys/design/bridge-spec.md §2)
    document.querySelectorAll<HTMLAnchorElement>('[data-hub-link]').forEach((a) => {
      a.href = a.dataset.hubLink === 'share' ? HUB_SHARE_URL : a.dataset.hubLink === 'lab' ? LAB_CHANGES_URL : HUB_URL;
    });
    this.input.onOctave = (b) => this.onOctave(b);
    this.input.onMidiStatus = (s) => this.renderMidiStatus(s);
    void this.input.initMidi();

    this.renderPiano();
    this.applySettings();
    this.renderTitle();
    this.showScreen('title');
    this.systemReducedMotion.addEventListener?.('change', () => this.applySettings());
    window.addEventListener('resize', () => this.onResize());
    requestAnimationFrame((t) => this.frame(t));
  }

  // ================================================================ settings

  private get reducedMotion(): boolean {
    return this.settings.reducedMotion || this.systemReducedMotion.matches;
  }

  private get hintsOn(): boolean {
    return this.mode === 'practice' && this.screen === 'gameplay' ? this.practiceHints : this.settings.hints;
  }

  private saveSettings(): void {
    this.store.saveSettings(this.settings);
    this.applySettings();
  }

  private applySettings(): void {
    const s = this.settings;
    this.shell.dataset.keycaps = s.keycaps ? 'on' : 'off';
    this.shell.dataset.assist = s.earOnly ? 'ear-only' : this.hintsOn ? 'hints' : 'none';
    this.audio.patch = s.patch;
    this.audio.setVolume(s.volume);
    this.audio.setMuted(s.muted);
    this.vfx.setReducedMotion(this.reducedMotion);
    if (this.session) this.session.strictness = s.strictness;

    document.querySelectorAll<HTMLElement>('[data-setting-toggle]').forEach((sw) => {
      const key = sw.dataset.settingToggle as 'keycaps' | 'hints' | 'earOnly' | 'reducedMotion';
      const on = key === 'hints' ? this.hintsOn : s[key];
      sw.classList.toggle('is-on', on);
      sw.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll<HTMLElement>('[data-setting-seg]').forEach((group) => {
      const value = s[group.dataset.settingSeg as 'strictness' | 'patch'];
      group.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('is-active', b.dataset.value === value));
    });
    $<HTMLInputElement>('volumeSlider').value = String(Math.round(s.volume * 100));

    const audioPill = $('audioPill');
    audioPill.classList.toggle('is-ready', !s.muted);
    this.setText($('audioPillText'), s.muted ? 'AUDIO: OFF' : 'AUDIO: ON');
    document.querySelectorAll<HTMLElement>('[data-action="toggle-mute"]').forEach((b) => b.setAttribute('aria-pressed', String(s.muted)));
    this.renderNextPill();
  }

  private renderMidiStatus(s: MidiStatus): void {
    const pill = $('midiPill');
    const label: Record<MidiStatus['state'], string> = {
      ready: 'MIDI: READY', none: 'NO MIDI', pending: 'MIDI: …', denied: 'MIDI: BLOCKED', unsupported: 'MIDI: N/A',
    };
    pill.classList.toggle('is-ready', s.state === 'ready');
    this.setText($('midiPillText'), label[s.state]);
    const detail: Record<MidiStatus['state'], string> = {
      ready: `${s.devices.join(', ')} · Ready (Ch. 1–16)`,
      none: 'No controller detected · plug one in and Rescan',
      pending: 'Checking…',
      denied: 'MIDI access was blocked by the browser',
      unsupported: 'Web MIDI is not supported in this browser',
    };
    this.setText($('midiDeviceText'), detail[s.state]);
  }

  // ================================================================ screens & overlays

  private showScreen(screen: Screen): void {
    this.screen = screen;
    this.shell.dataset.screen = screen;
    if (screen !== 'gameplay') {
      this.shell.dataset.vfx = 'idle';
      this.vfx.setFever(false);
    }
    this.applySettings();
    if (screen === 'gameplay') requestAnimationFrame(() => this.onResize());
  }

  private openOverlay(o: Overlay): void {
    if (o === 'pause' && this.screen !== 'gameplay') return;
    if (this.overlays[this.overlays.length - 1] === o) return;
    this.overlays.push(o);
    this.input.releaseAll();
    this.audio.allNotesOff();
    if (o === 'pause') this.renderPause();
    this.renderOverlays();
  }

  private closeOverlay(): void {
    this.overlays.pop();
    this.renderOverlays();
  }

  private closeAllOverlays(): void {
    this.overlays = [];
    this.renderOverlays();
  }

  private renderOverlays(): void {
    const top = this.overlays[this.overlays.length - 1];
    document.querySelectorAll<HTMLElement>('.ct-modal-backdrop').forEach((m) => {
      const open = m.dataset.modal === top;
      m.hidden = !open;
      m.classList.toggle('is-open', open);
    });
    if (top) this.shell.dataset.overlay = top;
    else delete this.shell.dataset.overlay;
    this.lastFrame = 0;
  }

  private get paused(): boolean {
    return this.overlays.length > 0;
  }

  // ================================================================ title

  private renderTitle(): void {
    this.dateKey = localDateKey();
    const best = this.store.endlessBest();
    this.setText($('endlessBestBadge'), best.depth > 0 ? `BEST ${thousands(best.depth)}M` : 'BEST —');
    this.setText($('dailyBadgeText'), dailyLabel(this.dateKey));
    const daily = this.store.daily(this.dateKey);
    this.setText(
      $('dailyDesc'),
      daily
        ? `Logged today: ${thousands(daily.depth)}m · Rank ${daily.rank}. Replays won't change your card.`
        : 'Identical seeded chord sequence worldwide. Compare depth & share your dive card.',
    );
    this.setText($('dailyCtaText'), daily ? 'REPLAY DAILY' : 'DAILY DIVE');
    this.setText($('dailyMiniCount'), daily ? 'CHORD TRENCH done' : 'Daily sheet');
  }

  // ================================================================ run lifecycle

  private startRun(mode: Mode): void {
    this.session?.abort();
    this.closeAllOverlays();
    this.mode = mode;
    this.dateKey = localDateKey();
    this.practiceHints = true;
    this.flashes.clear();
    this.hintMidis = [];
    const seed = mode === 'daily' ? dailySeed(this.dateKey) : randomSeed();
    if (mode === 'daily') {
      const stats = hubStats(this.store.allDaily(), this.dateKey);
      emitHubRecord(this.store.store, progressRecord(this.dateKey, dailyNumber(this.dateKey), stats));
    }
    this.session = new GameSession({
      mode,
      seed,
      strictness: this.settings.strictness,
      events: {
        gateSpawn: (g, next) => this.onGateSpawn(g, next),
        breach: (e) => this.onBreach(e.perfect, e.points, e.feverStarted, e.notes),
        miss: (e) => this.onMiss(e.damaged),
        stall: () => this.callout('BULKHEAD HELD', 'PLAY TO BREACH', 'hit'),
        noteJudged: (m, ok) => this.onNoteJudged(m, ok),
        stratumChange: (s) => this.onStratumChange(s),
        feverEnd: () => this.onFeverEnd(),
        end: (r) => this.onRunEnd(r),
      },
    });
    this.gateEl.hidden = true;
    // A finished callout would replay its animation when the gameplay screen is shown again.
    $('vfxCallout').className = 'ct-vfx-callout';
    this.setStratum('twilight');
    this.vfx.setFever(false);
    $('endRunBtn').hidden = mode !== 'practice';
    this.setText($('hudBestLabel'), mode === 'daily' ? 'TODAY' : mode === 'practice' ? 'MODE' : 'RUN BEST');
    const best = this.store.endlessBest().depth;
    const daily = this.store.daily(this.dateKey);
    this.setText(
      $('hudBestValue'),
      mode === 'practice' ? 'WARMUP' : mode === 'daily' ? (daily ? `${thousands(daily.depth)}M` : `#${dailyNumber(this.dateKey)}`) : best ? `${thousands(best)}M` : '—',
    );
    this.setText($('nextGateChord'), '—');
    this.showScreen('gameplay');
    this.renderHud();
  }

  private exitToTitle(): void {
    this.session?.abort();
    this.session = null;
    this.closeAllOverlays();
    this.input.releaseAll();
    this.audio.allNotesOff();
    this.renderTitle();
    this.showScreen('title');
  }

  // ================================================================ session events

  private onGateSpawn(g: ActiveGate, next: ChordTarget): void {
    const c = g.chord;
    this.gateEl.hidden = false;
    this.gateEl.dataset.gateState = 'normal';
    $('gateChordSymbol').innerHTML = chordHtml(c);
    this.setText($('gateVoicingBadge'), VOICING_BADGE[c.voicing]);
    this.setText($('gateNotesHint'), chordToneText(c));
    this.renderNextPill(next);
    this.hintMidis = voiceInRange(c, this.range.lo, this.range.hi);
    this.fishMidis = [];
    this.fishLeaps = 0;
    this.shell.style.setProperty('--gate-y', '0');
    if (this.settings.earOnly) setTimeout(() => this.replayTarget(), 160);
  }

  private nextChord: ChordTarget | null = null;

  private renderNextPill(next?: ChordTarget): void {
    if (next) this.nextChord = next;
    const el = $('nextGateChord');
    if (!this.nextChord || !this.session) return;
    if (this.settings.earOnly) this.setText(el, '· · ·');
    else {
      el.innerHTML = chordHtml(this.nextChord);
      this.text.delete(el);
    }
  }

  private replayTarget(): void {
    const s = this.session;
    if (!s?.gate || (s.phase !== 'descending' && s.phase !== 'stalled')) return;
    this.audio.playChord(this.hintMidis, 1.6, 0.025, 0.65);
  }

  private onBreach(perfect: boolean, points: number, feverStarted: boolean, notes: number[]): void {
    const gy = this.gateScreenY();
    this.gateEl.dataset.gateState = perfect ? 'perfect' : 'hit';
    this.pulse($('emitterMount'), 'is-recoiling', 160);
    this.pulse(this.chasm, perfect ? 'vfx-perfect-punch' : 'vfx-hit-flash', perfect ? 480 : 440);
    this.vfx.triggerGateBreach(gy, perfect);
    this.audio.breach(notes);
    if (perfect) this.audio.perfect();
    const now = performance.now();
    for (const m of notes) this.flashes.set(this.display(m), { state: 'correct', until: now + 320 });
    this.callout(perfect ? 'PERFECT' : 'BREACHED', `+${thousands(points)}`, perfect ? 'perfect' : 'hit');
    const run = this.session!.run;
    if (run.streak > 1 && run.multiplier > (this.prevMultiplier ?? 1)) this.pulse($('comboDial'), 'is-pulsing', 600);
    this.prevMultiplier = run.multiplier;
    if (feverStarted) {
      this.vfx.setFever(true);
      this.audio.bloom();
      setTimeout(() => this.callout('HARMONIC BLOOM', 'OVERDRIVE ×2', 'perfect'), 520);
    }
  }

  private prevMultiplier = 1;

  private onMiss(damaged: boolean): void {
    const gy = this.gateScreenY();
    this.gateEl.dataset.gateState = 'miss';
    if (!this.reducedMotion) this.pulse(this.shell, 'vfx-miss-shake', 320);
    this.vfx.triggerMissImpact(gy);
    this.audio.miss();
    this.callout('DISSONANCE', damaged ? 'HULL FRACTURE' : 'SHIELDED', 'miss');
    this.prevMultiplier = 1;
    clearTimeout(this.gateRaf);
    this.gateRaf = window.setTimeout(() => {
      if (this.gateEl.dataset.gateState === 'miss') this.gateEl.dataset.gateState = 'hit';
    }, 380);
  }

  private onNoteJudged(midi: number, correct: boolean): void {
    if (correct) return;
    this.flashes.set(this.display(midi), { state: 'wrong', until: performance.now() + 260 });
    this.audio.wrong();
  }

  private onStratumChange(s: Stratum): void {
    this.setStratum(s);
    this.audio.sonarPing();
    this.vfx.triggerDescentSurge();
    this.pulse(this.chasm, 'vfx-descent-surge', 650);
    setTimeout(() => this.callout('DIVING DEEPER', STRATUM_LABEL[s], 'hit'), 700);
  }

  private onFeverEnd(): void {
    this.vfx.setFever(false);
  }

  private onRunEnd(r: RunSummary): void {
    this.lastSummary = r;
    let record = false;
    if (r.mode === 'endless') record = this.store.recordEndless(r.maxDepth, r.run.score);
    if (r.mode === 'daily') {
      const result = {
        depth: r.maxDepth, score: r.run.score, rank: r.rank, accuracy: r.accuracy, breached: r.run.breached, completed: r.completed,
      };
      if (this.store.recordDaily(this.dateKey, result)) {
        const stats = hubStats(this.store.allDaily(), this.dateKey);
        emitHubRecord(this.store.store, doneRecord(this.dateKey, dailyNumber(this.dateKey), result, stats));
      }
    }
    const triumphant = r.completed || record || r.maxDepth >= 7000;
    if (r.mode !== 'practice' && !triumphant) this.audio.collapse();
    setTimeout(() => {
      this.input.releaseAll();
      this.audio.allNotesOff();
      this.renderSummary(r, record);
      this.showScreen('summary');
      if (triumphant) {
        this.vfx.triggerVictoryBurst();
        this.audio.victory();
      }
    }, r.mode === 'practice' ? 0 : 900);
  }

  // ================================================================ input

  private display(midi: number): number {
    return foldIntoRange(midi, this.range.lo, this.range.hi);
  }

  private get acceptingNotes(): boolean {
    return this.screen === 'gameplay' && !this.paused;
  }

  private onNoteOn(midi: number, velocity: number): void {
    if (!this.acceptingNotes) return;
    this.audio.unlock();
    this.audio.noteOn(midi, 0.45 + velocity * 0.5);
    const d = this.display(midi);
    this.heldDisplay.set(d, (this.heldDisplay.get(d) ?? 0) + 1);
    const s = this.session;
    let color: BeamColor = 'accent';
    if (s?.gate && (s.phase === 'descending' || s.phase === 'stalled')) {
      const pc = ((midi % 12) + 12) % 12;
      color = s.gate.chord.required.includes(pc) || s.gate.chord.optional.includes(pc) ? 'correct' : 'wrong';
    }
    const el = this.keyEls.get(d);
    if (el) this.vfx.triggerKeyBeam(this.normX(el), color);
    s?.noteOn(midi, performance.now());
  }

  private onNoteOff(midi: number): void {
    this.audio.noteOff(midi);
    const d = this.display(midi);
    const n = (this.heldDisplay.get(d) ?? 1) - 1;
    if (n <= 0) this.heldDisplay.delete(d);
    else this.heldDisplay.set(d, n);
    this.session?.noteOff(midi, performance.now());
  }

  private bindGlobalInput(): void {
    const unlock = () => {
      this.audio.unlock();
      this.vfx.setAnalyser(this.audio.analyser, () => this.audio.audible);
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.overlays.length) this.closeOverlay();
        else if (this.screen === 'gameplay') this.openOverlay('pause');
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT') return;
      if (e.code === 'Space' && this.acceptingNotes) {
        e.preventDefault();
        this.replayTarget();
        return;
      }
      if (this.acceptingNotes) this.input.handleKey(e, true);
    });
    window.addEventListener('keyup', (e) => this.input.handleKey(e, false));
    // Blur only releases held keys (keyup would be lost); pausing happens when the tab is hidden.
    window.addEventListener('blur', () => {
      this.input.releaseAll();
      this.audio.allNotesOff();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.autoPause();
    });
  }

  private autoPause(): void {
    this.input.releaseAll();
    this.audio.allNotesOff();
    if (this.screen === 'gameplay' && !this.paused && this.session && this.session.phase !== 'ended') this.openOverlay('pause');
  }

  private bindControls(): void {
    this.shell.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>(
        '[data-launch-gameplay],[data-open-overlay],[data-close-overlay],[data-go-screen],[data-action],[data-setting-toggle],[data-setting-seg] button',
      );
      if (!t) return;
      this.audio.unlock();
      if (t.dataset.launchGameplay) {
        const v = t.dataset.launchGameplay;
        const mode: Mode = v === 'restart' || v === 'again' ? (this.lastSummary && v === 'again' ? this.lastSummary.mode : this.mode) : (v as Mode);
        this.startRun(mode);
      } else if (t.dataset.openOverlay) this.openOverlay(t.dataset.openOverlay as Overlay);
      else if (t.hasAttribute('data-close-overlay')) this.closeOverlay();
      else if (t.dataset.goScreen) this.exitToTitle();
      else if (t.dataset.settingToggle) {
        const key = t.dataset.settingToggle as 'keycaps' | 'hints' | 'earOnly' | 'reducedMotion';
        if (key === 'hints') this.toggleHints();
        else {
          this.settings[key] = !this.settings[key];
          this.saveSettings();
        }
      } else if (t.closest('[data-setting-seg]')) {
        const group = t.closest<HTMLElement>('[data-setting-seg]')!.dataset.settingSeg;
        if (group === 'strictness') this.settings.strictness = t.dataset.value as Strictness;
        if (group === 'patch') {
          this.settings.patch = t.dataset.value as Patch;
          this.audio.playChord([60, 64, 67, 71], 1.1, 0.04, 0.6);
        }
        this.saveSettings();
      } else if (t.dataset.action) this.onAction(t.dataset.action);
    });

    $<HTMLInputElement>('volumeSlider').addEventListener('input', (e) => {
      this.settings.volume = Number((e.target as HTMLInputElement).value) / 100;
      this.audio.setVolume(this.settings.volume);
    });
    $<HTMLInputElement>('volumeSlider').addEventListener('change', () => this.saveSettings());
    $('gateEarPrompt').addEventListener('click', () => this.replayTarget());
    $('copyShareBtn').addEventListener('click', () => void this.copyShare());
    // Clicking a modal's dimmed backdrop closes it.
    document.querySelectorAll<HTMLElement>('.ct-modal-backdrop').forEach((m) =>
      m.addEventListener('click', (e) => {
        if (e.target === m) this.closeOverlay();
      }),
    );
  }

  private toggleHints(): void {
    if (this.mode === 'practice' && this.screen === 'gameplay') this.practiceHints = !this.practiceHints;
    else {
      this.settings.hints = !this.settings.hints;
      this.store.saveSettings(this.settings);
    }
    this.applySettings();
  }

  private homeArmedUntil = 0;

  /** Home in one tap from Warmup or a finished run; a live Endless/Daily dive needs a second tap. */
  private onHome(): void {
    const s = this.session;
    const live = s && s.mode !== 'practice' && s.phase !== 'ended';
    const now = performance.now();
    const buttons = document.querySelectorAll<HTMLElement>('[data-action="home"]');
    if (live && now > this.homeArmedUntil) {
      this.homeArmedUntil = now + 2500;
      buttons.forEach((b) => b.classList.add('is-armed'));
      this.toast('Tap SURFACE again to end this dive');
      window.setTimeout(() => buttons.forEach((b) => b.classList.remove('is-armed')), 2500);
      return;
    }
    this.homeArmedUntil = 0;
    buttons.forEach((b) => b.classList.remove('is-armed'));
    this.exitToTitle();
  }

  private onAction(action: string): void {
    switch (action) {
      case 'toggle-mute':
        this.settings.muted = !this.settings.muted;
        this.saveSettings();
        break;
      case 'toggle-hints':
        this.toggleHints();
        break;
      case 'home':
        this.onHome();
        break;
      case 'midi-rescan':
        this.renderMidiStatus({ state: 'pending', devices: [] });
        void this.input.rescanMidi();
        break;
      case 'end-run':
        this.closeAllOverlays();
        this.session?.finish();
        break;
    }
  }

  // ================================================================ piano

  private renderPiano(): void {
    const { lo, hi } = this.range;
    this.pianoBed.innerHTML = '';
    this.keyEls.clear();
    this.keyStates.clear();
    const midis = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    const whites = midis.filter((m) => !isBlackKey(m));
    const whiteIndex = new Map(whites.map((m, i) => [m, i]));
    const make = (m: number, black: boolean) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ct-key ${black ? 'ct-key-black' : 'ct-key-white'}`;
      btn.dataset.midi = String(m);
      btn.dataset.note = midiName(m);
      btn.dataset.keyState = 'idle';
      btn.tabIndex = -1;
      btn.setAttribute('aria-label', midiName(m));
      btn.innerHTML = `<span class="ct-key-led-dot"></span><span class="ct-key-note">${midiName(m)}</span><span class="ct-key-cap"></span>`;
      this.keyEls.set(m, btn);
      this.keyStates.set(m, 'idle');
      return btn;
    };
    for (const m of whites) this.pianoBed.appendChild(make(m, false));
    for (const m of midis) {
      if (!isBlackKey(m)) continue;
      const left = whiteIndex.get(m - 1);
      if (left === undefined) continue;
      const btn = make(m, true);
      btn.style.left = `${((left + 1) / whites.length) * 100}%`;
      btn.style.width = `${(0.64 / whites.length) * 100}%`;
      this.pianoBed.appendChild(btn);
    }
    this.renderKeycaps();
  }

  /** Keycap letters follow the computer-keyboard octave (A = base C). */
  private renderKeycaps(): void {
    const labels = keycapLabels(this.input.qwertyBase, this.range.lo, this.range.hi);
    for (const [m, el] of this.keyEls) {
      const cap = el.querySelector<HTMLElement>('.ct-key-cap');
      if (!cap) continue;
      const label = labels.get(m) ?? '';
      cap.textContent = label;
      cap.hidden = !label;
    }
  }

  private onOctave(base: number): void {
    this.settings.keyboardBase = base;
    this.store.saveSettings(this.settings);
    this.renderKeycaps();
    this.toast(`Keyboard octave: A = ${midiName(base)} · Z / X to shift`);
  }

  private onResize(): void {
    const mobile = this.shell.getBoundingClientRect().width <= 767;
    const next = mobile ? MOBILE_RANGE : DESKTOP_RANGE;
    if (next !== this.range) {
      this.range = next;
      this.heldDisplay.clear();
      this.renderPiano();
      if (this.session?.gate) {
        this.hintMidis = voiceInRange(this.session.gate.chord, next.lo, next.hi);
        this.fishMidis = this.fishMidis.map((m) => foldIntoRange(m, next.lo, next.hi));
      }
    }
    this.vfx.resize();
    const shell = this.shell.getBoundingClientRect();
    const chasm = this.chasm.getBoundingClientRect();
    const emitter = $('emitterMount').getBoundingClientRect();
    if (shell.height > 0 && chasm.height > 0) {
      this.vfx.setLayout({
        emitterY: (emitter.top + emitter.height * 0.4 - shell.top) / shell.height,
        chasmTopY: (chasm.top + 30 - shell.top) / shell.height,
        centerX: (chasm.left + chasm.width / 2 - shell.left) / shell.width,
      });
    }
  }

  private normX(el: HTMLElement): number {
    const s = this.shell.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return (r.left + r.width / 2 - s.left) / s.width;
  }

  private gateScreenY(): number {
    const s = this.shell.getBoundingClientRect();
    const r = this.gateEl.getBoundingClientRect();
    return (r.top + r.height / 2 - s.top) / s.height;
  }

  // ================================================================ frame loop / HUD

  private frame(t: number): void {
    const dt = this.lastFrame ? Math.min(0.05, (t - this.lastFrame) / 1000) : 0;
    this.lastFrame = t;
    const s = this.session;
    if (s && this.screen === 'gameplay' && !this.paused) s.update(dt);
    if (this.screen === 'gameplay') this.renderHud();
    requestAnimationFrame((n) => this.frame(n));
  }

  /** Dev/test: advance the run by `seconds` in fixed steps regardless of rAF throttling. */
  debugStep(seconds: number): void {
    for (let t = 0; t < seconds && this.session; t += 1 / 60) this.session.update(1 / 60);
    this.renderHud();
  }

  private renderHud(): void {
    const s = this.session;
    if (!s) return;
    const run = s.run;
    const st = this.shell.style;
    const g = s.gate;
    const live = !!g && (s.phase === 'descending' || s.phase === 'stalled');

    if (g && live) {
      st.setProperty('--gate-y', g.y.toFixed(4));
      st.setProperty('--gate-urgency', g.y.toFixed(3));
      $('gateProgressFill').style.width = `${Math.round((1 - g.y) * 100)}%`;
      const state = g.y > 0.65 ? 'tension' : 'normal';
      if (this.gateEl.dataset.gateState !== state) this.gateEl.dataset.gateState = state;
    }
    st.setProperty('--combo-charge', run.charge.toFixed(3));
    const speed = s.descentSpeed;
    st.setProperty('--descent-speed', speed.toFixed(2));
    this.vfx.setDescentSpeed(speed);
    st.setProperty('--osc-energy', this.vfx.oscEnergy.toFixed(3));

    const vfxState = run.fever ? 'fever' : run.hull <= 1 && s.mode !== 'practice' ? 'danger' : 'idle';
    if (this.shell.dataset.vfx !== vfxState) this.shell.dataset.vfx = vfxState;

    const depth = s.depth;
    this.setText($('hudDepthValue'), depthPadded(depth));
    this.setText($('mobileDepthValue'), `${thousands(depth)}m`);
    altimeterTicks(depth).forEach((v, i) => {
      const span = document.querySelectorAll<HTMLElement>('#altimeterLadder .ct-tick span')[i];
      if (span) this.setText(span, `${thousands(v)}m`);
    });

    this.setText($('hudScoreValue'), scorePadded(run.score));
    this.setText($('hudComboMult'), `×${run.multiplier}`);
    this.setText($('mobileComboValue'), `×${run.multiplier}`);
    this.setText($('hudStreakValue'), `${run.streak} GATES`);
    this.setText($('bloomPercentValue'), `${Math.round(run.charge * 100)}%`);
    this.setText($('bloomStatusLabel'), run.fever ? 'FEVER ACTIVE' : 'CHARGING');

    for (const id of ['desktopHullTubes', 'mobileHullTubes']) {
      $(id).querySelectorAll<HTMLElement>('.ct-hull-tube').forEach((tube, i) => {
        const v = i < run.hull ? 'intact' : 'cracked';
        if (tube.dataset.state !== v) tube.dataset.state = v;
      });
    }
    this.setText($('hudHullCount'), `${run.hull}/4`);
    this.setText(
      $('hudHullStatus'),
      s.mode === 'practice' ? 'WARMUP · NO DAMAGE' : run.hull <= 1 ? 'CRITICAL HULL BREACH' : run.hull < 4 ? 'MINOR FRACTURE' : 'PRESSURE NOMINAL',
    );

    // Detected input pill
    const now = performance.now();
    const attempt = s.attempt(now);
    const notes = attempt.length ? attempt : this.input.held().sort((a, b) => a - b);
    const name = detectChord(notes);
    this.setText($('detectedNotesText'), notes.length === 0 ? '—' : name ?? notesText(notes.map((m) => this.display(m))));

    // Piano key states
    const showHints = live && this.shell.dataset.assist === 'hints';
    if (g && live && !showHints) this.updateFish(g.y);
    for (const [m, el] of this.keyEls) {
      let state: KeyState = 'idle';
      const flash = this.flashes.get(m);
      if (this.heldDisplay.has(m)) state = 'active';
      else if (flash && flash.until > now) state = flash.state;
      else if (live && (showHints ? this.hintMidis : this.fishMidis).includes(m)) state = 'hint';
      if (flash && flash.until <= now) this.flashes.delete(m);
      if (this.keyStates.get(m) !== state) {
        this.keyStates.set(m, state);
        el.dataset.keyState = state;
      }
    }
  }

  /** Close to the threshold, a fish leaps from the chord to one key still missing (never on hard settings). */
  private updateFish(y: number): void {
    if (!fishHintsAllowed(this.settings) || this.fishLeaps >= fishDue(y)) return;
    this.fishLeaps = fishDue(y);
    const target = pickFishTarget(this.hintMidis, this.heldDisplay.keys(), this.fishMidis);
    if (target === null) return;
    const gateIndex = this.session?.gate?.index;
    const land = () => {
      if (this.session?.gate?.index === gateIndex && !this.fishMidis.includes(target)) this.fishMidis.push(target);
    };
    const key = this.keyEls.get(target);
    if (!key || this.reducedMotion) return land();
    this.launchFish($('gateChordSymbol'), key, land);
  }

  private launchFish(from: HTMLElement, to: HTMLElement, onLand: () => void): void {
    const s = this.shell.getBoundingClientRect();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - s.left;
    const y0 = a.top + a.height / 2 - s.top;
    const x1 = b.left + b.width / 2 - s.left;
    const y1 = b.top + Math.min(b.height * 0.3, 40) - s.top;
    const arc = Math.max(50, Math.abs(y1 - y0) * 0.35);
    const fish = document.createElement('div');
    fish.className = 'ct-hint-fish';
    fish.setAttribute('aria-hidden', 'true');
    fish.innerHTML =
      '<svg viewBox="0 0 32 16"><path d="M30 8 Q22 0 10 3 L2 0 L5 8 L2 16 L10 13 Q22 16 30 8Z"/><circle cx="24" cy="7" r="1.4"/></svg>';
    this.shell.appendChild(fish);
    // Parabolic leap: up out of the gate, then down onto the key; the fish faces its velocity.
    const point = (t: number) => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - arc * 4 * t * (1 - t) });
    const frames: Keyframe[] = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = point(t);
      const q = point(Math.min(1, t + 0.02));
      const r = point(Math.max(0, t - 0.02));
      const angle = (Math.atan2(q.y - r.y, q.x - r.x) * 180) / Math.PI;
      const scale = t < 0.15 ? 0.4 + t * 4 : t > 0.9 ? 1 - (t - 0.9) * 5 : 1;
      frames.push({ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${angle}deg) scale(${scale})`, offset: t });
    }
    const anim = fish.animate(frames, { duration: 620, easing: 'linear', fill: 'forwards' });
    anim.onfinish = () => {
      fish.remove();
      onLand();
    };
    anim.oncancel = () => fish.remove();
  }

  private setStratum(s: Stratum): void {
    this.shell.dataset.stratum = s;
    this.vfx.setStratum(s);
    this.setText($('hudStratumLabel'), STRATUM_LABEL[s]);
    this.setText($('mobileStratumBadge'), STRATUM_SHORT[s]);
  }

  private renderPause(): void {
    const s = this.session;
    if (!s) return;
    this.setText($('pauseDepthStat'), `${thousands(s.depth)}M`);
    this.setText($('pauseScoreStat'), scorePadded(s.run.score));
    this.setText($('pauseStratumStat'), STRATUM_SHORT[s.stratum]);
  }

  // ================================================================ summary & share

  private renderSummary(r: RunSummary, record: boolean): void {
    const num = dailyNumber(this.dateKey);
    const kicker =
      r.mode === 'daily'
        ? `DAILY TRENCH #${num} · ${r.completed ? 'RUN COMPLETE' : 'HULL COLLAPSE'}`
        : r.mode === 'endless'
          ? 'ENDLESS DESCENT · HULL COLLAPSE'
          : 'WARMUP LAB · SESSION LOG';
    const heading = r.maxDepth >= 7000 ? 'HADAL FLOOR REACHED' : record ? 'TRENCH RECORD!' : r.mode === 'practice' ? 'WARMUP COMPLETE' : 'SURFACE RESCUE';
    this.setText($('summaryKicker'), kicker);
    this.setText($('summaryHeading'), heading);
    this.setText($('summarySub'), `Acoustic hull surfaced after breaching ${r.run.breached} harmonic bulkhead${r.run.breached === 1 ? '' : 's'}.`);

    const emblem = r.rank === 'HD' ? 'rank-hadal' : `rank-${r.rank.toLowerCase()}`;
    $('rankUse').setAttribute('href', `${import.meta.env.BASE_URL}assets/svg/rank-emblems.svg#${emblem}`);
    this.setText($('rankCaption'), `${r.rank === 'HD' ? 'HADAL' : r.rank} RANK`);
    $('rankBadge').setAttribute('aria-label', `Rank ${r.rank === 'HD' ? 'Hadal' : r.rank}`);

    $('statDepth').innerHTML = `${thousands(r.maxDepth)}<small>M</small>`;
    this.setText($('statScore'), thousands(r.run.score));
    this.setText($('statAccuracy'), `${(r.accuracy * 100).toFixed(1)}%`);
    this.setText($('statCombo'), `×${r.run.peakMultiplier}`);
    this.setText($('statGates'), `${r.run.breached}/${r.faced}`);
    this.setText($('statHardest'), r.run.hardest?.text ?? '—');

    const share = $('sharePreview');
    share.hidden = r.mode === 'practice';
    $('dailyNextCard').hidden = r.mode !== 'daily';
    if (r.mode === 'practice') return;
    this.setText($('shareTag'), r.mode === 'daily' ? `CHORD TRENCH · DAILY #${num}` : 'CHORD TRENCH · ENDLESS');
    this.setText($('shareDepth'), `${thousands(r.maxDepth)}M · RANK ${r.rank}`);
    $('shareStrataBar').innerHTML = STRATA.filter((s) => STRATUM_FLOOR[s] <= r.maxDepth)
      .map((s) => `<span class="s-${s}" title="${STRATUM_SHORT[s]}"></span>`)
      .join('');
    this.setText(
      $('shareSnippet'),
      `${r.run.breached} gates breached · ${(r.accuracy * 100).toFixed(1)}% accuracy · Peak ×${r.run.peakMultiplier}`,
    );
    this.lastShare = shareCardText({
      mode: r.mode === 'daily' ? 'daily' : 'endless',
      dateKey: this.dateKey,
      maxDepth: r.maxDepth,
      rank: r.rank,
      breached: r.run.breached,
      faced: r.faced,
      accuracy: r.accuracy,
      peakMultiplier: r.run.peakMultiplier,
      outcomes: r.run.outcomes,
      url: location.origin + location.pathname,
    });
  }

  private async copyShare(): Promise<void> {
    if (!this.lastShare) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(this.lastShare);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = this.lastShare;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
    }
    const tag = this.lastSummary?.mode === 'daily' ? `Daily Trench #${dailyNumber(this.dateKey)} share card` : 'Dive card';
    this.toast(ok ? `${tag} copied to clipboard!` : 'Copy failed — select and copy manually');
  }

  // ================================================================ helpers

  private callout(tag: string, points: string, kind: 'hit' | 'perfect' | 'miss'): void {
    const el = $('vfxCallout');
    this.setText($('vfxCalloutTag'), tag);
    this.setText($('vfxCalloutPoints'), points);
    el.className = 'ct-vfx-callout';
    void el.offsetWidth;
    if (kind === 'perfect') el.classList.add('is-perfect');
    if (kind === 'miss') el.classList.add('is-miss');
    el.classList.add('is-visible');
  }

  private toast(msg: string): void {
    const el = $('ctToast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(Number(el.dataset.timer));
    el.dataset.timer = String(window.setTimeout(() => (el.hidden = true), 2200));
  }

  /** Restartable one-shot class. */
  private pulse(el: HTMLElement, cls: string, ms: number): void {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    window.setTimeout(() => el.classList.remove(cls), ms);
  }

  /** textContent write that skips unchanged values (HUD updates run every frame). */
  private setText(el: HTMLElement, value: string): void {
    if (this.text.get(el) === value) return;
    this.text.set(el, value);
    el.textContent = value;
  }
}
