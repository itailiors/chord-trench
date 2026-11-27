# Chord Trench

Real-time harmonic arcade descent (Reharm dailies family). Vite + vanilla TypeScript, no runtime deps.

## Layout
- `design/` + `public/assets/` — finished visual layer (owned by design). Don't restyle. The game imports
  `design/tokens.css` and `design/preview.css` directly; `vite.config.ts` rewrites `../public/assets/` → `/assets/`.
  `design/preview.html` stays a standalone visual reference.
- `src/theory/` chords, spelling, matcher, depth-tiered generator · `src/game/` session, scoring, daily seed, persistence
- `src/audio/` Web Audio synth + SFX · `src/input/` QWERTY / pointer / Web MIDI · `src/vfx/` canvas engine (ported from preview.js)
- `src/ui/App.ts` drives the visual hooks in `design/HANDOFF_FOR_LOGIC.md`. `src/styles/runtime.css` is glue only;
  game-owned UI added after the handoff (Reharm Daily bridge, home button, how-to demo) is in `src/styles/game-ui.css`,
  built from design tokens only.
- Reharm Daily family: writes `daily:v1:chord-trench` (`src/game/hubRecord.ts`, contract in
  ReharmLab-Dailys/design/data-contract.md). Daily rolls over at LOCAL midnight; #1 = 2026-11-27.
- Computer keyboard = Reharm Lab layout (`src/input/keymap.ts`): A–' white keys from C, W E T Y U O P black, Z/X octave.
- Ideas backlog: `docs/TODO.md`.
- Dev: `window.__ct.debugStep(seconds)` advances a run deterministically (dev builds only).

## Definition of done
`npm run check` (typecheck + vitest + vite build) must pass.
