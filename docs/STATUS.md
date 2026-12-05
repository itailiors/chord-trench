---
updated: 2026-12-03
project: ChordTrench
waiting_on_me: ["Play deeper (past ~2,300 m, into Harmonic Bloom) and on phone + MIDI; report fever and deep-depth feel"]
urgent: []
autonomous: ["Rarity mode prototype (docs/TODO.md)"]
missing: ["Real-device check of audio, MIDI, touch and clipboard", "Updated hub cover art for chord-trench"]
assets_pending: ["Real gameplay GIF/video for hub cover and listings"]
analytics: ""
next_optimize: ""
links: ["https://itailiors.github.io/chord-trench/", "https://github.com/itailiors/chord-trench", "https://itailiors.github.io/reharm-daily/"]
launch:
  tier: 1
  goal_tier: 2
  platforms: [web]
  next_gate: "Real-device play (audio, MIDI, touch), difficulty tuning, a real gameplay clip (Tier 2)"
  next_date: ""
  owner_action: "Play the live game on phone + desktop with sound and a MIDI keyboard; report feel/difficulty"
---
Live since 2026-11-27. Daily #1 = 2026-11-27 (local day). Hub reads daily:v1:chord-trench.

## Playtest notes (Itai, 2026-12-03, desktop, Endless)
Result: 2,275 m, 9/13 gates, 48.4% accuracy, peak ×2, rank C, hull collapse. Hardest chord Cm.
- Gate speed (travelSeconds): good. PERFECT window (0.35): about right. Gaps between gates: good.
- Harmonic Bloom / fever: never reached, so untested.
- Ask: when a gate gets close, hint at the right notes. Done: a fish leaps from the chord to one
  missing key at 60% and 80% of the gate's travel (src/game/fishHint.ts). Never with Exact Voicing or Ear-Only.
- No speed or scoring constants changed. Retune only from notes on deeper runs.
