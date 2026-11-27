# Handoff: Chord Trench

## Goal
Real-time chord-reading arcade game (Endless, Daily Trench, Warmup Lab) in the Reharm Daily family,
live at https://itailiors.github.io/chord-trench/ and linked both ways with the Reharm Daily hub.

## Done
- fe6da52 playable game on the finished design layer: theory engine, Web Audio synth + SFX, QWERTY/touch/MIDI,
  descent loop, scoring/combo/Harmonic Bloom, Daily seed + share card, persistence, Vitest suite.
- 7841f00 Reharm Lab keyboard layout, Reharm Daily bridge (title strip, post-Daily next card,
  daily:v1:chord-trench record), SURFACE home button, How-to-Play animated SVG demo, Pages workflow,
  docs/TODO.md. /code-review medium: 5 findings fixed.
- 66ca761 keycaps show where folded notes land (e.g. "A/K"); local-day header comment.
- Hub (itailiors/reharm-daily) 8ea729e: CHORD TRENCH status live, url, pitch/how-to, epoch 2026-11-27.
- Verified live: assets load under /chord-trench/, hub card shows "Play CHORD TRENCH", hub reads the record.

## In progress
- Nothing half done. Backlog in docs/TODO.md (rarity mode, real gameplay GIF).

## Next 3 steps
1. Phone + desktop smoke test on the live site: hear all 3 synth patches and SFX, try a real MIDI controller,
   multi-touch glissando, Copy Share Card on a phone (none verified on real hardware).
2. Play a full Daily (50 gates) and tune difficulty: travel times in src/game/session.ts (travelSeconds),
   PERFECT window and fever charge in src/game/scoring.ts.
3. Hub polish: chord-trench cover art in ReharmLab-Dailys/assets/covers/ still shows the old "six rounds" concept;
   update it to the descent game.

## Decisions and why
- design/tokens.css and design/preview.css are imported as-is (single source of truth); a Vite transform
  rewrites ../public/assets/ URLs. Game-only UI goes in src/styles/game-ui.css built from tokens.
- Daily rolls over at LOCAL midnight (hub + Mend contract), #1 = 2026-11-27; 50 gates, 175 m per gate,
  so depth and chord tier are deterministic per gate index and every player gets the same sequence.
- Matching default is Any Inversion (pitch-class set; 5th optional in 9th chords; root optional in rootless);
  Exact mode requires the badge's bass note.
- Only the first finished Daily of a day is recorded (local results and hub record); replays don't overwrite.
- No M toggle for the keyboard (Reharm Lab has one): nothing else in the game uses letter keys.
- Blur only releases held notes; auto-pause happens on tab hide (host app focus changes caused false pauses).
- SURFACE needs a second tap during a live Endless/Daily dive; one tap in Warmup.
- Base './' (relative) so the build works at /chord-trench/ and locally.

## Gotchas
- design/preview.css components set display:inline-flex etc., which beats [hidden]; runtime.css forces
  `.ct-shell [hidden] { display:none !important }`.
- A finished .ct-vfx-callout replays its animation when the gameplay screen is re-shown; reset its class on run start.
- In the Claude browser pane the page is often hidden/background: rAF drops to ~1 fps and the game auto-pauses.
  Use window.__ct.debugStep(seconds) (dev only) to drive runs deterministically.
- MIDI is blocked in the browser pane (shows "MIDI: BLOCKED"); test MIDI in a real browser.
