# T21 — Integration, bots and balance
Status: done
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
- [x] You played the list above in a browser and the Notes say what you saw and fixed
- [x] `npm run test:sim` passes and the balance table is in the Notes
- [x] `BUILDING` is false in `tests/ids.test.ts`
- [x] build, test, lint, e2e pass; committed

## Out of scope
The PWA, the icon, the README and the store listing: T22. The full e2e suite and performance: T23. Ad capture clips: stage 8.

## Contracts touched
May touch any contract additively; list every change.

## Ports
Dev server `5121` (`npm run dev -- --port 5121`), always with `?mute` on the URL. E2E: `E2E_PORT=5171 npm run e2e`.

## Contract changes
All additive unless marked.

- **Dev hooks** (`src/main.ts`, documented in `docs/tech-stack.md` → "Dev hooks"): `__game.press(choice)` and `__game.hint()`. `GameScene.press(choice)` is the method behind the first.
- **`src/game/hint.ts`** (new): `hintChoice(w)`, `rightChoice(w)`, `canSkip(w)`, `askedOf(w)`. The one place that says what the book would press; the dev hook, every bot and the autopilot use it.
- **`src/content/`**: `INSURANCE_ANSWER` (`book.ts`, moved out of the table module); `MISSES_KEPT` (`course.ts`); `PRAISE_EVERY`, `CONSOLE_CHANCE` (`vig.ts`); `PROMPT_SKIP_MIN`, `PROMPT_TICK_AT`, `PROMPT_TICK_MIN_FRAC` (`timing.ts`). The lesson and count modules still re-export the old names.
- **`TIMING` values changed** (a balance tune, see below): `dealGap` 0.18 → 0.2, `holeReveal` 0.35 → 0.4, `dealerGap` 0.35 → 0.4, `settle` 0.9 → 1.2, `handGap` 0.3 → 0.5. `docs/design.md` → "Timings" says the same.
- **`cashOut(w)`** (`game/lesson`) now returns a boolean and does nothing before the first answer. `GameScene.cashOut()` returns it too; `PauseOverlay` quits when it is false.
- **`LessonRecord.bonusParts`** (`src/meta/progress.ts`): `{ done, passed, flawless, firstOfDay }`, a required field. `bonusLines` reads it instead of re-deriving.
- **Tag clock**: the limit is `first + (last − first) × counted / (target − 1)`, so the last card gets exactly `last`. The warning tick sounds at `max(limit − 1, limit / 2)`.
- **`windowRows`** (`src/gfx/chart.ts`): a current row outside the unit's rows now moves the window to that row's group even when the unit has six rows or fewer.
- **Bots** (`tests/sim/bots.ts`): added `learnerBot(skill, { seed, hurry })` (`LearnerBot`, `LearnerState`, `LEARNER`), `pacedBot(reactTicks)`. The file no longer needs to load in the game page (the autopilot uses the hooks); the gallery's game section still imports it.
- **Harness** (`tests/sim/harness.ts`): `SimOptions.spec`; `SimRun.world`; `RunStats.checks`, `checksRight`, `stacked`, `stackedHit`.
- **`tools/autopilot.mjs`**: `installBot({ reactFrames, skip, god, events })`. The old `skill` option is gone (it never worked against this game). `window.__ad` keeps `world`, `log`, `pin` and gains `stop()`.
- **Removed**: `inputModule` from `src/input/index.ts` (nothing listed it); `SCAFFOLD_ACCENTS`, `SCAFFOLD_TEXT`, `BANDS_GOLD`, `BANDS_CYAN`, `BANDS_PINK` from `src/ui/draw.ts`; `tools/sections/input.ts` (the "Input stick" gallery section).
- `package.json`: the `test:sim` script. `CLAUDE.md`: one line for it.

## Notes

### What I played and what I saw
No interactive browser: headless Chromium driven by Playwright scripts with real key presses (and menu keys) at 390×700 against the dev server on 5121, always `?mute`, reading the screenshots. The whole list was played once before the fixes and once after. No console error or warning in any of it.

- **`u1-open` as a new player** (`?save=fresh`, title → PLAY → the course → Enter): title with Vig's first-time line, the course with only unit 1 OPEN lit, hands dealt, chart open with the cell ringed, a right play (tick beside the hand), a deliberate wrong hit that busts, 20 hands, LESSON DONE. Results: 23/24, XP +46, +20 DONE, +10 FIRST TODAY; the save gained 76, so the numbers add up. CONTINUE → the course with OPEN ticked and PEEK lit.
- **`u1-test` to a walk-out**: three wrong plays fill three pips; the second gets Vig's warning, the third the spotlight, WALKED OUT stamp, his line, and after 2.4 s the red WALKED OUT results with the missed cells. XP for the right answers is banked, no completion, no streak.
- **`u1-test` to a pass** (one wrong play on the way, standing on a hand that then won): PASSED, +50 PASSED, CHIP EARNED, 31/32. And a flawless finish (`&t=23`): chip cascade, +30 FLAWLESS.
- **`u4-open` until insurance**: the offer shows INSURE / NO THANKS and the panel says INSURANCE: NEVER TAKE IT. Taking it: stamp on the dealer's cards, Vig's insurance line, TAP TO CONTINUE. Soft 18 against a 4 shows the ringed `D`.
- **`u5-open` until a split**: two hands at 66 and 174, each with its own total and chip, the active one underlined; a wrong play on the left hand; both hands settled. Split aces get one card each and no decision.
- **`u9-open`** (and `u9-peek`, `u9-test`): the big card, the timer bar, the three-box legend, right and wrong answers coloured on the buttons, the bar red near the end, a timeout counted wrong, results.
- **`u10-open` through count checks**: COUNT readout on the felt, the small legend in the book zone (it reads well beside the readout), RUNNING COUNT? with five buttons, a wrong one (Vig: "COUNT'S 0. KEEP UP."). `u10-peek`: B shows the count.
- **`u11-open`**: Vig announces the burned count, COUNT and DECKS on the felt, the tray part-full, TRUE COUNT? prompt. `u11-test`: book shut, no readout.
- **The Floor and CASH OUT**: STREAK / BEST in place of the bar, checks alternate, the pause menu says CASH OUT, CASHED OUT results with COUNT CHECKS 2/2.
- **Daily Review with `?save=mid`**: the course shows DAILY REVIEW 27 DUE; the review ran 27 hands of met cells and recorded (4 DAY STREAK +1).
- **The Book** (`?save=mid`): heat map with the legend and tabs. **Stats**: rank bar, the numbers, strength bars, five weakest.

### What was wrong, and the fix
1. **The WRONG PLAY stamp hid the hand.** On a wrong hit that busts, three cards and half the total sat under an 84×26 stamp for the rest of the round. *Fix:* the stamp lands solid, holds 0.6 s, then fades to a 30% ghost (`STAMP_HOLD`, `STAMP_FADE`, `STAMP_GHOST` in `juice.ts`); the cards read through it. The tick, the total, the bet chip and the stamp no longer fight: the tick is beside the hand, the total and chip are below the stamp's footprint.
2. **The insurance stamp sat on the dealer's upcard for the whole round**, while the hand was played against that card. *Fix:* the dealer-slot stamp goes when its feedback ends.
3. **The open book did not show the cell being graded** when the decision fell outside the unit's rows: a hard 13 after a hit in the doubling unit, a soft 19 on a split hand in the pairs units. The chart kept showing the unit's rows with no ring. *Fix:* `windowRows` moves to the cell's own group in that case.
4. **The XP popup rose over the cards** and could not be read. *Fix:* it starts just above the hand (y 148), and above the big card in the tag drill (y 128).
5. **Cashing out of the Floor with nothing answered** paid +30 XP, counted a lesson and moved the streak. *Fix:* `cashOut` needs at least one answered decision or check; before that CASH OUT is a quit (seen: it returns to the course with the save untouched).
6. **Unit 7 ran the shoe dry of its own cards.** Two rows of pairs (4s and 9s) use up 24 fours or nines in about 18 hands, and the director then dealt a fair hand that had nothing to do with the lesson (5 of 200 hands over 10 seeds; more in the 25-hand test). *Fix:* when two draws can't be made from the shoe, the director shuffles a fresh one and stacks from that (Vig says his shuffle line). Covered by a unit test in `lesson.test.ts`; not watched in the browser. A fair hand is now only dealt if even a fresh shoe can't make the cell, which can't happen with six decks.
7. **Vig's consolation line on the last round** sat half-typed under the results. *Fix:* never on the round that ends the lesson.
8. **The toast** (MASTERED: …) was the scaffold's black bar with pink and cyan trim, drawn across the dealer's cards and total. *Fix:* burgundy with brass trim at y 128, between the dealer's total and the player's cards. **XP popups** were cyan: now cream, brass from 50, white from 100.
9. **The chart's `d` underline** was a 5×1 px burgundy line on blue and did not read at 1×. *Fix:* 9×2 px in `BURGUNDY.light`.
10. **The debug readout** (`?debug`) was drawn on Vig. *Fix:* it sits on the empty felt left of the player's hand.
11. **Result sounds were invisible to the id audit** (`win`, `push`, `blackjack` were emitted through a variable). *Fix:* a `RESULT_SFX` table in the table module, which the audit reads.
12. **`tools/autopilot.mjs` could not have worked** (it called `godBot` with a skill object and wrote the unused input module). Rewritten on the hooks; seen playing `u5-test` in the browser without a strike.

### The coordinator's deferred list
- `tests/ids.test.ts`: `BUILDING` is false. Emitted by nobody on purpose: `hitstop` (fx freezes the frame itself on a wrong play). Heard by nobody on purpose: `insuranceOffered`, `promptOpened` (views read state; tools and tests listen). Every preset in `presets.ts` is played.
- Double `caw`: only `src/game/vig` emits it. Nothing to fix.
- Constants moved to `src/content/` (see Contract changes).
- Tag clock: the last card now gets exactly `lessonLast` / `testLast`, and a short clock ticks at half-time instead of never.
- Insurance mistake: Vig's line, the panel's INSURANCE: NEVER TAKE IT, the stamp and the red cross are enough; no button pulse was added (the offer's buttons are gone by then).
- Counting-open legend beside the readout: reads well, left as it is.
- Hole card when every hand busts: the view flips it (the flip hangs on `holeRevealed`, and it was seen face up with the dealer's total at the settle).
- `LessonRecord` carries the bonus parts.
- Scaffold leftovers: the shim tables and band aliases are gone; the toast and popups are re-themed; the "Input stick" gallery section and `inputModule` are removed; the debug readout moved. **Left in place:** `icon_life` (the PWA icon in `tools/pwa/icons.ts` still draws it: T22 replaces the icon and can delete the sprite with it); the virtual stick inside `InputManager` (`src/input/input.ts`, `stick.ts`, `settings.ts`): menus and pointer plumbing run through that class and it has 260 lines of tests, so pulling the stick out is not a small fix; the neon ramps in `palette.ts` (the particle ramps and their tests still name them).
- `tools/ads/stills.mjs`: `LOGO_Y` is 38 (the logo's row at 240×427). Not run: there are no captured frames to compose yet.
- `src/debug/flags.test.ts` has the `?save=mid` case.
- Course buttons off screen: tools should launch far lessons with `__scene.flow.launch({ lessonId })`. My scripts did.

### Bots, the course simulator and the tests
- `learnerBot(skill)`: a chance of knowing each of the 281 items, starting at `skill.prior`; an exposure closes `skill.learn` of the gap (×1.5 when the book was on screen, it peeked, or it was scolded); days away pull what was learned back toward the prior by `skill.forget` a day. It reads the chart in open lessons (98% right), peeks in peek lessons when it is under 60% sure, answers timed tags within 60% of the limit, and its count improves with every check seen. `exportState()` / `importState()` carry it between lessons. **Two things in the model go beyond the ticket's wording**, because without them no simulated student can ever pass a 40-hand, three-strike test of 280 cells: an exposure also teaches the same answer along the row (half as much) and up and down the column within the group (30%), since people learn rules, not cells; and each repetition of a cell slows its forgetting (`forget / (1 + reps)`). Both are in `LEARNER` in `bots.ts`. The model is not calibrated against real people.
- `pacedBot(90)`: the book at 1.5 s per answer, skipping nothing: the design's pacing bot.
- `tests/sim/course.ts`: `simulateCourse(skill, { seed, lessonsPerDay, days, until, skipDay })`, `playLesson`, `chooseLesson`. It uses `useMemorySave` and the real `recordLesson`, `lessonState`, `nextLesson` and `reviewSpec`. **Policy:** once a day, Daily Review goes first if it is unlocked and at least a full review's worth of cells is due (the due count has reached the review's own target, 10 or more); otherwise the first available lesson; the Floor (30 rounds, then cash out) when the course is done.
- In the default `npm run test`: `tests/sim/playthrough.test.ts` (every lesson id by the book, 0 wrong, counted = target, every graded item at strength ≥ 1; the review with a real `reviewSpec`; determinism; idle and wrong bots) and `tests/sim/course.test.ts` (unlock order, streak across days and a day off, the save adding up, the learner). They take under 2 s together.
- Only under `npm run test:sim` (it sets `SIM=1`; the file's suite is `describe.skipIf(!process.env.SIM)`): `tests/sim/balance.test.ts`, the targets below. About 4 s. `BALANCE_TABLE=<file> npm run test:sim` writes the table.

### Balance: targets and numbers
Every target in "Bots and balance" passes, 10 seeds each (`balance0` … `balance9`).

| Target | Result |
|---|---|
| The book passes every test with 0 strikes; every lesson ends at its target | holds for every course lesson × 10 seeds |
| A 20-hand lesson takes 110–190 s with a 1.5 s player | **failed as built**, passes after a timing tune (below): means 111–174 s |
| `typical` passes `u1-test` within 3 attempts after one open and one peek, ≥ 7 of 10 | 10 of 10 (attempts: 1 1 1 1 2 1 1 1 1 1) |
| `novice` fails the first attempt, ≥ 5 of 10 | 9 of 10 (attempts: 2 2 4 3 1 2 5 4 4 4) |
| `typical`, three lessons a day, passes unit 8's test within 21 days | day 12 or 13 in every seed |
| ≥ 85% of hands of a 20-hand unit lesson start on a pool cell | 100% in every unit |
| Silent help does not guarantee a pass | a fresh novice at `u8-test` got help in at least 8 of 10 seeds and passed none |

**The one tune.** With the timings as designed, the book at 1.5 s per answer took 100 s for `u1-open` and 103 s for `u4-open` (the units where most hands are one decision), under the 110 s floor; the other units were inside it. The bot is what the design says, so the game was a little quick: a stand-only hand left 0.9 s to read its result. I slowed five waits in `src/content/timing.ts` (deal gap 0.18 → 0.2, hole reveal and dealer draws 0.35 → 0.4, settle 0.9 → 1.2, hand gap 0.3 → 0.5), about 0.6 s a hand. Every one of them is still skipped by a tap. Nothing else in `src/content/` was tuned.

**By lesson**, from 30 simulated days per student (three lessons a day, review first when due), 10 students per skill. Each cell is *sim seconds per lesson · share of answers right · share of attempts finished (attempts)*. Students arrive at later units with what they learned on the way, which is why `u8` is not harder than `u1` here.

| Lesson | novice | typical | expert |
|---|---|---|---|
| open | 147 s · 99% · 100% (110) | 129 s · 99% · 100% (110) | 103 s · 99% · 100% (110) |
| peek | 150 s · 92% · 100% (110) | 128 s · 96% · 100% (110) | 101 s · 99% · 100% (110) |
| test | 153 s · 94% · 53% (206) | 164 s · 98% · 94% (117) | 133 s · 100% · 100% (110) |
| review | 233 s · 96% · 100% (286) | 203 s · 99% · 100% (290) | 161 s · 100% · 100% (290) |
| floor | 216 s · 99% · 100% (188) | 191 s · 100% · 100% (273) | 155 s · 100% · 100% (280) |
| u1-open | 128 s · 99% · 100% (10) | 114 s · 98% · 100% (10) | 96 s · 98% · 100% (10) |
| u1-peek | 141 s · 85% · 100% (10) | 121 s · 88% · 100% (10) | 96 s · 98% · 100% (10) |
| u1-test | 102 s · 87% · 32% (31) | 135 s · 96% · 83% (12) | 116 s · 100% · 100% (10) |
| u4-open | 135 s · 97% · 100% (10) | 122 s · 99% · 100% (10) | 102 s · 98% · 100% (10) |
| u4-peek | 139 s · 93% · 100% (10) | 123 s · 97% · 100% (10) | 102 s · 100% · 100% (10) |
| u4-test | 160 s · 96% · 83% (12) | 153 s · 98% · 100% (10) | 125 s · 99% · 100% (10) |
| u8-open | 153 s · 99% · 100% (10) | 137 s · 100% · 100% (10) | 114 s · 99% · 100% (10) |
| u8-peek | 165 s · 96% · 100% (10) | 140 s · 100% · 100% (10) | 112 s · 100% · 100% (10) |
| u8-test | 270 s · 97% · 59% (17) | 276 s · 99% · 100% (10) | 226 s · 100% · 100% (10) |
| u10-open | 148 s · 98% · 100% (10) | 130 s · 99% · 100% (10) | 100 s · 99% · 100% (10) |
| u10-peek | 134 s · 93% · 100% (10) | 115 s · 94% · 100% (10) | 91 s · 97% · 100% (10) |
| u10-test | 145 s · 94% · 71% (14) | 142 s · 96% · 91% (11) | 113 s · 100% · 100% (10) |

| Measure | novice | typical | expert |
|---|---|---|---|
| Unit 8 test passed, 3 lessons a day | day 14–20 | day 12–13 | day 12–12 |
| Unit 11 test passed | day 18–25 | day 16–17 | day 16–16 |
| Cells mastered by day 30, of 280 | 192 (174–209) | 225 (213–236) | 235 (228–241) |

Hands that start on a cell of the lesson's pool (book bot, 10 seeds × 20 hands, open and peek alike): 100% in units 1 to 8. Counted the strict way (the first graded decision is exactly the cell the deal was stacked for), it is 100% in units 1–3 and 87–93% in units 4–8: the rest are hands with an ace up, where the insurance offer is graded before the cell.

Lesson length, the book at 1.5 s per answer, no wait skipped:

| 20-hand lesson, book at 1.5 s per answer | mean s | min | max |
|---|---|---|---|
| u1-open | 112 | 102 | 121 |
| u1-peek | 111 | 102 | 118 |
| u2-open | 128 | 121 | 135 |
| u2-peek | 128 | 121 | 134 |
| u3-open | 132 | 126 | 142 |
| u3-peek | 132 | 128 | 142 |
| u4-open | 117 | 111 | 130 |
| u4-peek | 117 | 113 | 130 |
| u5-open | 135 | 118 | 144 |
| u5-peek | 136 | 118 | 144 |
| u6-open | 174 | 157 | 186 |
| u6-peek | 172 | 155 | 186 |
| u7-open | 167 | 161 | 173 |
| u7-peek | 166 | 160 | 174 |
| u8-open | 135 | 124 | 144 |
| u8-peek | 139 | 122 | 155 |

Other things the numbers say: a test attempt is the long lesson (unit 8's 40 hands take about 4.5 minutes at this pace); Daily Review is about 3.5 minutes when the pile is full; a simulated novice needs about three tries at `u1-test` and most of two at `u8-test`.

### Decisions where the brief was open
- The pacing target is checked on the 10-seed mean of each 20-hand lesson (open and peek of units 1 to 8), with a looser bound on any single seed (95–205 s).
- "Starts on a pool cell" ignores an insurance offer that comes before the first play, unless the deal was stacked for the insurance item.
- The balance table comes from the course simulation, not from cold runs: a cold `u8-test` or `u10-test` by a bot that has learned nothing fails every time and says nothing about the lesson.
- `__game.hint()` returns `next` only when a press would really end a wait (dealer, settle, wrong feedback after its minimum).
- The autopilot leaves waits alone by default (`skip: false`) so filmed rounds keep their pace, and answers after 21 frames.
- The e2e smoke keeps its keyboard play and gains one test that plays the end of `u1-test` through `hint()` / `press()`.

### Verified
`npm run build`, `npm run test` (862 passed, 9 skipped: the balance suite), `npm run lint`, `E2E_PORT=5171 npm run e2e` (10 passed: 5 tests on two phone profiles) and `npm run test:sim` (69 passed).

### Not verified
- Nothing was heard: every run was muted. Nothing was seen on a real phone or by touch beyond the e2e taps.
- Motion was judged from stills: the stamp's fade, the hole-card flip, the popup's rise and the toast's wipe were each seen at one or two moments, not as animation.
- `tools/ads/capture.mjs`, `tools/ads/stills.mjs` and `tools/release/screenshots.mjs` were not run. The autopilot they load was run by itself in the browser; their clip and shot lists are still the scaffold's placeholders.
- The learner model is a guess at how people learn; the balance numbers are only as good as it is.
- RESTART from the pause menu and RESET PROGRESS were not clicked.

### Open follow-ups
- **T22:** replace the PWA icon and delete `icon_life` with it (`src/art/icons.sprites.ts`, `tools/sections/cards.ts`, `src/gfx/cards.test.ts`, `tools/pwa/icons.ts`).
- **T23:** the touch suite; `e2e/helpers.ts` now has `hint(page)` and `press(page, choice)`. A touch test of the Floor's CASH OUT with nothing answered (it should land on the course) would cover fix 5 end to end.
- **Stage 8 (ads):** `tools/ads/clips.mjs` and the `SHOTS` in `stills.mjs` / `screenshots.mjs` are placeholders; `LOGO_Y` in `stills.mjs` was computed, not checked against a frame.
- The virtual stick is still inside `InputManager`; removing it means rewriting `src/input/input.ts` and its tests.
- The neon ramps (`PINK`, `CYAN`, `VIOLET`…) stay in `palette.ts` for the particle ramps; nothing on screen uses them now.
- TAP TO CONTINUE (y 304) touches the bottom edge of a five-row mistake chart. It reads, but it is tight.
- On the walk-out, the WALKED OUT stamp (y 240) lies across the mistake chart's caption. The results list the missed cells, so nothing is lost.

### Human-judgment list (only the user can check these)
Carried from the earlier waves:
- How every sound and the three songs land: nobody has heard them.
- Whether the brushes read as brushes.
- Whether Vig's 83 lines are funny, and whether the scold stings without being mean.
- Vig's shrug and point poses.
- Stamps at 1× on a phone.
- Card slide and flip timing.
- Lesson length.
- Everything on a real phone.

Added by this ticket:
- **The new pace.** Settle 1.2 s and hand gap 0.5 s were set to meet a bot target, not by feel. If the table drags, these two are the ones to pull back (and the 110 s floor in the design is then the thing to change).
- **The ghost stamp.** Whether WRONG PLAY at 30% still reads as a stamp, and whether 0.6 s solid is long enough to sting.
- **The `d` underline** on soft 18: whether "double, else stand" is understood from a pink bar under the D.
- **Whether the tests are fair.** Three strikes over 25 hands (40 for the whole book) passes a simulated typical student first time from unit 4 on; real people may find unit 8 much harder than the model does.
- **The tag drill's last cards** at 1.5 s (1.0 s in the test): doable by thumb or not.
- **Whether a count check right after the settle** gives enough time to have counted the dealer's last cards.
- **Daily Review length**: 27 hands took the simulated typical student about 3.5 minutes.
