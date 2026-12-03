# T21 — Integration, bots and balance
Status: todo
Wave: 4 · Depends on: every ticket before it · Blocks: T22, T23

## Goal
The first time everything runs together. Play every lesson with bots, fix what only breaks in combination, measure the balance targets, and leave the game finishable from a new save to the Floor.

## Owns
Everything, for fixes (keep them small and say what you changed and why). Primarily: `tests/sim/**`, `tests/ids.test.ts`, `tools/autopilot.mjs`, `tools/sections/game.ts`, `src/main.ts` (dev hooks), `package.json` (the `test:sim` script only), `e2e/smoke.spec.ts` (keep it passing).

Everything else is read-only. This ticket's file (`tickets/T21-integration.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: All of `docs/design.md`, especially "Bots and balance" (the targets) and "Dev moments". `docs/tech-stack.md` → Dev hooks, Testing. Every ticket's Notes section in `tickets/` (what each module exports and what each left unverified) and `tickets/WAVE4-NOTES.md` (the coordinator's list of things seen while merging). `tests/sim/harness.ts`, `tests/sim/bots.ts`.

## Requirements
1. **Play it first.** `npm run dev` (port 5121) and play, by keyboard, at least: a new player's `u1-open` to the results; `u1-test` to a walk-out (three wrong plays) and to a pass; `u4-open` until insurance is offered; `u5-open` until a split; `u9-open`; `u10-open` through a count check; `u11-open`; the Floor and CASH OUT; Daily Review with `?save=mid`; the Book and Stats screens. Write down everything wrong and fix it: overlaps, a module reading state another forgot to set, sounds or lines that never fire, timing that feels broken, anything that soft-locks.
2. **Bots** in `tests/sim/bots.ts` (no Node or Vitest imports): keep `bookBot`, `godBot`, `wrongBot`, `idleBot`; add `learnerBot(skill)` per the design: per-item probability of knowing it, starting at `skill.prior`, moving toward 1 by `skill.learn` on each exposure (more when it was shown the book or scolded), decaying by `skill.forget` per day away; it answers from that probability with its own rng, peeks in peek lessons when its confidence in the item is under 0.6, and answers count checks right with a probability that grows with checks seen. Give it `exportState()` / `importState()` so a multi-day simulation can carry the student between lessons.
3. **A course simulator** `tests/sim/course.ts`: plays a student through days: each day up to N lessons chosen as the game would (`nextLesson`, Daily Review when cells are due), carrying save and bot state, advancing `today`. It must use the real `recordLesson` (with the in-memory save) and the real unlock rules.
4. **Balance tests** `tests/sim/balance.test.ts` (run by `npm run test:sim`, a new script: `vitest run tests/sim`; keep the heavy ones out of the default `npm run test` with a separate include or an env guard, and say which): every target in "Bots and balance". Where a target fails, first decide whether the game or the bot is wrong, show the numbers, and tune in `src/content/` only. Difficulty help stays silent and must not guarantee a pass.
5. **A balance table** in this ticket's Notes: for each lesson kind and for `u1`, `u4`, `u8`, `u10`: sim seconds per lesson, accuracy and pass rate for novice, typical and expert over 10 seeds; days for a typical student to pass unit 8 at three lessons a day; how many cells are mastered by day 30; the share of stacked hands that start on a pool cell.
6. **Every lesson id** in `LESSON_IDS` is played to the end by `bookBot` in a test (the Floor for 30 rounds then `cashOut`), with 0 wrong answers, and the memory coming out has every graded item at strength ≥ 1.
7. **Ids.** In `tests/ids.test.ts` set `BUILDING = false` and fill the two exact lists (events nothing emits on purpose; events nothing hears on purpose). Every sound in `presets.ts` must be used or removed; every event must be emitted.
8. **Dev hooks** in `src/main.ts`: add `__game.press(choice)` (queues a press on the current `GameScene`, as a tap would) and `__game.hint()` (the right `Choice` at this moment: the book's action, `noInsure`, the right `optN`, `next` when a wait can be skipped, or null), and document both in `docs/tech-stack.md` → Dev hooks. Make `tools/autopilot.mjs` drive the game through them with `bookBot`'s logic.
9. Keep `npm run e2e` passing; if the smoke test still has stub expectations, replace them with the smallest real ones (T23 expands it).
10. **Follow-ups.** End the Notes with two lists: open follow-ups, and human-judgment checks only the user can make (how the music and each sound land, whether Vig's lines are funny, whether a lesson feels the right length, whether the cards read on a real phone).

## Tests
As above: the every-lesson playthrough, the balance tests, the course simulator's own unit tests (unlock order, streak across days), determinism of a full lesson (`runSim` hash equal for equal seed).

## Acceptance criteria
- [ ] You played the list above in a browser and the Notes say what you saw and fixed
- [ ] `npm run test:sim` passes and the balance table is in the Notes
- [ ] `BUILDING` is false in `tests/ids.test.ts`
- [ ] build, test, lint, e2e pass; committed

## Out of scope
The PWA, the icon, the README and the store listing: T22. The full e2e suite and performance: T23. Ad capture clips: stage 8.

## Contracts touched
May touch any contract additively; list every change.

## Ports
Dev server `5121` (`npm run dev -- --port 5121`), always with `?mute` on the URL. E2E: `E2E_PORT=5171 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
