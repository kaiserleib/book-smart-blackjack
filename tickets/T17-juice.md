# T17 — Juice: stamps, ticks, spotlight, chips
Status: done
Wave: 2 · Depends on: T03, T05 · Blocks: T21

## Goal
The physical feedback that makes a mistake land and a pass feel earned: the WRONG PLAY stamp, the tick, the red flash and shake, chips sliding in on a win, the walk-out spotlight, the perfect-test cascade, the mastered ring.

## Owns
`src/game/juice/**`, `src/gfx/fx/fxSystem.ts`, `src/gfx/fx/fx.test.ts`, `tools/sections/juice.ts`, `tools/sections/fx.ts`

Everything else is read-only. This ticket's file (`tickets/T17-juice.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/art-direction.md` → "Motion and juice" (the table is the spec), Rule 6. `docs/design.md` → "Feedback", "What is on the table" (hand positions). `src/gfx/fx/` (the generic effects: particles, popups, toasts, shake, hitstop; `Fx` already reacts to `scoreChanged`, `shake`, `hitstop`, `haptic`, `toast`, and has a wave-0 stand-in for `decisionGraded` to replace), `src/engine/events.ts` (`decisionGraded`, `handStarted`, `handSettled`, `itemGraded`, `walkedOut`, `runOver`, `lifeLost`), `src/sim/types.ts`, `src/content/book.ts` (`itemName`), `src/game/juice/index.ts` (the stub), `src/sim/fixtures.ts`. `tickets/WAVE2-NOTES.md`.

## Requirements
1. `juiceModule`: `init` subscribes; layers `stamps` (z 75) and `spotlight` (z 90). State in a `WeakMap<World, …>`, its own rng, time from `w.time`. It may emit `shake`, `haptic` and `toast`; it never writes the world and never emits anything else.
2. Hand positions: hand `i` of `n` is centred at x 120 (one hand) or 66 / 174 (two), y 172.
3. Right decision: `icon_tick` pops beside the hand (scale 2× → 1× over 0.1 s) for 0.5 s; light haptic.
4. Wrong decision: `shake { mag: 3, dur: 0.25 }`, heavy haptic, the whole playfield flashed with `ALERT.dark` at 30% for 2 frames, and `stamp_wrong` landing on the hand (2× → 1× over 0.12 s, then a 1 px settle) and staying until the next `handStarted`. For the insurance item the stamp lands on the dealer's cards (120, 102).
5. `handSettled` with `win` or `blackjack`: a `chip_bet` slides from (120, 102) to the hand's bet spot (y 216) over 0.3 s (two for a blackjack).
6. `walkedOut`: over 0.6 s everything outside a 60 px circle centred on the player's hand dims to 20% (draw it on the `spotlight` layer as a dark overlay with a hole, built from rects or a cached offscreen canvas; no per-frame allocation), then `stamp_out` lands at (120, 240).
7. `runOver { victory: true }`: 12 brass sparks from the progress bar's end (use the particle pool through `fxFor(w)` if the fx module is attached, or draw your own). If the lesson is a test with no wrong answer (`lesson.decisions === lesson.right && lesson.checks === lesson.checksRight`): 40 `chip_bet` sprites fall the height of the screen over 1.5 s with a little horizontal drift.
8. `itemGraded` with `to === 5` and `from < 5`: `toast { text: 'MASTERED: ' + itemName(item) }` and a brass ring expanding from the book zone's centre (120, 266).
9. In `src/gfx/fx/fxSystem.ts`, replace the wave-0 stand-in `onDecisionGraded` (ring and sparks at a fixed point) with reactions that fit: a small brass ring and 5 sparks at the hand on a right decision; 6 `ALERT` shards on a wrong one with a 0.06 s hitstop. Use the hand position helper. Update `fx.test.ts` and `tools/sections/fx.ts` to match.
10. `tools/sections/juice.ts`: a canvas with a fixture table underneath and a button per effect.

## Tests
Unit tests: each event produces its state (a stamp exists after a wrong `decisionGraded` and is gone after `handStarted`; a tick expires after 0.5 s; a wrong decision emits `shake` and a heavy `haptic`; `itemGraded` to 5 emits the toast with the item's name, to 4 does not; the cascade only for a flawless test); the module never touches `world.rng` (the fx determinism test in `fx.test.ts` still passes with `juiceModule` added to its module list).

## Acceptance criteria
- [x] The gallery section fires every effect; looked at in a browser (port 5117): the stamp is readable and lands on the hand
- [x] build, test, lint pass; committed

## Out of scope
Sounds for these moments are emitted by the sim modules (T10, T11, T18). Card slides: T12. The strike pip: T16.

## Contracts touched
Reads `engine/events.ts`, `sim/types.ts`. No changes planned.

## Ports
Dev server `5117` (`npm run dev -- --port 5117`), always with `?mute` on the URL. E2E: `E2E_PORT=5167 npm run e2e`.

## Contract changes
- `src/gfx/fx/particles.ts` (outside Owns, additive): two particle ramps, `RAMP.brass` (11) and `RAMP.alert` (12), appended after `white` so existing ids keep their places. The pool had no brass or alert colours, and the spec asks for brass sparks and `ALERT` shards.
- `src/gfx/fx/fxSystem.ts` (owned): new exports `handX(i, n)`, `HAND_Y`, `DEALER_X`, `DEALER_Y`. `Fx` no longer fires the light haptic on a right decision (juice emits it as a `haptic` event, which `Fx` still plays) and no longer draws a ring on a wrong one.
- No change to `engine/events.ts`, `sim/types.ts`, `sim/world.ts`, `game/modules.ts` or `gfx/fx/index.ts`.

## Notes
**API for later tickets** (all from `src/game/juice/index.ts`):
- `juiceModule`: `init`, one system (`juice`, retires finished effects), layers `stamps` (z 75) and `spotlight` (z 90).
- `handX(i, n)`, `HAND_Y`, `DEALER_X`, `DEALER_Y`, `BET_Y` (216): the hand position helper. It lives in `src/gfx/fx/fxSystem.ts` so `Fx` can use it without `gfx` importing a feature folder; juice re-exports it. T12 can import it from either place.
- `juiceFor(w)` returns the state (start times in `w.time` seconds, -1 when off; `showing(times)` counts a slot array). For tests and debugging: nothing else should write it.
- `flawlessTest(w)`: the cascade's condition, if the results screen wants the same one.
- It listens to `runStarted` (clears everything), `handStarted` (clears stamps, ticks, payout chips), `decisionGraded`, `handSettled`, `walkedOut`, `runOver`, `itemGraded`. It emits only `shake`, `haptic`, `toast`.

**Decisions where the brief was open**
- **The stamps get a 1 px cream keyline** (built once into a cached canvas). `stamp_wrong` is thin red line art, and on the cards its letters tangled with the pips; with the keyline it reads on cards, felt and in the dark. The sprite itself is untouched. If T03's art changes to a solid stamp, drop `keyedStamp`.
- **The spotlight's "60 px circle" is a 60 px radius.** At 30 px it would not hold a three-card hand. It is drawn as whole-pixel rows of rects with `ctx.globalAlpha` (no canvas, no allocation), in `OUTLINE` at up to 80%, and stays until `runStarted`. It is centred on `table.active`'s hand.
- **Scaling** is done with `ctx.drawImage` on the compiled sheet (via `gfx/spriteCache`), not `drawSpriteScaled`: the pop needs in-between sizes, and it keeps `src/ui` out of the module. The pop eases in (slow, then slams).
- **Ticks** sit 8 px outside the hand's last card, on the right; the left hand of a split gets its tick on the left so it never lands on the other hand. A right insurance decision ticks beside the dealer's cards.
- **Payout chips** come to rest stacked 2 px (and 4 px) above the bet chip at y 216 and stay until the next `handStarted`. This assumes the table view (T12) draws a `chip_bet` at (handX, 216). The second chip of a blackjack leaves 0.08 s after the first.
- **The flash** covers the whole logical canvas (the bands on tall phones too), and lasts two sim ticks from `w.time`. With the 0.06 s hitstop the fx module asks for on the same event, it is on screen for the freeze as well.
- **The cascade** is drawn by juice on the `spotlight` layer (over everything but toasts and the HUD), one chip per 6 px lane with a staggered start: each chip falls for 0.9 s, the whole thing takes 1.5 s. It covers the bands on tall phones.
- **The victory sparks** go through `fxFor(w)`; with no fx module attached they are skipped (headless runs have neither).
- **The mastered ring** is two brass circles from (120, 266) over 0.5 s, drawn by juice so it does not depend on the fx module.
- The fx ring for a right decision is small (2 px growing 40 px/s for 0.2 s); for insurance decisions fx aims at the dealer's cards.

**How it was looked at**: Playwright screenshots of `tools/gallery.html?mute` on port 5117 (the Juice section, which has a slow-motion button for the 0.1 s pops), read as images: wrong stamp mid-pop and at rest on one hand, on the second split hand and on the dealer; ticks on all three spots; win and blackjack chips mid-slide and at rest; spotlight with `stamp_out`; cascade; victory sparks; mastered ring and toast. The two-frame flash was confirmed by reading a canvas pixel frame by frame, not by eye.

**Not verified**
- Nothing was seen in the running game: the director and the table view are still stubs, so no real event reaches the module there. The e2e smoke passes with it attached.
- Haptics and hitstop cannot be felt in the gallery.
- The spotlight and cascade on a tall-phone canvas (`offsetY` > 0) are by reasoning only.
- Fired from outside `game.step` (as the gallery does), the flash lasts one tick, and a frame that runs two ticks can skip it. In the game the table emits inside the step and it gets its two.

**Follow-ups**
- T12: draw the bet chip at (handX, `BET_Y`); use `handX` for hand positions.
- T21: check the stamp against the real table view, and the tick's spot against the total label (y 200) and any result label; check that toasts' pink and cyan trim (the scaffold's) suits this game.
- The sounds for these moments belong to T10, T11 and T18.
