# T19 — Menus and flow: title, course, results
Status: todo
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
- [ ] With `?save=fresh`: PLAY opens the course with only OPEN of unit 1 available; with `?save=mid` unit 4's PEEK is focused and DAILY REVIEW shows a due count; with `?save=all` every chip is earned (port 5119; say what you saw)
- [ ] Finishing the stub lesson (`?lesson=u1-open&t=19`, tap the felt) shows results and CONTINUE returns to the course with `u1-peek` now available (the save was written)
- [ ] `npm run e2e` passes with `E2E_PORT=5169` against the stub director
- [ ] build, test, lint pass; committed

## Out of scope
The Book and Stats screens: T20 (their stubs and `flow.book()`, `flow.stats()` exist: just link to them). The lesson itself: T18.

## Contracts touched
`GameSceneData` and `ResultsData` change shape (scenes only). Removes the T07 shims.

## Ports
Dev server `5119` (`npm run dev -- --port 5119`), always with `?mute` on the URL. E2E: `E2E_PORT=5169 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
