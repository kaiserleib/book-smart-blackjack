# T17 — Juice: stamps, ticks, spotlight, chips
Status: todo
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
- [ ] The gallery section fires every effect; looked at in a browser (port 5117): the stamp is readable and lands on the hand
- [ ] build, test, lint pass; committed

## Out of scope
Sounds for these moments are emitted by the sim modules (T10, T11, T18). Card slides: T12. The strike pip: T16.

## Contracts touched
Reads `engine/events.ts`, `sim/types.ts`. No changes planned.

## Ports
Dev server `5117` (`npm run dev -- --port 5117`), always with `?mute` on the URL. E2E: `E2E_PORT=5167 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
