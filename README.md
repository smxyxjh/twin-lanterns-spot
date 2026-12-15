# Twin Lanterns — Spot the Difference

[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/smxyxjh/twin-lanterns-spot/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/smxyxjh/twin-lanterns-spot/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Two lantern-lit pictures hang side by side — almost twins. Somewhere between them,
a moon changed its phase, a cat slipped away, a teapot turned blue. Find every
difference before your eyes give up.

## How to play

- Click (or tap) a difference in **either** picture. Found spots get a glowing ring
  on both sides, and the counter in the middle counts down what remains.
- A wrong click costs **+3 seconds** and 30 points, and breaks your combo.
- Quick consecutive finds build a combo multiplier (up to ×5).
- Stuck? Press **H** (or the Hint button) — three hints per scene, −50 points each.
- Finish a scene for a time bonus; clear all three scenes for the final verdict.

## Scenes

1. **Lantern Harbor at Dusk** — 9 differences among boats, lanterns and a lighthouse.
2. **The Tea Garden** — 8 differences around a pond, a pavilion and one frog.
3. **Clocktower Rooftops** — 10 differences over laundry lines and dawn rooftops.

## Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Click a difference in either picture |
| Arrow keys / WASD | Move the magnifier crosshair (mirrored on both pictures) |
| Enter / Space | Confirm the crosshair spot |
| H | Hint |
| R | Restart scene |
| N | Next scene (after completing one) |
| M | Mute / unmute sound |
| 1–3 | Jump to a scene from the title screen |

## Tech

Pure static files under `game/` — one canvas, hand-drawn procedural scenes
(every lantern, koi and rooftop is drawn in code), WebAudio-synthesized sound
effects, no libraries, no network requests. Screenshot poses are available via
`?shot=start`, `?shot=play`, `?shot=play2` and `?shot=end`.

Serve locally with any static server, e.g. `python3 -m http.server -d game`,
then open the page in a desktop browser.

## License

MIT — see `LICENSE`.
