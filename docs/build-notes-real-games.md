# Real-assessment trainers (Dec 2026, local only, not deployed)

Approved rebuilds open on a **Real test** preset (first difficulty tab, default outside /demo/). Easy, Medium, Hard and Custom still work.

## How it is built
- `src/rg/*.js.txt`: `TIP_RG` helpers, Code Compare, and the rebuilt games, inserted before `var TIP_TRACKER`. They re-register existing ids; the old implementations stay in the bundle unused.
- `src/rg/rg.css.txt`: appended to tip.css.
- `src/rg/patch.py.txt`: applies everything from pristine copies of app-orbital-v21.js, tip.css, anim.js and game-fit.css, keeping the markers used by scripts/optimise-games.cjs and scripts/build-demo.cjs.
- Rebuilt games use `version: 3`, so their stats start fresh.

## Rebuilt (approved or pending)
| Trainer | Modelled on |
| --- | --- |
| Code Match, Mystery Figure, Skyline | Optiver Zap-N: Code Compare, Figure It Out, Skyscrapers |
| Pincode, Response Conflict | Optiver Zap-N Digit, Arctic Shores Direction (pending review) |
| Dial Lock, Signal Odds | Arctic Shores: Security, Predict |
| Pump, Keypresses, Easy or Hard, Four Decks, Lengths, Hold Fire | Pymetrics: Balloon, Keypresses, Hard or Easy, Cards, Lengths, Stop |

Everything else keeps its original game. Tweaks to originals: Target Number's target is a filled square; Sweet Spot's field fills the phone screen; Numerical Reasoning headings are right-aligned with their numbers.

## Site-wide
- Score readouts (HUD stats, game metrics, in-game P&L) change straight to the new value in the text colour: no pop, count-up, flash or arrow.
- Phones: game content is vertically centred below the header.
