# Notes for wave 3

Waves 1 and 2 are merged: `tickets/WAVE2-NOTES.md` still applies (what wave 1 exports, how to look at your work with a Playwright screenshot). Each ticket's Notes section has the detail. **The scratch directory is shared between agents: put your scripts and screenshots in a subfolder named after your ticket.**

## The table (T10) — for T18
- `newShoe(w, burn = 0)`, `requestDeal(w, plan = FAIR_DEAL)`, `abandonRound(w)`. `newShoe` does not check the phase: call it only while the table is idle.
- A reshuffle inside `requestDeal` always burns 0. For unit 11, check `table.shuffleDue` at `roundOver` and call `newShoe(w, burn)` yourself before the next deal.
- `roundOver` fires with the table already `idle`: calling `requestDeal` from the listener is safe. A counted hand is `roundOver.graded > 0`. Insurance is graded on hand 0 and counts in `graded` and `wrong`.
- During `decisionGraded` the phase is still `player` and the action has not been applied. During `feedback`, `table.item` is −1 and `table.last` holds the grade.
- `abandonRound` leaves the cards on the felt (so the walk-out has something to light) and goes to `idle`. On a walk-out, don't call it: set `w.phase = 'over'` and the table freezes.
- The table emits `sfx correct` / `wrong` and the result sounds itself. Don't emit them again.

## Count checks (T11) — for T18
- `openPrompt(w, req)` reads the answer at open time: open a count check only when the round's cards are all out (at `roundOver`).
- Put XP, strikes and Vig's count line on `promptAnswered`; start the next deal or tag on `promptClosed`. If a strike ends the lesson inside `promptAnswered`, `promptClosed` never comes.
- The director's system runs before `count`: an `optN` already in `w.input.choice` on the tick a prompt opens would answer it. Open prompts from event listeners or after the choice is consumed.
- `w.prompt.options` is one array rewritten in place.

## The scheduler (T02) — for T18
- **Daily Review:** `lessonPool` returns every cell of the review spec's rows, seen or not. Filter the pool to `memory.strength[item] >= 1` before drawing (fall back to the whole pool if that leaves nothing): the review never teaches new cells.
- `ranksForItem` returns null when the shoe can't make the cell: draw another item once, then deal fair.
- `rowOf` puts a two-card 21 in the `S20` row; a natural never reaches a decision, so only bots and tests need to skip it.

## Views that listen (T12, T14, T15, T16, T17) — for T18
- **Vig** emits `sfx caw` himself on `scold`, `scoldWon` and `out`. The director must not emit `caw`.
- `vigSays` payloads: scolds carry `item`, `chosen`, `correct`; `count` and `burn` carry `n`.
- **HUD:** emit `runStarted` after setting `lesson.counted`; `lessonProgress` after writing `counted`; `lifeLost { livesLeft }` after the decrement.
- **Book panel:** emit `bookToggled` whenever `lesson.bookOpen` changes.
- **Juice** emits the haptics, the shake and the mastered toast from `decisionGraded`, `itemGraded`, `walkedOut` and `runOver`. Don't duplicate them.

## Menus (T09, T13, T14) — for T19 and T20
- `drawButton(r, item, text, { tone, disabled })`, `drawPanel`, `drawBackdrop(r, t)`; keep content below y 8 (the rail). Leave 7 px to the left of a focusable button for the cursor.
- T09 left two shim tables in `src/ui/draw.ts` (`SCAFFOLD_ACCENTS`, `SCAFFOLD_TEXT`) that translate the scaffold's neon colours passed by the old scenes. **T19:** stop passing `CYAN`, `PINK`, `VIOLET`, `VOID` from the scenes you own (the title's version text is still purple). Leave the tables in place: T20's scenes and the coordinator will remove them when nothing uses them.
- `logoWidth` is exported from `src/ui/logo.ts`.
- Vig for the title: `drawVig(r, pose, frame, x, y)`, `drawBubble(r, lines, x, y, w, h, chars?, tailY?)`, and the timing helpers `typedChars`, `bubbleTime` from `src/game/vig`.
- Save (T07): `recordLesson(summary, memory, today)` returns a `LessonRecord` (XP, bonuses, `streakGrew`, `chipEarned`…); `resetSave()` already keeps settings; `checkAccuracy` exists for Stats; `COURSE_LESSON_IDS`, `TEST_UNIT_IDS`. T07 already removed the stick slider row and `setInputSettingsProvider`; the settings menu still has a scaffold STICK row to remove (T19).
- `src/ui/ui.test.ts` is shared by T19 and has many suites now: add to it, don't rewrite it. T20's tests go in its own file.
- `e2e/smoke.spec.ts` is T19's this wave. T18 must not edit it; the coordinator reconciles it after the merge.
