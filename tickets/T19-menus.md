# T19 — Menus and flow: title, course, results
Status: done
Wave: 3 · Depends on: T02, T07, T09, T13, T14 · Blocks: T21, T23

## Goal
Everything around a lesson: the title screen with Vig's greeting and the streak, the course path, the results screen, pause and settings, and the game scene wired to the save so that finishing a lesson is remembered and unlocks the next.

## Owns
`src/scenes/TitleScene.ts`, `CourseScene.ts`, `GameScene.ts`, `ResultsOverlay.ts`, `PauseOverlay.ts`, `SettingsOverlay.ts`, `BootScene.ts`, `flow.ts`; `src/ui/settings.ts`, `src/ui/results.ts`, `src/ui/ui.test.ts`; `src/meta/index.ts` and `src/meta/schema.ts` (only to delete the `// SHIM (T19 removes)` code and its tests); `e2e/smoke.spec.ts`, `e2e/helpers.ts`; `tools/sections/menus.ts` (add to it)

Everything else is read-only. This ticket's file (`tickets/T19-menus.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Menus and flow" (all), "The course", "Meta progression", "Lesson kinds" (XP), "Vig" (guilt lines). `docs/art-direction.md` → UI, Sprite list (chips, `icon_flame`, `icon_lock`). `docs/tech-stack.md` → Rules of the road (menus, saves), Dev hooks. `src/ui/menuScene.ts` and `src/ui/menu.ts` (the base class: items, focus, `later()`), the existing scenes, `src/meta` (T07: `recordLesson`, `lessonState`, `nextLesson`, `chipsEarned`, `daysMissed`, `currentStreak`, `getSave`), `src/game/srs` (T02: `reviewSpec`, `countDue`, `lessonPool`), `src/game/lesson` (`startRun`, `summarize`, `cashOut`, `LessonSummary`: signatures are final even though the director is being built in parallel), `src/game/vig` (T14: `drawVig`, `drawBubble`), `src/content/vig.ts` (`GUILT_LINES`, `VIG_LINES.pass`, `wrapLine`, `fillLine`), `src/content/course.ts`, `src/content/xp.ts`, `src/content/book.ts` (`itemName`), `src/ui/draw.ts` (T09). `tickets/WAVE3-NOTES.md`.

## Requirements
1. **GameScene.** Build the world with `memory: getSave().memory`, `today`, and for `review` a `spec` from `reviewSpec(save.memory, save.progress.lessons, today)`. On `runOver`: `recordLesson(summarize(w, e.victory), w.memory, today)` at once, then after the delay push the results overlay with `{ launch, summary, record, misses: w.lesson.misses.slice(), kind, unit }`. Add `quit()`: records `summarize(w, false)` (memory and XP kept, no completion) and goes to the course; and `cashOut()`: calls the lesson's `cashOut(w)` (the Floor). Remove `recordRun` use.
2. **Title.** The logo; Vig (`drawVig`, idle with a blink) at the left under it with a greeting bubble (`drawBubble`): a `GUILT_LINES` group chosen by `daysMissed(save, today)` (null → `fresh`, 0 → `today`, 1 → `yesterday`, 2–6 → `days` with `{n}`, 7+ → `week`), picked once per visit; the streak (`icon_flame` and the number, dim when 0) and the rank name with XP; buttons PLAY (→ course), THE BOOK, STATS, SETTINGS. `playSong('theme')`.
3. **Course.** A vertically scrolling list in a `MenuScene`: first DAILY REVIEW (shown once `lessonState(save, 'review')` is `available`) with `N DUE` from `countDue` over the review spec's pool; then one card per unit (228×52): `UNIT 3`, the title, the chip (`chip_uN` frame 0 earned, 1 not), and three lesson buttons OPEN / PEEK / TEST (unit 12: one button, PLAY) drawn by state: `done` (brass tick), `available` (bright), `locked` (dim with `icon_lock`). Every lesson button is a menu item with id = the lesson id (the e2e test taps them by id). Focus starts on `nextLesson(save)` and the list scrolls so the focused item is in view; dragging the list scrolls it (track pointer down / move / up yourself; a press that moves under 6 px is a tap). Activating an available or done lesson → `flow.launch({ lessonId })`; a locked one plays `ui_back` and shakes the card. A BACK item, and the pause key, return to the title.
4. **Results.** Title by outcome: `LESSON DONE`, `PASSED` (a completed test), `WALKED OUT`, `CASHED OUT` (the Floor). Then accuracy (`right / decisions` as a percentage, plus count checks when there were any), XP counting up with the bonus shown separately (`+20 DONE`, `+50 PASSED`, `+30 FLAWLESS`, `+10 FIRST TODAY`), `N CELLS MOVED UP`, the streak (with a flame, and `+1` when it grew), a rank-up line when the rank changed, the chip when one was earned, up to six misses as `HARD 16 VS 10: HIT` (`itemName` and the correct action), and one closing line from Vig (`VIG_LINES.pass` for a pass, a `scold` line without placeholders for a walk-out). Buttons CONTINUE (→ course) and RETRY (relaunch). If it does not fit 400 px, drop misses first.
5. **Pause.** RESUME, RESTART, SETTINGS, QUIT. In the Floor QUIT is CASH OUT: it calls `GameScene.cashOut()` and closes the overlay so the results appear. Elsewhere QUIT calls `GameScene.quit()`.
6. **Settings.** Remove the stick row and anything else about the stick from `src/ui/settings.ts` and the overlay. Keep music, sound, haptics, privacy policy, reset progress (which must wipe memory, progress, streak and stats and keep settings: check what T07's `resetSave` does and adjust the call if needed).
7. **Boot and flow.** `?lesson=` and `?sandbox` already launch a lesson. Results and pause return to the course, not the title. Keep every `flow` function that exists; add what you need.
8. Delete the T07 shims (`recordRun`, `RunResult`, any mirrored `highScore`) and their tests once nothing uses them.
9. **e2e.** Update `e2e/smoke.spec.ts` only as far as navigation changed: title → PLAY → `CourseScene` → tap `u1-open` → `GameScene`; pause and resume; `?lesson=u1-peek&t=19` still boots into the lesson. Leave the parts that depend on how a hand is played marked `// T23` and as they are: the director lands in the same wave and the coordinator reconciles the test after merging.
10. Add the title, course (for the `fresh`, `mid` and `all` debug saves) and results (pass, walk-out, with misses) to `tools/sections/menus.ts`.

## Tests
`src/ui/ui.test.ts` and scene-level unit tests where logic is pure (export small pure helpers rather than testing through canvas): the greeting group for each `daysMissed`; the course's item list for `fresh` (only `u1-open` available), `mid` and `all`; results lines for a pass with every bonus, a walk-out, a cash-out; settings has no stick row.

## Acceptance criteria
- [x] With `?save=fresh`: PLAY opens the course with only OPEN of unit 1 available; with `?save=mid` unit 4's PEEK is focused and DAILY REVIEW shows a due count; with `?save=all` every chip is earned (port 5119; say what you saw)
- [x] Finishing the stub lesson (`?lesson=u1-open&t=19`, tap the felt) shows results and CONTINUE returns to the course with `u1-peek` now available (the save was written)
- [x] `npm run e2e` passes with `E2E_PORT=5169` against the stub director
- [x] build, test, lint pass; committed

## Out of scope
The Book and Stats screens: T20 (their stubs and `flow.book()`, `flow.stats()` exist: just link to them). The lesson itself: T18.

## Contracts touched
`GameSceneData` and `ResultsData` change shape (scenes only). Removes the T07 shims.

## Ports
Dev server `5119` (`npm run dev -- --port 5119`), always with `?mute` on the URL. E2E: `E2E_PORT=5169 npm run e2e`.

## Contract changes
- `GameSceneData` is unchanged; `ResultsData` (`src/scenes/flow.ts`) is now `{ launch, summary, record, misses, kind, unit }` (scenes only, as the ticket said).
- Removed the T07 shims: `recordRun`, `RunResult` (`src/meta/index.ts`) and `Progress.highScore` (`src/meta/schema.ts`), with their tests. Outside Owns, only to drop the shim: one line each in `src/meta/schema.test.ts`, `save.test.ts`, `progress.test.ts`, and the shim test in `index.test.ts` (the listener test there now changes a setting instead of calling `recordRun`). A stored save that still has `highScore` loads as before: the field is dropped.
- `docs/tech-stack.md`: one word, the "Saves" rule names `recordLesson` instead of `recordRun`.
- Menu item ids, which e2e and the capture tools tap: results is `continue` / `retry` (was `menu` / `retry`); title is `play`, `book`, `stats`, `settings`; the course is the lesson ids plus `review` and `back`.
- No change to `src/sim`, `src/engine/events.ts`, `src/game/*`, the dev hooks or the module list.

## Notes
**API for later tickets**
- `GameScene`: `quit()` (banks the unfinished lesson, goes to the course), `restart()` (banks it, deals the same lesson again), `cashOut()` (the lesson's `cashOut(w)`; the results follow by themselves), `endless` (true on the Floor). At `runOver` it calls `recordLesson(summarize(w, e.victory), w.memory, today)` at once and pushes the results after `TIMING.overVictory` / `overWalkedOut`. A lesson is recorded at most once.
- `flow.today()` (exported from `src/scenes/flow.ts` as `today`): the day number every screen uses, `dayNumber() + flags.day`.
- `src/ui/results.ts`: `resultsModel(input, pick)` → `ResultsModel` (title, accuracy, bonuses, misses, Vig's line), `outcomeOf`, `bonusLines`, `closingLines`, `missesThatFit`, `ResultsInput`. Pure.
- `src/scenes/CourseScene.ts`: `courseCards(save, today)`, `courseItems(save, today)`, `courseNav`, `scrollToShow`. `src/scenes/TitleScene.ts`: `greetingKind(days)`, `greeting(days, pick)`, `rankLine(xp)`. `src/scenes/PauseOverlay.ts`: `pauseLabel(id, endless)`. `src/ui/settings.ts`: `SETTINGS_ROWS`.
- `TitleScene.enter({ save, today })` and `CourseScene.enter({ save, today })` draw a given save instead of the player's. The gallery uses this; the game never passes it.
- In the course, a lesson button's menu item is cut to the part of it inside the list window, and one scrolled wholly out sits at x −1000. `__scene.items()` therefore gives a tappable centre only for buttons on screen: a tool that wants a lesson further down should call `__scene.flow.launch({ lessonId })`.

**Decisions where the brief was open**
- **RESTART records too.** The design says quitting keeps memory changes; restarting from pause leaves the lesson just the same, so it banks memory and XP (no completion) before dealing again.
- **Course opens as near the top as still shows the next lesson**, not centred on it, so DAILY REVIEW stays in sight for a player in the first units. Keyboard focus moves by card (up / down change card and keep the column, left / right stay in the card, BACK is the row after the Floor) and the list scrolls only as far as needed. A drag coasts briefly after the finger lifts. There is no mouse-wheel scrolling.
- **Lesson button looks:** available is the cream (`hit`) tone, done is wood with a small brass tick, locked is 50% wood with `icon_lock` (and the cursor is drawn by the scene when it has keyboard focus, since a disabled button draws none). DAILY REVIEW is one cream button with `N DUE` on its right. A unit with nothing open has its number and title dimmed.
- **Results bonuses are derived, then checked.** `LessonRecord` only has the bonus total, so `bonusLines` splits it by the same rules as `applyLesson` using the `XP` table, and if the parts ever fail to add up to `record.bonus` it shows one `+N BONUS` line instead. A cleaner fix is for `LessonRecord` to carry the parts (follow-up).
- **Vig's closing line:** a passed test picks from `VIG_LINES.pass`; a lesson that was not a test, and a cash-out, pick only from the `pass` lines that mention neither passing nor a chip (three of the six); a walk-out picks from the `scold` lines with no placeholders. His bubble in the results panel wraps at 26 characters (not 29) because he stands inside the panel.
- **Fifth outcome.** `outcomeOf` has `left` → `LESSON OVER` for a lesson that ended neither finished nor walked out. Nothing reaches the results that way today (QUIT goes straight to the course); it is there so a future caller can't get a wrong title.
- **The tag drill has no decisions**, so its results show no accuracy row unless the director counts tags as decisions (T18's call).
- **Settings:** the stick row was already gone (T07). Added `SETTINGS_ROWS` so the row list is testable; the SFX slider is labelled SOUND, as the design names it. `resetSave()` already keeps settings, so the overlay just calls it (the old code saved and re-applied them by hand). The reset warning now says what is erased.
- **Neon is gone from my scenes:** no `CYAN`, `PINK`, `VIOLET` or `VOID`, and no `BANDS_CYAN` / `BANDS_PINK` (`tools/sections/menus.ts` included). The shim tables in `src/ui/draw.ts` are left in place as the wave notes ask.
- **Title:** PLAY is the brass (`split`) tone. The greeting is picked once per visit with `Math.random` (presentation), typed out once and then left up; it is picked again only if the save changes under the screen (RESET PROGRESS from the title). The flame is dim and still at a streak of 0.
- Boot needed no change: `?lesson=`, `?sandbox` and `?t=` already launch.

**Verified**
- `npm run build`, `npm run test` (746 tests), `npm run lint`, and `E2E_PORT=5169 npm run e2e` (8 passed: 4 tests on two phone profiles), against the stub director.
- Looked at Playwright screenshots (no interactive browser tool) of the dev server on 5119 at 390×700, touch, always with `?mute`:
  - `?save=fresh`: title with Vig behind his counter saying a first-time line, dim flame, "0 DAY STREAK", "TOURIST 0 XP", four buttons. Course: no Daily Review, unit 1 OPEN cream and focused, every other button dim with a lock, every chip grey.
  - `?save=mid`: course opens with DAILY REVIEW "27 DUE" on top, units 1–3 ticked with coloured chips, unit 4 OPEN ticked, PEEK cream and focused with the cursor, TEST and everything after locked. With `&day=4` the title says "IT'S BEEN 5 DAYS…" and the streak reads 0.
  - `?save=all`: course opens at the bottom on THE FLOOR's PLAY, every lesson ticked, all twelve chips in colour.
  - `?save=fresh&lesson=u1-open&t=19`, one tap on the felt: LESSON DONE with XP +0 (the stub earns none), "+20 DONE", "+10 FIRST TODAY", "1 DAY STREAK +1", Vig and a closing line, CONTINUE and RETRY. CONTINUE → course with unit 1 OPEN ticked and PEEK cream. Tapping the locked TEST shook the card and stayed on the course; tapping PEEK started `u1-peek`.
  - Pause (RESUME, RESTART, SETTINGS, QUIT), settings (MUSIC, SOUND, HAPTICS, PRIVACY POLICY, RESET PROGRESS, DONE: no stick row), the red RESET? box, QUIT → course. On the Floor (`?sandbox`) the pause menu says CASH OUT and it led to CASHED OUT results.
  - A touch drag up the list scrolled it to the bottom without starting a lesson; 14 presses of ArrowDown walked focus to BACK with the list following; Esc returned to the title; THE BOOK and STATS open T20's stubs and come back.
  - Gallery (`tools/gallery.html`, Menus): two titles, three courses, settings, and four results (passed with every bonus, rank up and chip; lesson done with six misses; walked out in red with three misses; cashed out with count checks).
  - No console errors in any of it.

**Not verified**
- Anything with the real director (T18 lands in the same wave): results with real XP, misses, strikes and a real walk-out were seen only in the gallery and in unit tests, from made-up summaries. Daily Review was not launched in the browser (the `spec` from `reviewSpec` is passed to `createGame`; the stub ignores the pool).
- The cursor on a keyboard-focused locked lesson button was added after the last screenshots and not looked at.
- RESTART and RESET PROGRESS → YES, RESET were not clicked in the browser this time (RESTART is covered by reading the code; `resetSave` by T07's test).
- A 400-px-high buffer with the longest possible results panel (every row and six misses) was computed, about 290 px, not screenshotted. Nothing on a real phone. Sounds were muted throughout.

**Follow-ups**
- T21 / coordinator: `e2e/smoke.spec.ts` now goes title → course → `u1-open`, and has a fourth test (finish `u1-open`, CONTINUE, tap `u1-peek`). The three places that depend on the stub (a tap on the felt counts a hand) are marked `// T23`.
- T21: `tools/ads/stills.mjs` has a comment and probably a constant that assume the title's logo starts 16% down the screen. It now starts at `30 + 0.3 × (h − 400)` px. Not mine to edit; check the stills.
- T21: `SCAFFOLD_ACCENTS` / `SCAFFOLD_TEXT` in `src/ui/draw.ts` and the `BANDS_GOLD` / `BANDS_CYAN` / `BANDS_PINK` aliases can go once T20's scenes don't use them (`src/ui/ui.test.ts` still lists the aliases in one test).
- T07 owner / T21: let `LessonRecord` carry the bonus parts so `bonusLines` need not re-derive them.
- T18: the results screen expects `lesson.misses` to hold unique misses oldest first (it shows the first six), `summary.promoted` for "CELLS MOVED UP", and plays no sound of its own (`lesson_done`, `perfect`, `walked_out` are the director's and juice's).
- The pause menu on the Floor ends a run that may have zero answers as a finished lesson (+20, and the streak moves): that is `applyLesson`'s rule for `completed`. If cashing out with nothing played should earn nothing, decide it in `cashOut` or `applyLesson`.
