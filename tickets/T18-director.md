# T18 — The director: lessons
Status: todo
Wave: 3 · Depends on: T02, T10, T11 · Blocks: T21

## Goal
The lesson itself. The director picks every hand through the scheduler, applies every grade to memory, hands out XP and strikes, opens the book on a peek, runs count checks and the tag drill, speaks through Vig, and ends the lesson. After this the game is a game.

## Owns
`src/game/lesson/**`, `tests/sim/bots.ts`, `tests/sim/smoke.test.ts`

Everything else is read-only. This ticket's file (`tickets/T18-director.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Spaced repetition" (choosing the next hand), "The run: one lesson" (all of it: kinds, XP, strikes, silent help), "The course", "Counting" (all four units), "Vig" (the "when" column), "Feedback". `docs/tech-stack.md` → Contracts (the round's flow between modules). `src/game/lesson/index.ts` (the stub: keep `LessonSummary`, `startRun(w, startCounted)`, `cashOut(w)`, `summarize(w, completed)`, `lessonModule` with these signatures), `src/game/srs` (T02), `src/game/table` (T10: `newShoe`, `requestDeal`, `DealPlan`), `src/game/count` (T11: `openPrompt`), `src/game/cards` (`ranksLeft`), `src/content/` (`course.ts`, `srs.ts`, `timing.ts`: `TAG_LIMITS`, `CHECK_EVERY`, `BURN_CARDS`; `xp.ts`), `src/sim/types.ts` (`Lesson`), `src/engine/events.ts`. `tickets/WAVE3-NOTES.md` (the APIs as they landed).

## Requirements
1. `startRun(w, startCounted = 0)`: sets `lesson.counted`; builds the pool (`lessonPool(spec)`) and, for unit lessons from unit 2 on, the review pool (`reviewPool`); calls `newShoe(w, burn)` with `burn` drawn from `BURN_CARDS` when `spec.mode === 'true'`, else 0; emits `runStarted { time: startCounted }`, `songRequested` (`pitboss` for a test, `lounge` otherwise), `lessonProgress`, `vigSays { mood: 'open' }`, and after a burn `vigSays { mood: 'burn', n: table.runningCount }`.
2. The system `lesson` (first in the order), while `w.phase === 'play'`: `run.time += dt`. `book` in `w.input.choice`: in a `peek` lesson with the book shut, while a decision or an unanswered prompt is pending (hands: `table.phase` is `player` or `insurance`; counting: any time during a round or a check), set `bookOpen = true`, `peeked = true` and emit `bookToggled { open: true, peek: true }`. Ignored in every other kind.
3. When the table is `idle`, no prompt is open and nothing is pending, start the next thing. **Tags:** `openPrompt({ kind: 'tag', card, limit })` with a uniformly random rank and suit from `w.rng` and the limit interpolated from `TAG_LIMITS` by `counted / target`. **Stacked hands:** take a due re-queued item, else with `SRS.reviewChance` draw from the review pool, else `drawItem` from the pool (with `help` while silent help is active); turn it into ranks with `ranksForItem(item, left, rng)` (`left` from `ranksLeft`) and `requestDeal` with `noDealerBlackjack: true` and `insurance: spec.insurance` (for the insurance item: `noDealerBlackjack: false`). If `ranksForItem` returns null, deal fair. **Fair shoe:** `requestDeal({ ...FAIR_DEAL, insurance: spec.insurance })`. Mark the item as dealt.
4. `decisionGraded`: `decisions++`; `credit = right && !bookOpen && !peeked`; `applyGrade(memory, item, right, credit, today)` → `itemGraded { item, right, credit, from, to }`, `promoted++` when `to > from`. Right: `right++`, `streak++` (and `bestStreak`), XP per "Lesson kinds" (`XP.peeked` after a peek) → `run.score` and `scoreChanged` at the hand's position; every fifth consecutive credit answer → `vigSays praise`. Wrong: `streak = 0`; add to `misses` (unique by item, at most 12); re-queue the item in stacked lessons; then a strike (below) or, with no strike system, `vigSays { mood: 'scold', item, chosen, correct }`.
5. A strike (only when `maxStrikes > 0` and not `w.god`): `run.lives--`, `lifeLost { livesLeft }`, `sfx strike`. First strike (`lives` becomes 2): `vigSays scold` as for any wrong play. Second (`lives` becomes 1): `vigSays strike`, and silent help starts for the next `SRS.helpHands` hands. Third (`lives` becomes 0): `lesson.walkedOut = true`, `w.phase = 'over'`, emit `walkedOut`, `vigSays out`, `sfx walked_out`, `runOver { victory: false }`. The table freezes by itself; do not call `abandonRound`.
6. `roundOver { net, graded, wrong }`: if `graded > 0`, `counted++` and `lessonProgress`. `wrong > 0 && net > 0` → `vigSays scoldWon`. `wrong === 0 && graded > 0 && net < 0` → `vigSays console` with 30% chance. In a peek lesson close the book (`bookOpen = false`, `peeked = false`, `bookToggled { open: false, peek: false }`). In counting modes, count the round and, when the cadence from `CHECK_EVERY[kind]` is reached, `openPrompt` (`running` or `true` by `spec.mode`; the Floor alternates) and wait for `promptClosed` before the next deal. Then, if `target > 0 && counted >= target`, finish.
7. `promptAnswered`: a count check: `checks++`, right → `checksRight++`, `XP.check` (none if peeked), `streak++`; wrong → `streak = 0`, `vigSays { mood: 'count', n: answer }` and a strike in a test. A tag: `decisions++`, `counted++`, `lessonProgress`; right → `right++`, `XP.tag` (none if peeked); wrong → a strike in a test; after `promptClosed`, finish if the target is reached, and close a peeked legend.
8. Finishing: `w.phase = 'over'`, `sfx lesson_done` (and `sfx perfect` for a test with no wrong answers), `vigSays pass` for a test, `runOver { victory: true }`. `cashOut(w)` does the same for the Floor.
9. `shuffled` after the first: `vigSays shuffle`.
10. `summarize(w, completed)`: as the stub, from the real numbers.
11. All randomness from `w.rng`. Private state in a `WeakMap<World, …>`. Remove the stub's "every `next` counts a hand" behavior.
12. `tests/sim/bots.ts`: make `bookBot()` real: it waits a few ticks, then presses the book's play (`bookAction(table.item, table.legal.double)`) in the `player` phase, `noInsure` at insurance, the right option on a prompt, and `next` whenever a wrong-feedback or a wait can be skipped. `godBot()` is the same with `god: true`. Add `wrongBot()` that always picks a legal action that is not the book's. Keep the file free of Node and Vitest imports. Rewrite `tests/sim/smoke.test.ts` for the real game: the book bot finishes `u1-open` with 20 counted hands and 0 wrong; `wrongBot` is walked out of `u1-test` on its third decision; an idle bot times out; determinism.

## Tests
Headless tests in `src/game/lesson/` with the real table and count modules (`createHeadlessGame`, scripted choices): credit rules for open, peek (with and without a peek) and test; XP per kind; a wrong cell comes back 3–6 hands later; over a 20-hand `u1-open` at least 85% of hands start on a unit-1 cell; unit 2 lessons draw some review cells when unit 1 cells are due; three strikes end a test and freeze the table; silent help switches on at the second strike; `god` ignores strikes; a peek lesson closes the book each round; `u9` tags with a time limit that shrinks; `u10-open` checks every round and `u10-test` every 2–4; `u11` burns cards and announces the count; the Floor never ends until `cashOut`; `review` with a custom `spec` uses its rows; `?t=` (`startRun(w, 19)`) leaves one hand; `summarize` matches the lesson; determinism.

## Acceptance criteria
- [ ] `npm run dev` (port 5118), `/?mute&lesson=u1-open`: hands are dealt and you can play a lesson to the results screen with the keyboard (H, S, D, P, Space). Say in Notes what you saw
- [ ] Every event in the lesson's section of `engine/events.ts` is emitted by this module
- [ ] build, test, lint pass (`npm run e2e` is expected to fail on its stub expectations; the coordinator fixes it after the merge); committed

## Out of scope
Recording the lesson to the save: T19. Bots that learn, and balance: T21.

## Contracts touched
Reads everything; writes `world.lesson`, `world.memory`, `world.run`, `world.phase`. No contract changes planned.

## Ports
Dev server `5118` (`npm run dev -- --port 5118`), always with `?mute` on the URL. E2E: `E2E_PORT=5168 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
