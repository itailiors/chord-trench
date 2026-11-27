/* ============================================================================
   CHORD TRENCH — VISUAL PROTOTYPE & MOTION LAB CONTROLLER (PREVIEW ONLY)
   Strictly zero real game logic, chord theory validation, or Web Audio synthesis.
   ============================================================================ */

(() => {
  'use strict';

  const shell = document.getElementById('ctShell');
  const stageWrapper = document.getElementById('stageWrapper');
  const toolbar = document.getElementById('labToolbar');
  const labCollapseBtn = document.getElementById('labCollapseBtn');
  const labRestoreBtn = document.getElementById('labRestoreBtn');

  const pianoBed = document.getElementById('pianoBed');
  const detectedNotesText = document.getElementById('detectedNotesText');
  const activeGate = document.getElementById('activeGate');
  const gateChordSymbol = document.getElementById('gateChordSymbol');
  const gateVoicingBadge = document.getElementById('gateVoicingBadge');
  const gateNotesHint = document.getElementById('gateNotesHint');
  const gateProgressFill = document.getElementById('gateProgressFill');
  const nextGateChord = document.getElementById('nextGateChord');
  const vfxCallout = document.getElementById('vfxCallout');
  const vfxCalloutTag = document.getElementById('vfxCalloutTag');
  const vfxCalloutPoints = document.getElementById('vfxCalloutPoints');
  const emitterMount = document.getElementById('emitterMount');
  const comboDial = document.getElementById('comboDial');
  const toastEl = document.getElementById('ctToast');

  // --------------------------------------------------------------------------
  // 1. Mock Visual Presets (Data-only — No game rules)
  // --------------------------------------------------------------------------
  const STRATA = {
    twilight: { label: 'TWILIGHT ZONE', short: 'TWILIGHT', depth: '0,640', mobileDepth: '640m', numDepth: 640, accent: '#2cf2d5', particle: '#7efce8' },
    midnight: { label: 'MIDNIGHT ZONE', short: 'MIDNIGHT', depth: '2,180', mobileDepth: '2,180m', numDepth: 2180, accent: '#1ed6c8', particle: '#58d7ff' },
    abyssal:  { label: 'ABYSSAL ZONE',  short: 'ABYSSAL',  depth: '4,890', mobileDepth: '4,890m', numDepth: 4890, accent: '#3cf2ff', particle: '#b685ff' },
    hadal:    { label: 'HADAL FLOOR',   short: 'HADAL',    depth: '8,740', mobileDepth: '8,740m', numDepth: 8740, accent: '#ffb830', particle: '#ffb830' }
  };

  const MOCK_GATES = [
    {
      html: 'C<span class="ct-ext">maj7</span>',
      nextHtml: 'F<span class="ct-acc">♯</span><span class="ct-ext">m7♭5</span>',
      voicing: 'ROOT POSITION',
      notesText: 'C · E · G · B',
      hintMidis: [60, 64, 67, 71],
      y: 0.36
    },
    {
      html: 'F<span class="ct-acc">♯</span><span class="ct-ext">m7♭5</span>',
      nextHtml: 'G<span class="ct-ext">7♯9</span>',
      voicing: '1ST INVERSION',
      notesText: 'F♯ · A · C · E',
      hintMidis: [54, 57, 60, 64],
      y: 0.44
    },
    {
      html: 'G<span class="ct-ext">7♯9</span>',
      nextHtml: 'E<span class="ct-acc">♭</span><span class="ct-ext">maj9</span>',
      voicing: 'ROOTLESS VOICING',
      notesText: 'B · F · A♯',
      hintMidis: [59, 65, 70],
      y: 0.62
    },
    {
      html: 'E<span class="ct-acc">♭</span><span class="ct-ext">maj9</span>',
      nextHtml: 'C<span class="ct-ext">maj7</span>',
      voicing: 'SPREAD VOICING',
      notesText: 'E♭ · G · B♭ · D · F',
      hintMidis: [51, 55, 58, 62, 65],
      y: 0.32
    }
  ];

  // 2.5 Octaves C3 (48) -> F5 (77) for Adaptive Desktop (C3-B4) & Mobile (C4-F5)
  const ALL_KEYS = [
    { midi: 48, note: 'C3',  black: false, cap: 'Z' },
    { midi: 49, note: 'C♯3', black: true,  cap: 'S' },
    { midi: 50, note: 'D3',  black: false, cap: 'X' },
    { midi: 51, note: 'D♯3', black: true,  cap: 'D' },
    { midi: 52, note: 'E3',  black: false, cap: 'C' },
    { midi: 53, note: 'F3',  black: false, cap: 'V' },
    { midi: 54, note: 'F♯3', black: true,  cap: 'G' },
    { midi: 55, note: 'G3',  black: false, cap: 'B' },
    { midi: 56, note: 'G♯3', black: true,  cap: 'H' },
    { midi: 57, note: 'A3',  black: false, cap: 'N' },
    { midi: 58, note: 'A♯3', black: true,  cap: 'J' },
    { midi: 59, note: 'B3',  black: false, cap: 'M' },

    { midi: 60, note: 'C4',  black: false, cap: 'Q' },
    { midi: 61, note: 'C♯4', black: true,  cap: '2' },
    { midi: 62, note: 'D4',  black: false, cap: 'W' },
    { midi: 63, note: 'D♯4', black: true,  cap: '3' },
    { midi: 64, note: 'E4',  black: false, cap: 'E' },
    { midi: 65, note: 'F4',  black: false, cap: 'R' },
    { midi: 66, note: 'F♯4', black: true,  cap: '5' },
    { midi: 67, note: 'G4',  black: false, cap: 'T' },
    { midi: 68, note: 'G♯4', black: true,  cap: '6' },
    { midi: 69, note: 'A4',  black: false, cap: 'Y' },
    { midi: 70, note: 'A♯4', black: true,  cap: '7' },
    { midi: 71, note: 'B4',  black: false, cap: 'U' },

    { midi: 72, note: 'C5',  black: false, cap: 'I' },
    { midi: 73, note: 'C♯5', black: true,  cap: '9' },
    { midi: 74, note: 'D5',  black: false, cap: 'O' },
    { midi: 75, note: 'D♯5', black: true,  cap: '0' },
    { midi: 76, note: 'E5',  black: false, cap: 'P' },
    { midi: 77, note: 'F5',  black: false, cap: '[' }
  ];

  const uiState = {
    screen: 'title',
    viewport: 'desktop',
    stratum: 'twilight',
    gateIndex: 0,
    hints: true,
    earOnly: false,
    keycaps: true,
    fever: false,
    danger: false,
    score: 24850,
    combo: 4,
    streak: 14,
    bloomCharge: 0.68,
    hullIntact: 3,
    activePressedMidis: new Set()
  };

  // --------------------------------------------------------------------------
  // 2. Canvas Atmospheric & VFX Engine (Pure Visual Renderer)
  // --------------------------------------------------------------------------
  class TrenchVFXEngine {
    constructor(vfxCanvas, oscCanvas) {
      this.canvas = vfxCanvas;
      this.ctx = vfxCanvas.getContext('2d');
      this.oscCanvas = oscCanvas;
      this.oscCtx = oscCanvas.getContext('2d');

      this.particles = [];
      this.rings = [];
      this.beams = [];
      this.shards = [];
      this.speedMult = 1;
      this.oscEnergy = 0.28;
      this.phase = 0;

      for (let i = 0; i < 64; i++) {
        this.particles.push(this._makeParticle(true));
      }

      this.resize();
      window.addEventListener('resize', () => this.resize());
      requestAnimationFrame((t) => this._loop(t));
    }

    resize() {
      const rect = shell.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(1, rect.width);
      this.height = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _makeParticle(randomY = false) {
      return {
        x: Math.random() * (this.width || 1280),
        y: randomY ? Math.random() * (this.height || 720) : (this.height || 720) + 12,
        r: 0.8 + Math.random() * 2.1,
        vy: -(18 + Math.random() * 34),
        vx: (Math.random() - 0.5) * 10,
        alpha: 0.18 + Math.random() * 0.55
      };
    }

    triggerKeyBeam(normX, color = null) {
      const accent = color || STRATA[uiState.stratum].accent;
      this.beams.push({
        x: this.width * (0.28 + normX * 0.44),
        yStart: this.height * 0.72,
        yEnd: this.height * 0.16,
        life: 1,
        color: uiState.fever ? '#ffd166' : accent
      });
      this.oscEnergy = 0.92;
    }

    triggerGateBreach(isPerfect = false) {
      const cx = this.width * 0.5;
      const cy = this.height * (0.15 + MOCK_GATES[uiState.gateIndex].y * 0.48);
      const color = isPerfect ? '#ffd166' : '#5fffe0';

      this.rings.push({ x: cx, y: this.height * 0.64, r: 16, maxR: 280, life: 1, color });
      if (isPerfect) {
        this.rings.push({ x: cx, y: cy, r: 10, maxR: 220, life: 1, color: '#5fffe0' });
      }

      const count = isPerfect ? 34 : 22;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 240;
        this.shards.push({
          x: cx + (Math.random() - 0.5) * 200,
          y: cy + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 4 + Math.random() * 8,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 9,
          life: 1,
          color: i % 3 === 0 ? '#ffd166' : color
        });
      }
      this.oscEnergy = 1;
      this.speedMult = Math.max(this.speedMult, 2.2);
    }

    triggerMissImpact() {
      const cx = this.width * 0.5;
      const cy = this.height * 0.62;
      this.rings.push({ x: cx, y: cy, r: 18, maxR: 240, life: 1, color: '#ff3b5c' });
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 180;
        this.shards.push({
          x: cx + (Math.random() - 0.5) * 140,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 3 + Math.random() * 5,
          rot: 0,
          vrot: 6,
          life: 1,
          color: '#ff3b5c'
        });
      }
    }

    triggerVictoryBurst() {
      const cx = this.width * 0.5;
      const cy = this.height * 0.42;
      this.rings.push({ x: cx, y: cy, r: 20, maxR: 360, life: 1, color: '#ffd166' });
      this.rings.push({ x: cx, y: cy, r: 8, maxR: 270, life: 1, color: '#2cf2d5' });
      for (let i = 0; i < 40; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 260;
        this.shards.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 4 + Math.random() * 7,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 7,
          life: 1,
          color: i % 2 === 0 ? '#ffd166' : '#5fffe0'
        });
      }
    }

    _loop(now) {
      if (!this._last) this._last = now;
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      this.phase += dt * 4.5;

      this.speedMult += (1 - this.speedMult) * Math.min(1, dt * 2.4);
      this.oscEnergy += (0.24 - this.oscEnergy) * Math.min(1, dt * 3.5);

      this._drawMain(dt);
      this._drawOscilloscope();
      requestAnimationFrame((t) => this._loop(t));
    }

    _drawMain(dt) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);
      const stratumCfg = STRATA[uiState.stratum];
      const mult = this.speedMult * (uiState.fever ? 1.85 : 1);

      // Ambient marine snow / hydrothermal motes
      for (const p of this.particles) {
        p.y += p.vy * mult * dt;
        p.x += p.vx * dt;
        if (p.y < -12) {
          p.y = this.height + 12;
          p.x = Math.random() * this.width;
        }
        ctx.fillStyle = uiState.fever ? '#ffd166' : stratumCfg.particle;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fever speed streaks along chasm edges
      if (uiState.fever || this.speedMult > 1.35) {
        ctx.globalAlpha = uiState.fever ? 0.28 : 0.16;
        ctx.strokeStyle = uiState.fever ? '#ffd166' : stratumCfg.accent;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) {
          const sx = this.width * (i < 4 ? 0.21 + i * 0.03 : 0.68 + (i - 4) * 0.03);
          const sy = ((this.phase * 180 + i * 95) % (this.height + 120)) - 60;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 52);
          ctx.stroke();
        }
      }

      // Vertical Harmonic Key Beams
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        b.life -= dt * 2.2;
        if (b.life <= 0) { this.beams.splice(i, 1); continue; }
        const grad = ctx.createLinearGradient(0, b.yStart, 0, b.yEnd);
        grad.addColorStop(0, b.color);
        grad.addColorStop(1, 'transparent');
        ctx.globalAlpha = b.life * 0.55;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 6 * b.life;
        ctx.beginPath();
        ctx.moveTo(b.x, b.yStart);
        ctx.lineTo(b.x, b.yEnd);
        ctx.stroke();
      }

      // Expanding Sonar Rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt * 1.9;
        r.r += (r.maxR - r.r) * Math.min(1, dt * 6.5);
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        ctx.globalAlpha = r.life * 0.78;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crystalline Shatter Shards
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const s = this.shards[i];
        s.life -= dt * 1.45;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 220 * dt;
        s.rot += s.vrot * dt;
        if (s.life <= 0) { this.shards.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.7, 0);
        ctx.lineTo(0, s.size);
        ctx.lineTo(-s.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    _drawOscilloscope() {
      const ctx = this.oscCtx;
      const w = this.oscCanvas.width;
      const h = this.oscCanvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = uiState.fever ? '#ffd166' : STRATA[uiState.stratum].accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const mid = h / 2;
      const amp = (h * 0.36) * this.oscEnergy;
      for (let x = 0; x <= w; x += 4) {
        const nx = x / w;
        const env = Math.sin(nx * Math.PI);
        const y = mid + (Math.sin(nx * 24 + this.phase * 2.2) * 0.6 + Math.sin(nx * 46 - this.phase * 3.1) * 0.4) * amp * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const vfx = new TrenchVFXEngine(
    document.getElementById('ctVfxCanvas'),
    document.getElementById('ctOscCanvas')
  );

  // --------------------------------------------------------------------------
  // 3. Adaptive Tactile Piano Builder (24-Key Desktop C3–B4 / 18-Key Mobile C4–F5)
  // --------------------------------------------------------------------------
  function renderPianoKeys() {
    const isMobile = uiState.viewport === 'mobile' || window.innerWidth <= 767;
    const minMidi = isMobile ? 60 : 48;
    const maxMidi = isMobile ? 77 : 71;
    const visibleKeys = ALL_KEYS.filter(k => k.midi >= minMidi && k.midi <= maxMidi);
    const whiteKeys = visibleKeys.filter(k => !k.black);
    const whiteCount = whiteKeys.length;

    pianoBed.innerHTML = '';

    // Track white key index so black keys sit exactly on boundaries
    let whiteIdx = 0;
    const whiteIndexByMidi = new Map();
    for (const k of visibleKeys) {
      if (!k.black) {
        whiteIndexByMidi.set(k.midi, whiteIdx);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ct-key ct-key-white';
        btn.dataset.midi = String(k.midi);
        btn.dataset.note = k.note;
        btn.dataset.keyState = 'idle';
        btn.innerHTML = `
          <span class="ct-key-led-dot"></span>
          <span class="ct-key-note">${k.note}</span>
          <span class="ct-key-cap">${k.cap}</span>
        `;
        bindPianoEvents(btn, k, (whiteIdx + 0.5) / whiteCount);
        pianoBed.appendChild(btn);
        whiteIdx++;
      }
    }

    for (const k of visibleKeys) {
      if (k.black) {
        const leftWhiteIdx = whiteIndexByMidi.get(k.midi - 1);
        if (leftWhiteIdx === undefined) continue;
        const pct = ((leftWhiteIdx + 1) / whiteCount) * 100;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ct-key ct-key-black';
        btn.style.left = `${pct}%`;
        btn.style.width = `${(0.64 / whiteCount) * 100}%`;
        btn.dataset.midi = String(k.midi);
        btn.dataset.note = k.note;
        btn.dataset.keyState = 'idle';
        btn.innerHTML = `
          <span class="ct-key-led-dot"></span>
          <span class="ct-key-note">${k.note}</span>
          <span class="ct-key-cap">${k.cap}</span>
        `;
        bindPianoEvents(btn, k, pct / 100);
        pianoBed.appendChild(btn);
      }
    }

    applyKeyHints();
  }

  function bindPianoEvents(btn, keyObj, normX) {
    const press = (e) => {
      e.preventDefault();
      btn.dataset.keyState = 'active';
      uiState.activePressedMidis.add(keyObj.note);
      updateDetectedPill();
      vfx.triggerKeyBeam(normX);
    };
    const release = () => {
      uiState.activePressedMidis.delete(keyObj.note);
      applyKeyHints();
      updateDetectedPill();
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  }

  function applyKeyHints() {
    const gate = MOCK_GATES[uiState.gateIndex];
    const hintSet = new Set(uiState.hints ? gate.hintMidis : []);
    pianoBed.querySelectorAll('.ct-key').forEach((el) => {
      const midi = Number(el.dataset.midi);
      const note = el.dataset.note;
      if (uiState.activePressedMidis.has(note)) {
        el.dataset.keyState = 'active';
      } else if (hintSet.has(midi)) {
        el.dataset.keyState = 'hint';
      } else {
        el.dataset.keyState = 'idle';
      }
    });
  }

  function updateDetectedPill() {
    if (uiState.activePressedMidis.size === 0) {
      detectedNotesText.textContent = MOCK_GATES[uiState.gateIndex].notesText;
      return;
    }
    detectedNotesText.textContent = Array.from(uiState.activePressedMidis).join(' · ');
  }

  // --------------------------------------------------------------------------
  // 4. Visual State Synchronization
  // --------------------------------------------------------------------------
  function syncVisualState() {
    shell.dataset.stratum = uiState.stratum;
    shell.dataset.assist = uiState.earOnly ? 'ear-only' : (uiState.hints ? 'hints' : 'none');
    shell.dataset.keycaps = uiState.keycaps ? 'on' : 'off';

    if (uiState.fever) shell.dataset.vfx = 'fever';
    else if (uiState.danger) shell.dataset.vfx = 'danger';
    else shell.dataset.vfx = 'idle';

    // Screen & Overlays
    const isOverlay = ['pause', 'settings', 'howto'].includes(uiState.screen);
    if (!isOverlay) {
      shell.dataset.screen = uiState.screen;
    } else if (!['title', 'gameplay', 'summary'].includes(shell.dataset.screen)) {
      shell.dataset.screen = 'gameplay';
    }

    document.querySelectorAll('.ct-modal-backdrop').forEach((m) => {
      m.hidden = m.dataset.modal !== uiState.screen;
    });

    // Stratum telemetry readouts
    const s = STRATA[uiState.stratum];
    document.getElementById('hudDepthValue').textContent = s.depth;
    document.getElementById('mobileDepthValue').textContent = s.mobileDepth;
    document.getElementById('hudStratumLabel').textContent = s.label;
    document.getElementById('mobileStratumBadge').textContent = s.short;

    // Update altimeter ladder ticks around current stratum depth
    const offsets = [-240, -140, 0, 160, 360];
    document.querySelectorAll('#altimeterLadder .ct-tick span').forEach((el, idx) => {
      const val = Math.max(0, s.numDepth + offsets[idx]);
      el.textContent = `${val.toLocaleString('en-US')}m`;
    });

    // Gate Display
    const gate = MOCK_GATES[uiState.gateIndex];
    gateChordSymbol.innerHTML = gate.html;
    nextGateChord.innerHTML = gate.nextHtml;
    gateVoicingBadge.textContent = gate.voicing;
    gateNotesHint.textContent = gate.notesText;
    shell.style.setProperty('--gate-y', String(gate.y));
    shell.style.setProperty('--combo-charge', String(uiState.bloomCharge));
    gateProgressFill.style.width = `${Math.round((1 - gate.y) * 100)}%`;

    // Score, Combo & Reactor
    document.getElementById('hudScoreValue').textContent = String(uiState.score).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1,$2');
    document.getElementById('hudComboMult').textContent = `×${uiState.combo}`;
    document.getElementById('mobileComboValue').textContent = `×${uiState.combo}`;
    document.getElementById('hudStreakValue').textContent = `${uiState.streak} GATES`;
    document.getElementById('bloomPercentValue').textContent = `${Math.round(uiState.bloomCharge * 100)}%`;
    document.getElementById('bloomStatusLabel').textContent = uiState.fever ? 'FEVER ACTIVE' : 'CHARGING';

    // Hull tubes
    const updateTubes = (container) => {
      const tubes = container.querySelectorAll('.ct-hull-tube');
      tubes.forEach((t, idx) => {
        t.dataset.state = idx < uiState.hullIntact ? 'intact' : 'cracked';
      });
    };
    updateTubes(document.getElementById('desktopHullTubes'));
    updateTubes(document.getElementById('mobileHullTubes'));
    document.getElementById('hudHullCount').textContent = `${uiState.hullIntact}/4`;
    document.getElementById('hudHullStatus').textContent =
      uiState.hullIntact <= 1 ? 'CRITICAL HULL BREACH' : (uiState.hullIntact < 4 ? 'MINOR FRACTURE' : 'PRESSURE NOMINAL');

    applyKeyHints();
    updateDetectedPill();
    vfx.resize();
  }

  function showCallout(tag, points, kind = 'hit') {
    vfxCalloutTag.textContent = tag;
    vfxCalloutPoints.textContent = points;
    vfxCallout.className = 'ct-vfx-callout';
    void vfxCallout.offsetWidth;
    if (kind === 'perfect') vfxCallout.classList.add('is-perfect');
    if (kind === 'miss') vfxCallout.classList.add('is-miss');
    vfxCallout.classList.add('is-visible');
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(() => { toastEl.hidden = true; }, 2200);
  }

  // --------------------------------------------------------------------------
  // 5. Toolbar & Interactive Mock Event Bindings
  // --------------------------------------------------------------------------
  function setActiveButton(selector, predicate) {
    document.querySelectorAll(selector).forEach((b) => {
      b.classList.toggle('is-active', predicate(b));
    });
  }

  document.querySelectorAll('[data-set-screen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.screen = btn.dataset.setScreen;
      if (['pause', 'settings', 'howto'].includes(uiState.screen) && shell.dataset.screen === 'title' && uiState.screen === 'pause') {
        shell.dataset.screen = 'gameplay';
      }
      setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === uiState.screen);
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-set-viewport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.viewport = btn.dataset.setViewport;
      stageWrapper.dataset.viewport = uiState.viewport;
      setActiveButton('[data-set-viewport]', (b) => b.dataset.setViewport === uiState.viewport);
      renderPianoKeys();
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-set-stratum]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.stratum = btn.dataset.setStratum;
      setActiveButton('[data-set-stratum]', (b) => b.dataset.setStratum === uiState.stratum);
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-set-gate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.gateIndex = Number(btn.dataset.setGate);
      setActiveButton('[data-set-gate]', (b) => Number(b.dataset.setGate) === uiState.gateIndex);
      activeGate.dataset.gateState = uiState.gateIndex === 2 ? 'tension' : 'normal';
      syncVisualState();
    });
  });

  document.querySelector('[data-toggle-ear]').addEventListener('click', (e) => {
    uiState.earOnly = !uiState.earOnly;
    e.currentTarget.classList.toggle('is-active', uiState.earOnly);
    syncVisualState();
  });

  document.querySelector('[data-toggle-hints]').addEventListener('click', (e) => {
    uiState.hints = !uiState.hints;
    e.currentTarget.classList.toggle('is-active', uiState.hints);
    syncVisualState();
  });

  document.querySelector('[data-toggle-keycaps]').addEventListener('click', (e) => {
    uiState.keycaps = !uiState.keycaps;
    e.currentTarget.classList.toggle('is-active', uiState.keycaps);
    syncVisualState();
  });

  // Juice & VFX Triggers
  document.querySelectorAll('[data-vfx-trigger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.vfxTrigger;
      if (['hit', 'perfect', 'combo', 'miss', 'descent'].includes(action) && uiState.screen !== 'gameplay') {
        uiState.screen = 'gameplay';
        setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === 'gameplay');
      }

      if (action === 'hit') {
        activeGate.dataset.gateState = 'hit';
        uiState.score += 250;
        emitterMount.classList.add('is-recoiling');
        vfx.triggerGateBreach(false);
        showCallout('BREACHED', '+250', 'hit');
        setTimeout(() => {
          activeGate.dataset.gateState = 'normal';
          emitterMount.classList.remove('is-recoiling');
          uiState.gateIndex = (uiState.gateIndex + 1) % MOCK_GATES.length;
          syncVisualState();
        }, 440);
      } else if (action === 'perfect') {
        activeGate.dataset.gateState = 'perfect';
        uiState.score += 450;
        uiState.bloomCharge = Math.min(1, uiState.bloomCharge + 0.14);
        emitterMount.classList.add('is-recoiling');
        vfx.triggerGateBreach(true);
        showCallout('PERFECT', '+450', 'perfect');
        setTimeout(() => {
          activeGate.dataset.gateState = 'normal';
          emitterMount.classList.remove('is-recoiling');
          uiState.gateIndex = (uiState.gateIndex + 1) % MOCK_GATES.length;
          syncVisualState();
        }, 480);
      } else if (action === 'combo') {
        uiState.combo = uiState.combo >= 8 ? 4 : 8;
        uiState.streak += 4;
        uiState.bloomCharge = Math.min(1, uiState.bloomCharge + 0.18);
        comboDial.classList.remove('is-pulsing');
        void comboDial.offsetWidth;
        comboDial.classList.add('is-pulsing');
        vfx.speedMult = 2.6;
        showCallout(`COMBO ×${uiState.combo}`, 'RESONANCE SURGE', 'hit');
      } else if (action === 'fever') {
        uiState.fever = !uiState.fever;
        if (uiState.fever) uiState.bloomCharge = 1;
        btn.classList.toggle('is-active', uiState.fever);
        if (uiState.fever) showCallout('HARMONIC BLOOM', 'OVERDRIVE ×2', 'perfect');
      } else if (action === 'miss') {
        uiState.hullIntact = Math.max(1, uiState.hullIntact - 1);
        uiState.danger = uiState.hullIntact <= 1;
        activeGate.dataset.gateState = 'miss';
        shell.classList.remove('vfx-miss-shake');
        void shell.offsetWidth;
        shell.classList.add('vfx-miss-shake');
        vfx.triggerMissImpact();
        showCallout('DISSONANCE', 'HULL FRACTURE', 'miss');
        setTimeout(() => {
          activeGate.dataset.gateState = 'normal';
          shell.classList.remove('vfx-miss-shake');
        }, 360);
      } else if (action === 'danger') {
        uiState.danger = !uiState.danger;
        uiState.hullIntact = uiState.danger ? 1 : 3;
        btn.classList.toggle('is-active', uiState.danger);
      } else if (action === 'descent') {
        vfx.speedMult = 3.4;
        showCallout('DIVING DEEPER', '+200M STRATA', 'hit');
      } else if (action === 'victory') {
        uiState.screen = 'summary';
        setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === 'summary');
        vfx.triggerVictoryBurst();
      }
      syncVisualState();
    });
  });

  // In-game interactive navigation & mock toggles
  document.querySelectorAll('[data-launch-gameplay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.screen = 'gameplay';
      if (btn.dataset.launchGameplay === 'restart') {
        uiState.hullIntact = 4;
        uiState.danger = false;
      }
      setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === 'gameplay');
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-open-overlay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.screen = btn.dataset.openOverlay;
      setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === uiState.screen);
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-close-overlay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.screen = shell.dataset.screen === 'title' ? 'title' : 'gameplay';
      setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === uiState.screen);
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-go-screen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiState.screen = btn.dataset.goScreen;
      setActiveButton('[data-set-screen]', (b) => b.dataset.setScreen === uiState.screen);
      syncVisualState();
    });
  });

  document.querySelector('[data-toggle-hints-hud]').addEventListener('click', () => {
    uiState.hints = !uiState.hints;
    syncVisualState();
  });

  document.querySelectorAll('[data-setting-toggle]').forEach((sw) => {
    sw.addEventListener('click', () => {
      const next = !sw.classList.contains('is-on');
      sw.classList.toggle('is-on', next);
      sw.setAttribute('aria-pressed', String(next));
      const key = sw.dataset.settingToggle;
      if (key === 'keycaps') uiState.keycaps = next;
      if (key === 'hints') uiState.hints = next;
      if (key === 'ear') uiState.earOnly = next;
      syncVisualState();
    });
  });

  document.querySelectorAll('[data-seg]').forEach((seg) => {
    seg.addEventListener('click', () => {
      seg.parentElement.querySelectorAll('[data-seg]').forEach(s => s.classList.remove('is-active'));
      seg.classList.add('is-active');
    });
  });

  document.getElementById('copyShareBtn').addEventListener('click', () => {
    showToast('Daily Trench #482 share card copied to clipboard!');
  });

  labCollapseBtn.addEventListener('click', () => {
    toolbar.classList.add('is-collapsed');
    stageWrapper.classList.add('is-lab-hidden');
    labRestoreBtn.hidden = false;
    vfx.resize();
  });

  labRestoreBtn.addEventListener('click', () => {
    toolbar.classList.remove('is-collapsed');
    stageWrapper.classList.remove('is-lab-hidden');
    labRestoreBtn.hidden = true;
    vfx.resize();
  });

  window.addEventListener('resize', renderPianoKeys);

  // Initial Mount
  renderPianoKeys();
  syncVisualState();
})();
