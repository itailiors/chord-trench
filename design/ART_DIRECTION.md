# Chord Trench — Art Direction & Style Bible

**Visual Theme:** *Hadal Resonance*  
**Genre:** Real-time Harmonic Arcade Descent  
**Target Stack:** Framework-agnostic HTML5 / TypeScript + Vite (HTML/SVG HUD over HTML5 Canvas)

---

## 1. Visual Metaphor & World Concept

You pilot an oxidized-brass and titanium **acoustic bathysphere** diving vertically into the Mariana-like **Chord Trench** (`0m → 11,000m+`). Incoming obstacles are pressurized **crystalline harmonic bulkheads** spanning the chasm corridor. Striking the matching chord on the tactile synth-piano console fires a focused bioluminescent sonar pulse straight up from the bathysphere emitter, shattering the bulkhead into glowing prismatic shards and propelling the vessel into deeper ocean strata.

This grounding gives every UI component a tactile, physical reason to exist:
- **Telemetry rails** behave like riveted submarine pressure gauges and depth altimeters.
- **Hull integrity** is represented by **4 pressurized glass pressure tubes** filled with glowing sonar plasma that visibly crack and vent red warning light when damaged.
- **The piano console** is styled like a ruggedized brass-trimmed analog synthesizer deck bolted beneath the emitter viewport.

---

## 2. Ocean Depth Strata Progression

As depth increases, the chasm lighting, fog density, background plate, and particle palette shift seamlessly via `[data-stratum]` on the root game shell:

| Stratum | Depth Band | Primary Accent | Secondary Accent | Fog & Atmosphere | Background Plate |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`twilight`** | `0m – 1,000m` | `#2CF2D5` Sonar Seafoam | `#5CC8FF` Pelagic Blue | Diagonal twilight light shafts, bright drifting marine snow (`rgba(11, 48, 68, 0.56)`) | `/assets/art/trench-bg-twilight.png` |
| **`midnight`** | `1,000m – 3,500m` | `#1ED6C8` Abyssal Cyan | `#3B82F6` Deep Cobalt | Denser midnight vignette, slower bioluminescent specks (`rgba(5, 16, 30, 0.72)`) | `/assets/art/trench-bg-twilight.png` |
| **`abyssal`** | `3,500m – 7,000m` | `#3CF2FF` Electric Aqua | `#A87BFF` Bioluminescent Violet | Pitch basalt walls, faint ultraviolet-cyan spore drift (`rgba(10, 8, 28, 0.78)`) | `/assets/art/trench-bg-hadal.png` |
| **`hadal`** | `7,000m – 11,000m+` | `#FFB830` Hydrothermal Gold | `#FF6B35` Vent Amber | Molten fissure glow rising from bottom basalt ridges, rising ember motes (`rgba(18, 8, 6, 0.76)`) | `/assets/art/trench-bg-hadal.png` |

---

## 3. Color Psychology & Gameplay State Language

Readability under speed is paramount. The central 56% chasm channel stays dark (`#03070C`–`#0B1A28`) so incoming chord symbols and sonar beams pop immediately.

| Gameplay State | Token(s) | Visual Behavior |
| :--- | :--- | :--- |
| **Idle / Cruising** | `--ct-sonar` (`#2CF2D5`), `--ct-brass-bright` (`#D8A353`) | Calm concentric sonar pulses from the emitter lens; steady abyssal particle drift. |
| **Active Note Input** | `--ct-sonar` (`#2CF2D5`) | Pressed keys depress physically (`translateY(3px)`), ignite a glowing cyan LED bar, and fire a translucent vertical sonar beam straight up the chasm. |
| **Gate Tension (Approaching)** | `--ct-tension` (`#FF8C32`) | When `--gate-urgency > 0.65`, the bulkhead border shifts from cyan/brass to warning amber, its progress strip pulses, and the threshold line flickers. |
| **Harmonic Hit (Breach)** | `--ct-hit` (`#5FFFE0`) | Expanding shockwave ring from emitter → bulkhead; crystalline shard burst; bulkhead scales/fades in `--ct-dur-hit` (`440ms`); floating `+SCORE` & depth surge. |
| **Perfect Timing** | `--ct-perfect` (`#FFD166`) + `--ct-perfect-core` (`#FFF4CC`) | Double-ring gold/aqua shockwave, crisp `PERFECT` telemetry stamp, and brief 45ms visual micro-punch on the emitter. |
| **Dissonant Miss / Impact** | `--ct-miss` (`#FF3B5C`) | Edge crimson flash vignette, 220ms dampened chasm camera shake, bulkhead spark recoil, and one hull pressure tube shifts to `[data-state="cracked"]`. |
| **Combo Escalation** | `--ct-sonar` → `--ct-perfect` | Right-rail combo multiplier badge pulses with `--ct-ease-snap`; vertical chasm speed lines subtly intensify via `--descent-speed`. |
| **Harmonic Bloom (Fever)** | `--ct-grad-fever` (`#2CF2D5` → `#FFD166` → `#B685FF`) | Root `[data-vfx="fever"]` ignites iridescent prism borders on cockpit rails, golden-cyan speed streaks, and prismatic key beams. |
| **Low-Hull Danger (1 Tube Left)** | `--ct-miss` (`#FF3B5C`) | Root `[data-vfx="danger"]` triggers a slow, rhythmic crimson pressure alarm vignette around the chasm viewport without obscuring chord text. |

---

## 4. Typography Hierarchy & Musical Notation Rules

All fonts are imported in `design/tokens.css`:

1. **Display & Rank Crests — `Chakra Petch` (600, 700)**  
   Chamfered industrial geometry echoing submarine hull plates. Used for screen headings, mode titles, combo/rank emblems, and callout stamps (`PERFECT`, `HARMONIC BLOOM`).
2. **Chord Symbols — `Space Grotesk` (700)**  
   Ultra-clean aperture contrast at high speed. Never wrap or shrink individual chords unpredictably.
   - **Chord Anatomy Markup**: Render chord symbols in structured spans so root, accidental, and quality/extensions have unmistakable hierarchy:
     - Root letter (`C`, `F`, `E`): `1em`, `--ct-ink-primary` (`#EEF8FC`), `font-weight: 700`.
     - Musical accidental (`♯`, `♭` — always true Unicode sharps/flats, never `#` or `b` in display): `0.78em`, `vertical-align: 0.22em`, slightly tighter left margin (`-0.02em`), `--ct-sonar` or `--ct-ink-primary`.
     - Quality & extensions (`maj7`, `m7♭5`, `7♯9`, `sus4`): `0.62em`, `font-weight: 600`, `--ct-ink-secondary` or subtle accent tint so `Cmaj7` and `Cm7` are instantly distinguishable in peripheral vision.
3. **HUD Telemetry & Numerals — `JetBrains Mono` (500, 600, 700)**  
   Always set `font-variant-numeric: tabular-nums;` on depth (`4,280m`), score (`024,850`), BPM/Hz, combo (`×8`), and keyboard shortcut keycaps so numbers never jitter when ticking.
4. **Body & Settings Copy — `Plus Jakarta Sans` (400, 500, 600)**  
   Clean, legible UI descriptions, assist toggles, and how-to-play instructions.

---

## 5. Spacing Grid, Elevation & Depth Layers

- **Base Grid**: `4px` micro-unit (`--ct-sp-1`) and `8px` layout rhythm (`--ct-sp-2` through `--ct-sp-10`).
- **Chamfered Instrument Framing**: Panels and buttons favor subtle `8px–12px` radii or chamfered brass corner accents (`1px solid var(--ct-brass-border)` with `inset 0 1px 0 rgba(255,255,255,0.08)` top rim highlights).
- **Z-Index Stack** (strictly enforced between Canvas and HUD):
  - `0` (`--ct-z-bg-art`): Static/crossfading stratum backdrop (`<img>` / CSS layer).
  - `10` (`--ct-z-bg-canvas`): HTML5 Canvas (parallax rock silhouettes, marine snow, sonar rings, vertical note beams, shard bursts, oscilloscope).
  - `20` (`--ct-z-chasm-gates`): Descending harmonic bulkhead cards & threshold laser.
  - `30` (`--ct-z-emitter`): Bathysphere acoustic emitter SVG (`bathysphere-emitter.svg`).
  - `40` (`--ct-z-hud`): Flanking telemetry rails, altimeter, hull pressure tubes, floating VFX stamps.
  - `50` (`--ct-z-console`): Tactile piano console & detected-chord pill.
  - `60` (`--ct-z-vfx-overlay`): Screen-edge vignette flashes (damage crimson, fever prism).
  - `80` (`--ct-z-modal`): Pause, Settings, How-to-Play, and Summary overlays.
  - `100` (`--ct-z-toast`): Share confirmation toasts.

---

## 6. Iconography Rules

- All HUD icons live in `/assets/svg/icons.svg` as clean `24×24` vector symbols (`stroke-width: 1.8`, `stroke-linecap: round`, `stroke-linejoin: round`) using `currentColor`.
- Rank crests live in `/assets/svg/rank-emblems.svg` (`HADAL`, `S`, `A`, `B`, `C`) and inherit brass/bioluminescent metallic gradients.
- Never mix rounded emoji icons with technical submarine instrumentation.
