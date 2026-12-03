# T18 — The director: lessons
Status: done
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
- [x] `npm run dev` (port 5118), `/?mute&lesson=u1-open`: hands are dealt and you can play a lesson to the results screen with the keyboard (H, S, D, P, Space). Say in Notes what you saw
- [x] Every event in the lesson's section of `engine/events.ts` is emitted by this module
- [x] build, test, lint pass (`npm run e2e` is expected to fail on its stub expectations; the coordinator fixes it after the merge); committed

## Out of scope
Recording the lesson to the save: T19. Bots that learn, and balance: T21.

## Contracts touched
Reads everything; writes `world.lesson`, `world.memory`, `world.run`, `world.phase`. No contract changes planned.

## Ports
Dev server `5118` (`npm run dev -- --port 5118`), always with `?mute` on the URL. E2E: `E2E_PORT=5168 npm run e2e`.

## Contract changes
None to a contract file, and no file outside **Owns** was touched except this ticket. Additive exports from `src/game/lesson/index.ts`: `silentHelpLeft(w)`, `PRAISE_EVERY`, `CONSOLE_CHANCE`, `MAX_MISSES`. `tests/sim/bots.ts` gained `wrongBot()` and `BOT_REACT_TICKS`; `bookBot`, `godBot` and `wrongBot` take an optional `reactTicks`.

## Notes
**The API** (`src/game/lesson/index.ts`, stub signatures unchanged): `LessonSummary`, `startRun(w, startCounted = 0)`, `cashOut(w)`, `summarize(w, completed)`, `lessonModule` (one system, `lesson`; an `init` that listens to `decisionGraded`, `roundOver`, `shuffled`, `promptAnswered`, `promptClosed`; no layers). New: `silentHelpLeft(w)` (hands of silent help still to come; nothing on screen shows it, so tests and bots read it here). Tests: `src/game/lesson/lesson.test.ts` (46) and `tests/sim/smoke.test.ts` (8).

**Event order at the start:** `runStarted` → `songRequested` → `shuffled` (+ `sfx shuffle`) → `lessonProgress` → `vigSays open` → `vigSays burn` (true-count lessons). `runStarted` goes first, ahead of the shoe, so it is still the first event of a run and views reset before anything else reaches them. The first hand is asked for on the first tick, not inside `startRun`.

**Decisions where the brief was open**
- **The director does nothing until `startRun` is called.** A game built with every module but never started (gallery sections, other modules' fixture tests) keeps an idle table. `run.time` still counts.
- **The next hand, tag or check is started by the system on the tick after the table goes idle**, never from inside `roundOver` / `promptClosed`. One tick of delay, and one path. A tag or check does not open on a tick that carries an `optN` press (it waits for the next tick), so a stray press can't answer a prompt nobody has seen.
- **Counting lessons: the "book" is the count readout, so it has no say in strategy credit.** In `running` / `true` / Floor lessons a right play earns credit (`credit === right`) and the kind's normal XP, even though `bookOpen` is true all through a counting-open lesson. `XP.peeked` applies only in `hands` lessons.
- **A peek at the count lasts until the next check is answered.** In a counting peek lesson the readout closes at `roundOver` (`bookOpen = false`) but `lesson.peeked` stays true until the next count check closes, however many rounds away, so "the next check earns no XP" holds with a check every 2 rounds. In `hands` peek lessons `peeked` clears at `roundOver` as the ticket says. In tags, the legend and `peeked` clear when the card's prompt closes.
- **`bookToggled` is emitted only when `bookOpen` really changes**, so a round with no peek emits nothing (the book panel restarts its slide on every toggle).
- **A check due on the lesson's last round is answered before the lesson ends** (finish on `promptClosed`). When no check is due, the lesson finishes inside the last `roundOver`. Tags finish on the last card's `promptClosed`, after its feedback.
- **Checks count every round** toward the cadence, including rounds with no graded decision (naturals).
- **Reshuffles are the director's.** Before a deal, if `table.shuffleDue`, the director calls `newShoe` itself: with a fresh burn in true-count lessons (unit 11 and the Floor), with 0 elsewhere. Stacking then reads the shoe that will really be dealt. After the first shoe, a burned shuffle makes Vig say `burn { n }` and an unburned one `shuffle`, never both.
- **Vig after a wrong count check:** always `count { n }`; in a test the second strike's `strike` line and the third's `out` follow it (and replace it in the bubble). A wrong tag in a test is a strike with no line of its own on the first.
- **Strikes:** the first is a `scold` (with `item`, `chosen`, `correct`), the second `strike`, the third `out`. With `god`, or no strike system, every wrong play is a `scold`. The third strike sets `w.phase = 'over'` inside `decisionGraded`; the table then still applies the action and enters `feedback` in that same call and freezes there, so the wrong-play stamp and the book are on show under the walk-out.
- **Streak** (`lesson.streak`, `bestStreak`) counts right answers of every kind in a row: plays, checks and tags. Praise uses its own private run of *credit* answers (a right answer without credit resets it), so an open lesson never earns praise.
- **Re-queue** takes any wrong item in a stacked lesson, including a cell outside the lesson's rows (a third-card decision) and the insurance item. Its clock is hands dealt.
- **Review mix (unit 2 on):** the review pool is built once at `startRun`; the 25% roll is only made when it is not empty, so a new player's rng stream is not spent on it. Silent help applies to draws from the lesson's own pool only.
- **Daily Review:** the pool is filtered to `strength >= 1`, falling back to the whole pool when nothing has been met (`?lesson=review` on a fresh save). The spec comes from `WorldOptions.spec` (T19 passes `reviewSpec(...)`); launched without one it uses the course table's (all rows, 10 hands).
- **`ranksForItem` null:** one more draw (not from the re-queue), then a fair deal with `item: -1`. An item counts as dealt only when it was really stacked.
- **The insurance item** is dealt as `{ up: ace, p1: 0, p2: 0, insurance: true, noDealerBlackjack: false }`. Other stacked hands in units that offer insurance are offered it whenever the upcard is an ace, and that answer is graded like any other.
- **Tag limits** follow the ticket: `first + (last − first) × counted / target`, so the last card of a 40-card lesson gets 1.56 s, a hair above `lessonLast`. The tag's card is one of 52 shared `Card` objects (no allocation), chosen with one `rng.int`.
- **XP popups:** a play's at (120, 172), or (66 / 174, 172) on a split hand; a tag's at (120, 172); a check's at (120, 300).
- **`cashOut`** ends any lesson as finished, not only the Floor (as the stub did). It plays `lesson_done`.
- **`perfect`** means a test finished with every play, tag and check right. A god run with wrong answers is not perfect.
- **Local constants, not content:** `PRAISE_EVERY` (5), `CONSOLE_CHANCE` (0.3) and `MAX_MISSES` (12) are exported from this module because `src/content/` is outside Owns. They belong in `src/content/` (a move for T21).
- **Bots:** `bookBot`, `godBot` and `wrongBot` share one player: it looks at a decision for `reactTicks` (default 6), answers, and presses `next` on every tick with nothing to answer. `wrongBot` picks the first legal action that is not the book's, takes insurance, and answers prompts one option off. `SKILLS` is unchanged and still unused (T21's `learnerBot`).
- **The smoke test** no longer expects `runOver` to be the last logged event: the lesson ends from inside the last `roundOver`, and the harness logs the inner event first.

**What I saw in the browser** (headless Chromium driven by a Playwright script with real key presses, screenshots read; no interactive browser):
- `/?mute&lesson=u1-open&seed=T18`: hands are dealt; H / S / D answer, Space skips the waits. The decision screenshot shows a hard 14 against a 4, the chart open with the cell ringed and its row and column lit, SPLIT dimmed. A deliberate wrong play shows the WRONG PLAY stamp, "THE BOOK SAYS STAND" over the chart, a red cross on the pressed button, Vig scolding, and the progress bar moving. The lesson ran to 20 counted hands (25 decisions, 24 right, 48 XP) and the results overlay came up (the scaffold's GAME OVER panel with SCORE 48: T19 replaces it). No console errors.
- `/?mute&lesson=u1-test`: two right plays, then three wrong: three strike pips, the walk-out line from Vig, the spotlight, then the results overlay. No press was dropped.
- `/?mute&lesson=u10-open`: after the first round "RUNNING COUNT?" with five buttons, the count readout on the felt; key `3` answered it (+15 XP). `/?mute&lesson=u9-open`: one big card, a timer bar, three buttons; key `1` tagged it (+3 XP).

**Verified:** `npm run build`, `npm run test` (56 files, 776 tests), `npm run lint`. Every lesson in the course table except the Floor is played to its end by the book in a headless test.

**Not verified / failing**
- `E2E_PORT=5168 npm run e2e`: 4 of 6 fail, as expected. Both failing specs (on both devices) assume the stub, where a tap counts a hand: "taps count" and "`&t=19` then one tap reaches results". Not touched (it is T19's file this wave).
- P (split) and B (peek) were not pressed in the browser, only in headless tests (`u1-open` never deals a pair). Peek, insurance, units 11 and 12 and the review were not looked at in the browser.
- Nothing was heard: every URL was muted.
- Per-tick allocation is by reading the code: the system allocates nothing; per hand there is one `ranksForItem` result and the event payloads.
- The design's pacing target (a 20-hand lesson in 110 to 190 s) was not checked: T21.

**Follow-ups**
- **T19:** `GameScene` still records with the scaffold's `recordRun(score)`; use `summarize(w, completed)` and `recordLesson`. The results overlay is still the scaffold's. Pass `spec: reviewSpec(...)` for Daily Review. CASH OUT calls `cashOut(world)`. The e2e smoke needs real play (the bots in `tests/sim/bots.ts` load in the browser).
- **T21:** `__game.press(choice)`; `learnerBot`; move the three constants above into `src/content/`; decide whether the tag clock should reach `lessonLast` exactly on the last card (`counted / (target − 1)`); turn off `BUILDING` in `tests/ids.test.ts` (this module now emits every lesson event, `strike`, `walked_out`, `lesson_done`, `perfect`).
- **By eye (T21):** in counting-open lessons the book zone shows the tags legend next to the count readout (T15's `legend` view for every non-`hands` mode); a count check opens while the settled cards are still on the felt, which reads well. Vig's `console` line can land on the lesson's last round and sit under the results.
