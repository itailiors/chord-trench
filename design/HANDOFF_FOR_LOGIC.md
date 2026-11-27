# Chord Trench — Handoff Contract for Logic Engine (Claude Code)

This document defines the exact boundary between the **visual/UI layer** (`design/` + `public/assets/`) and the **game/audio/theory engine** that Claude Code will implement.

---

## 1. Strict Separation Architecture

- **Canvas Layer (`#ct-vfx-canvas`, `z-index: 10`)**: Renders 60fps ambient marine snow / hydrothermal embers, parallax basalt trench ridges, expanding sonar shockwave rings, vertical key-to-gate resonance beams, crystalline gate shatter shards, and the live oscilloscope waveform.
- **HTML / SVG HUD Layer (`z-index: 20–80`)**: Handles crisp chord typography, bulkhead cards, depth altimeter, hull tubes, piano key hit-targets (`pointerdown` / `pointerup` / `pointerleave`), and all modals.
- **Pointer-Events Rule**: The VFX overlay (`z-index: 60`) and ambient canvas (`z-index: 10`) MUST keep `pointer-events: none` so piano keys and HUD controls never lose click/touch responsiveness.

---

## 2. Asset Manifest (`/public/assets/`)

| Asset Path | Format | Role & Placement |
| :--- | :--- | :--- |
| `/assets/art/title-hero-bg.png` | PNG (16:9) | Full-bleed background for Title / Landing screen |
| `/assets/art/trench-bg-twilight.png` | PNG (16:9) | Playfield backdrop for `twilight` (`0–1,000m`) and `midnight` (`1,000–3,500m`) strata |
| `/assets/art/trench-bg-hadal.png` | PNG (16:9) | Playfield backdrop for `abyssal` (`3,500–7,000m`) and `hadal` (`7,000m+`) strata |
| `/assets/art/og-share-card.png` | PNG (16:9) | Social OpenGraph preview & Daily Trench Share Card background plate |
| `/assets/svg/logo-wordmark.svg` | SVG | Title screen & Summary header wordmark |
| `/assets/svg/favicon.svg` | SVG | Browser tab favicon (`<link rel="icon" type="image/svg+xml">`) |
| `/assets/svg/bathysphere-emitter.svg` | SVG | Central acoustic emitter mounted directly above the oscilloscope & piano deck |
| `/assets/svg/gate-bulkhead.svg` | SVG | Optional decorative bulkhead frame plate behind chord symbol containers |
| `/assets/svg/rank-emblems.svg` | SVG Sprite | `<use href="...#rank-hadal | #rank-s | #rank-a | #rank-b | #rank-c">` |
| `/assets/svg/icons.svg` | SVG Sprite | `<use href="...#icon-midi | #icon-sound | #icon-ear | ...">` (17 icons) |

---

## 3. Root & Screen `data-*` State Hooks

Toggle these attributes on the top-level `.ct-shell` root container:

| Attribute | Allowed Values | Visual Effect |
| :--- | :--- | :--- |
| `data-screen` | `"title"` \| `"gameplay"` \| `"pause"` \| `"settings"` \| `"howto"` \| `"summary"` | Controls active screen/overlay visibility. Note: `"pause"`, `"settings"`, and `"howto"` stack cleanly over `"gameplay"` or `"title"` via `.is-open` on the respective modal backdrop. |
| `data-stratum` | `"twilight"` \| `"midnight"` \| `"abyssal"` \| `"hadal"` | Crossfades trench backdrop art, updates `--ct-stratum-accent` / `--ct-stratum-fog`, and shifts Canvas particle palette. |
| `data-vfx` | `"idle"` \| `"fever"` \| `"danger"` | `"fever"` activates Harmonic Bloom iridescent prism rails & overdrive speedlines. `"danger"` triggers rhythmic low-hull crimson edge pulse. |
| `data-assist` | `"none"` \| `"hints"` \| `"ear-only"` | `"hints"` reveals target note dots on piano keys. `"ear-only"` hides the chord symbol text on the bulkhead and displays an acoustic pulse icon instead. |
| `data-keycaps` | `"on"` \| `"off"` | Shows/hides QWERTY & MIDI keycap badges on the piano keys. |

---

## 4. Dynamic CSS Custom Properties (Updated per Frame or Event)

Write these directly to `.ct-shell.style.setProperty(...)`:

| Property | Range / Unit | Consumer |
| :--- | :--- | :--- |
| `--gate-y` | `0` to `1` (unitless) | Normalized vertical position of active bulkhead between chasm top (`0`) and threshold line (`1`). |
| `--gate-urgency` | `0` to `1` (unitless) | Drives warning-amber glow ramp as bulkhead nears threshold (`> 0.65` enters tension). |
| `--combo-charge` | `0` to `1` (unitless) | Fills the Harmonic Bloom reactor gauge on the right rail. |
| `--descent-speed` | `1` to `3.5` (unitless) | Multiplier for Canvas marine-snow & rock-ridge scroll velocity. |
| `--osc-energy` | `0` to `1` (unitless) | Amplitude scalar for the live oscilloscope strip above the piano. |

---

## 5. Component-Level State Hooks & VFX Event Classes

### A. Active Gate Bulkhead (`.ct-gate`)
- Set `data-gate-state` to:
  - `"normal"` — default sonar-cyan / brass framing
  - `"tension"` — amber pulse (`--ct-tension`) when approaching threshold
  - `"hit"` — triggers shatter-out CSS transition + hides text cleanly
  - `"perfect"` — triggers gold-aqua flash & scale pulse before shatter
  - `"miss"` — crimson shake recoil on bulkhead impact

### B. Piano Keys (`.ct-key[data-midi="60"]`, etc.)
Each key carries `data-note="C4"` and `data-midi="48..77"`:
- Toggle `data-key-state`:
  - `"idle"` (default)
  - `"active"` (currently held via pointer, QWERTY, or Web MIDI)
  - `"hint"` (target chord note indicator dot when hints enabled)
  - `"correct"` (brief aqua-gold confirmation pulse on chord match)
  - `"wrong"` (brief crimson flash on dissonant input)
- **Adaptive Span**: Desktop renders 24 keys (`C3` MIDI `48` → `B4` MIDI `71`). Mobile (`≤ 767px`) hides keys outside `C4–F5` (`60–77`) via CSS responsive rules so all 18 mobile keys fit comfortably with generous touch targets.

### C. Hull Integrity Tubes (`.ct-hull-tube`, 4 elements)
- Toggle `data-state="intact"` vs `data-state="cracked"` as hull HP changes (`4` down to `0`).
- When `1` tube remains intact, set `data-vfx="danger"` on `.ct-shell`.

### D. One-Shot Animation Trigger Classes (Remove on `animationend` or timeout)
Add to `.ct-chasm` or `.ct-shell`:
- `.vfx-hit-flash` — `440ms` aqua-cyan chasm resonance burst
- `.vfx-perfect-punch` — `480ms` gold-aqua double-ring flare + stamp
- `.vfx-miss-shake` — `300ms` dampened horizontal/vertical camera shake + crimson vignette
- `.vfx-descent-surge` — `650ms` vertical speed-line burst when transitioning depth strata

---

## 6. Recommended Canvas VFX Hook API (For TypeScript Migration)

In `design/preview.js`, all visual effects are isolated inside a clean `TrenchVFXEngine` class with zero game logic. Claude Code can lift this class directly into `src/vfx/TrenchVFXEngine.ts` and call:
- `vfx.setStratum('twilight' | 'midnight' | 'abyssal' | 'hadal')`
- `vfx.setFever(boolean)`
- `vfx.setDescentSpeed(multiplier)`
- `vfx.triggerKeyBeam(normalizedX, colorType)`
- `vfx.triggerGateBreach(gateYNorm, isPerfect)`
- `vfx.triggerMissImpact(gateYNorm)`
- `vfx.triggerVictoryBurst()`
