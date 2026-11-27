# Chord Trench

Real-time harmonic arcade descent (Reharm dailies family). Vite + vanilla TypeScript, no runtime deps.

## Layout
- `design/` + `public/assets/` — finished visual layer (owned by design). Don't restyle. The game imports
  `design/tokens.css` and `design/preview.css` directly; `vite.config.ts` rewrites `../public/assets/` → `/assets/`.
  `design/preview.html` stays a standalone visual reference.
- `src/theory/` chords, spelling, matcher, depth-tiered generator · `src/game/` session, scoring, daily seed, persistence
- `src/audio/` Web Audio synth + SFX · `src/input/` QWERTY / pointer / Web MIDI · `src/vfx/` canvas engine (ported from preview.js)
- `src/ui/App.ts` drives the visual hooks in `design/HANDOFF_FOR_LOGIC.md`. `src/styles/runtime.css` is glue only.
- Dev: `window.__ct.debugStep(seconds)` advances a run deterministically (dev builds only).

## Definition of done
`npm run check` (typecheck + vitest + vite build) must pass.
