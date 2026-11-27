# Chord Trench — UI/UX Architecture & Screen Specification

## 1. Responsive Breakpoints & Platform Targets

- **Desktop Widescreen (`≥ 1024px`, primary target `1280×720` / `1920×1080`)**
  - Three-column gameplay cockpit: **Left Telemetry Rail (`220px`)** | **Center 2.5D Vertical Chasm (`minmax(480px, 720px)`)** | **Right Score & Reactor Rail (`220px`)**.
  - **24-Key Tactile Piano Console (`C3–B4`, 2 full octaves: 14 white keys, 10 black keys)** anchored cleanly across the bottom center below the bathysphere emitter.
- **Tablet / Compact Laptop (`768px – 1023px`)**
  - Narrower side rails (`168px`) or compact top HUD strip if viewport height `< 640px`, retaining the full 24-key piano deck.
- **Mobile Portrait (`≤ 767px`, primary target `390×844`)**
  - Left & right telemetry rails collapse into a crisp **Top Submarine Instrument Bar** (Depth + Stratum pill | 4 compact Hull tubes | Score/Combo + Pause button).
  - Full-width vertical chasm corridor above a **18-Key Tactile Piano Console (`C4–F5`, 1.5 octaves: 11 white keys, 7 black keys)** sized for comfortable `≥ 34px` white-key thumb targets and `≥ 44px` effective tap height.

---

## 2. Screen Wireframes & Layout Hierarchy

### Screen A — Title / Landing Screen (`data-screen="title"`)
```
+-------------------------------------------------------------------------+
| [MIDI: READY / NO MIDI] [AUDIO: ON]              [?] HOW TO PLAY  [⚙]   |
|                                                                         |
|                     [ LOGO WORDMARK: CHORD TRENCH ]                     |
|                "DIVE THE ABYSS. PLAY THE HARMONIC KEY."                 |
|                                                                         |
|   +-------------------+  +-------------------+  +-------------------+   |
|   |  ENDLESS DESCENT  |  |   DAILY TRENCH    |  | PRACTICE / WARMUP |   |
|   |  Best: 6,420m     |  |   NOV 27 · #482   |  | No Hull Damage    |   |
|   |  Escalating Chords|  |   Seeded Run      |  | Note Hints Active |   |
|   |  [  DIVE NOW  ]   |  |   [ DAILY DIVE ]  |  | [   WARM UP   ]   |   |
|   +-------------------+  +-------------------+  +-------------------+   |
|                                                                         |
|                (Bathysphere sonar animation in hero art)                |
+-------------------------------------------------------------------------+
```
- **Visual Priority**: Logo wordmark and the 3 mode launch cards sit in the dark upper/mid safe zone of `title-hero-bg.png`, keeping the glowing bathysphere visible below.
- **Daily Trench Card** displays today's run tag/seed badge (`DAILY #482`), completion status dot, and high-contrast brass border treatment.

---

### Screen B — Core Gameplay HUD & Playfield (`data-screen="gameplay"`)

#### Desktop Layout (`≥ 1024px`)
```
+------------------+-----------------------------------+------------------+
| LEFT RAIL (220px)|     CENTER CHASM PLAYFIELD        | RIGHT RAIL(220px)|
|                  |  [ NEXT: F♯m7♭5 ] (Top Peek)      |                  |
| DEPTH ALTIMETER  |                                   | SCORE            |
|  4,280m          |  +-----------------------------+  |  024,850         |
|  | 4,500m        |  |   C m a j 7    [1ST INV]    |  |                  |
| >| 4,280m [TICK] |  |   =========== 68% ========  |  | COMBO DIAL       |
|  | 4,000m        |  +-----------------------------+  |   x8  STREAK 19  |
|                  |               | (sonar travel)    |                  |
| STRATUM          |               v                   | HARMONIC BLOOM   |
| [ABYSSAL ZONE]   |  - - - - THRESHOLD LINE - - - -   |  [████████░░]82% |
|                  |        (Bathysphere Emitter)      |                  |
| HULL INTEGRITY   |   ~~~~ Live Oscilloscope ~~~~     | BEST DEPTH       |
| [█] [█] [█] [░]  |      Playing: C · E · G · B       |  6,420m          |
|  3 / 4 INTACT    |  +-----------------------------+  |                  |
|                  |  | C3 ... 24-KEY PIANO ... B4  |  | [HINTS] [❚❚] [⚙] |
+------------------+-----------------------------------+------------------+
```

#### Mobile Portrait Layout (`≤ 767px`)
```
+---------------------------------------+
| 4,280m [ABYSSAL] | [█][█][█][░] | x8  |
| 024,850 pts      | [HINTS] [❚❚]       |
+---------------------------------------+
|          [ NEXT: F♯m7♭5 ]             |
|                                       |
|    +-----------------------------+    |
|    |    C m a j 7   [1ST INV]    |    |
|    |    ======== 68% ========    |    |
|    +-----------------------------+    |
|                                       |
|   - - - - THRESHOLD LINE - - - -      |
|         (Bathysphere Emitter)         |
|      ~~~~ Oscilloscope Strip ~~~~     |
|         Playing: C · E · G · B        |
+---------------------------------------+
|   18-KEY PIANO CONSOLE (C4 – F5)      |
|   W/ QWERTY or Clean Touch Targets    |
+---------------------------------------+
```

#### Safe Zones & Glanceability Rules
1. **Chasm Corridor Safe Zone**: Descending bulkheads travel from `y = 8%` to the **Threshold Danger Line** at `y = 86%` of the chasm area. Nothing in the HUD overlaps `12%–84%` vertically inside the chasm column.
2. **Next-Gate Peek**: Top-center compact pill (`NEXT: F♯m7♭5`) lets advanced players pre-read the next harmonic transition without stealing focus from the active bulkhead.
3. **Detected Notes & Oscilloscope Bridge**: Sits directly between the bathysphere emitter and the piano keys so peripheral vision confirms every pressed note instantly.

---

### Screen C — Overlays: Pause, Settings & How-to-Play
All overlays share a unified frosted dark-bathysphere modal frame (`max-width: 520px`, `backdrop-filter: blur(16px)`, chamfered brass header rule, `ESC` / `×` close button):
- **Pause Overlay (`data-screen="pause"`)**: Current Depth & Score summary pill, `Resume Dive` (primary cyan CTA), `Restart Run`, `Settings`, `Exit to Surface`.
- **Settings Modal (`data-screen="settings"`)**:
  - **Input & Assists**: Show QWERTY Keycaps (`On/Off`), Show Target Note Dots (`Off / Practice / Always`), Ear-Only Blind Mode (`On/Off`), Voicing Strictness (`Any Inversion / Exact`).
  - **Audio & MIDI**: Master Volume slider, Synth Tone (`Warm Rhodes / Sonar Bell / Sub Pad`), MIDI Device Status pill + `Rescan`.
  - **Visuals**: Reduced Motion (`System / Force On`), Screen Shake Intensity (`Full / Subtle / Off`).
- **How-to-Play Overlay (`data-screen="howto"`)**: Visual 3-card sequence:
  1. **Read the Bulkhead** — Spot the chord symbol descending down the chasm.
  2. **Play the Chord** — Strike the notes on your QWERTY keyboard, touch piano, or MIDI controller.
  3. **Build Harmonic Bloom** — Chain clean breaches to charge Fever overdrive and reach the Hadal floor (`7,000m+`).

---

### Screen D — End-of-Run Summary & Daily Share Card (`data-screen="summary"`)
- **Top Header**: Dive outcome (`SURFACE RESCUE` or `TRENCH RECORD!`), bespoke Rank Crest SVG (`HADAL`, `S`, `A`, `B`, `C`), and Final Depth (`9,420m — HADAL FLOOR`).
- **Telemetry Stat Grid (2×3 on desktop, 2-col on mobile)**: Final Score, Max Depth, Breached Gates, Accuracy %, Peak Combo, Hardest Chord Breached (`F♯m7♭5`).
- **Daily Trench Share Card Module**: Styled card preview backed by `og-share-card.png` vignette showing date/seed, emoji/block depth progression bar (`🟦🟦🟪🟧🟨`), rank badge, and `Copy Share Card` CTA button with `Copied to clipboard!` toast state.
- **Footer Actions**: `Dive Again` (Primary), `Change Mode`, `Title Screen`.

---

## 3. Complete Interactive State Matrix

| Component | Default | Hover / Focus-Visible | Active / Pressed | Disabled | Special Gameplay States |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Primary CTA Button** | Sonar cyan fill `#2CF2D5`, dark `#041019` bold text | Lifts `-1px`, `--ct-glow-sonar`, crisp `2px` `#F3CC86` focus ring | Depresses `+1px`, inner shadow | `opacity: 0.42`, grayscale border | — |
| **Mode Card** | `--ct-surface-panel`, `--ct-titanium-border` | Brass border `#D8A353`, subtle inner teal glow | Slight scale `0.99` | Locked badge if mode unavailable | Daily Card shows pulsing live seed dot |
| **Piano White Key** | Ivory-steel gradient `--ct-key-white-top` → `--ct-key-white-face`, `5px` lip | Subtle `#DFF8FF` top highlight | Depresses `4px`, lip shrinks to `1px`, cyan top LED bar ignites | — | `data-key-state="hint"` (soft teal dot), `"correct"` (aqua glow), `"wrong"` (crimson flash), `"active"` (pressed + beam) |
| **Piano Black Key** | Deep gunmetal `--ct-key-black-top`, `4px` face | Edge highlight `#4A6A86` | Depresses `3px`, cyan LED slit | — | Same `data-key-state` tokens (`hint`, `active`, `correct`, `wrong`) |
| **Chord Gate Bulkhead** | Dark pressurized frame + cyan rim + crisp white chord symbol | — | — | — | `data-gate-state="normal" | "tension" | "hit" | "perfect" | "miss"` |
| **Hull Pressure Tube** | Glowing cyan liquid column (`data-state="intact"`) | — | — | — | `data-state="cracked"` (shattered glass fracture line + dim crimson core); last tube triggers `[data-vfx="danger"]` |
| **Toggle / Segmented Switch** | Dark slate track, muted label | Brass border focus ring | Thumb slides `160ms var(--ct-ease-sonar)` | `opacity: 0.4` | Checked state glows `--ct-sonar` |
