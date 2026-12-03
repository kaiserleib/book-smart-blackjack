# T07 — Save data: memory, progress, streak
Status: done
Wave: 1 · Depends on: T00 · Blocks: T19, T20, T21

## Goal
The save holds what the design says it holds, and `src/meta` exposes the functions the menus and the game scene need: record a lesson, read lesson states, streak and rank.

## Owns
`src/meta/**` (not `day.ts`), `src/ui/debugSaves.ts`, `src/ui/ui.test.ts` (only its `debugSave` assertions)

Everything else is read-only. This ticket's file (`tickets/T07-save.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Meta progression", "The course" (unlock rules), "Lesson kinds" (XP bonuses: lesson finished, test passed, flawless, first of the day are added here at record time). `src/meta/schema.ts`, `src/meta/index.ts`, `src/meta/save.ts` and their tests (the pattern: plain data, every field normalized on load, unknown fields dropped). `src/game/lesson/index.ts` (`LessonSummary`: this is what a finished lesson hands you; import the type from there). `src/sim/types.ts` (`Memory`), `src/sim/world.ts` (`createMemory`, `copyMemory`), `src/content/course.ts`, `src/content/xp.ts`, `src/content/book.ts` (`ITEM_COUNT`).

## Requirements
1. `SaveData` becomes: `version`, `settings` (`musicVolume`, `sfxVolume`, `haptics`; drop the stick fields from the type, defaults and normalizer, and ignore them if present in an old save), `memory: Memory` (four arrays of length `ITEM_COUNT`, strength clamped 0–5, others non-negative integers), `progress: { lessons: string[]; tests: string[]; xp: number; floorBest: number }` (lesson ids finished; unit ids whose test is passed; unknown ids dropped, duplicates removed), `streak: { current: number; best: number; lastDay: number }`, `stats: { lessons: number; decisions: number; right: number; checks: number; checksRight: number }`. Bump `SAVE_VERSION` to 2.
2. If `src/input/settings.ts` or `src/ui/settings.ts` stop compiling because the stick fields are gone, make the smallest change that keeps them building (for example give the input settings provider fixed defaults) and list it under Contract changes. Removing the settings rows from the menu is T19's.
3. `recordLesson(summary: LessonSummary, memory: Memory, today: number): LessonRecord` in `src/meta/index.ts`: stores `memory` (a copy) always; adds `summary.xp` plus bonuses; if `summary.completed`: adds the lesson id to `progress.lessons`, and for a test (`LESSONS[id].kind === 'test'`) the unit id to `progress.tests`; updates the streak per the design (only when `completed`); updates `floorBest` from `summary.bestStreak` for the Floor; adds to stats. Bonuses: `XP.lessonDone` when completed; `XP.testPassed` when a completed test; `XP.flawless` when completed with `decisions > 0` and `right === decisions` and `checksRight === checks`; `XP.firstOfDay` when completed and `streak.lastDay !== today` before the update. Returns `{ xp, bonus, totalXp, rankBefore, rankAfter, streak, streakGrew, firstTimeDone, chipEarned: string | null }` (`chipEarned` is the unit id when this record passed a test for the first time, or `'u12'` the first time `floorBest` reaches `FLOOR_CHIP_STREAK`). Saves immediately (`store.set`), as `recordRun` does.
4. Pure helpers in a new `src/meta/progress.ts`, exported from `src/meta/index.ts`:
   - `lessonState(save, lessonId): 'locked' | 'available' | 'done'`: per "The course": unit 1 is open; a unit opens when the previous unit's test is passed; inside a unit lessons open in order; `floor` opens when `u11` is passed; `review` is available once `u1-test` is passed and is never `done`.
   - `nextLesson(save): string`: the first `available` lesson in course order (the Floor once everything is done).
   - `chipsEarned(save): string[]`: unit ids.
   - `daysMissed(save, today): number | null`: null for a new player (no lessons), else `today - streak.lastDay`.
   - `currentStreak(save, today): number`: 0 if the last lesson was before yesterday.
   - `accuracy(save): number` 0..1.
5. Keep `recordRun`, `RunResult` and `progress.highScore`-style call sites compiling until T19 replaces them: leave `recordRun(score)` in place as a deprecated shim that adds `score` to `progress.xp` and returns `{ score, best: xp, prevBest, newBest: false }`, and keep whatever `TitleScene` and `ResultsOverlay` read working (a getter-free plain field is fine, for example keep `progress.highScore` mirrored from `xp`). Mark each shim `// SHIM (T19 removes)`.
6. `src/ui/debugSaves.ts`: `fresh` is a new player. `all` is a player who has finished every lesson, passed every test, every item at strength 5 due far in the future, 23,000 XP, a 12-day streak with `lastDay` = today (take `today` as an optional second argument defaulting to `dayNumber()`), `floorBest` 64. Add `mid`: units 1–3 done, unit 4's open lesson done, strengths spread 0–4 across those rows with about 30 cells due today, 1,400 XP, a 3-day streak last played yesterday. Add `'mid'` to `DebugSaveId` in `src/debug/flags.ts` and to its parser (a one-line change outside Owns; list it under Contract changes).

## Tests
Rewrite `src/meta/schema.test.ts`, `index.test.ts` and `save.test.ts` for the new shape, keeping the behaviors they prove (round trip, repair of bad fields, corrupt JSON, newer version kept, debounce). New tests: a v1 save loads as a new player with settings kept; every branch of `recordLesson` (failed test: memory and XP kept, no completion, no streak; first lesson of the day; streak continues, breaks, same day; flawless; chip earned once only); `lessonState` across the whole course for `fresh`, `mid`, `all`.

## Acceptance criteria
- [x] A v1 save from the scaffold loads without throwing and keeps volumes
- [x] `debugSave('all')` makes every lesson `done` and `debugSave('mid')` makes `u4-peek` the next lesson (tests)
- [x] The app still boots and plays the stub lesson (`npm run e2e` passes with `E2E_PORT=5157`)
- [x] build, test, lint pass; committed

## Out of scope
Menus that show any of this: T19, T20. Calling `recordLesson` from the game scene: T19.

## Contracts touched
Reads `sim/types.ts`, `sim/world.ts`. `DebugSaveId` gains `'mid'`.

## Ports
Dev server `5107` (`npm run dev -- --port 5107`), always with `?mute` on the URL. E2E: `E2E_PORT=5157 npm run e2e`.

## Contract changes
- `src/debug/flags.ts`: `DebugSaveId` gains `'mid'`, and the parser accepts `?save=mid` (as the ticket asks).
- `docs/tech-stack.md`: the `?save=` row of the dev-flags table now lists `mid` (one line).
- `src/main.ts`: removed `setInputSettingsProvider(getSettings)` and its import. `Settings` no longer has the stick fields, so the input module keeps its own fixed defaults (`DEFAULT_INPUT_SETTINGS`). `src/input/**` is untouched.
- `src/ui/settings.ts`: `SliderKey` and `SLIDERS` lose `stickOpacity` (it indexed `Settings`, so it no longer compiled).
- `src/scenes/SettingsOverlay.ts`: removed the one line `add('stickOpacity', 'slider')`. Without its slider definition the row would have been a dead button and the panel one row too short. T19 still owns the rest of that screen.
- `resetSave()` now keeps settings (design: "RESET PROGRESS erases everything except settings"). It used to wipe them too.
- `SaveData` itself: `progress.highScore` and `recordRun` / `RunResult` survive only as shims (below); `stats.runs` and the stick settings are gone.

## Notes
**API for T19 / T20 / T21** (all from `src/meta`):
- `recordLesson(summary, memory, today): LessonRecord`. Call it once at `runOver` (and on a quit from pause, with `completed: false`), with `world.memory` and the world's `today`. It copies the memory, so the world can keep running. `LessonRecord` = `{ xp, bonus, totalXp, rankBefore, rankAfter, streak, streakGrew, firstTimeDone, chipEarned }`. `xp` is `summary.xp` as banked, `bonus` is what was added on top, `totalXp = old + xp + bonus`. `rankBefore` / `rankAfter` are indexes into `RANKS`. `streak` is the streak as it stands today after the lesson.
- `applyLesson(save, summary, memory, today): { save, record }` is the pure function underneath, for tests and bots that don't want the store.
- `lessonState(save, id)`, `nextLesson(save)`, `chipsEarned(save)`, `daysMissed(save, today)`, `currentStreak(save, today)`, `accuracy(save)`, plus `checkAccuracy(save)` (count checks, for the Stats screen).
- `COURSE_LESSON_IDS` (the 34 lessons that can be finished, course order, Floor last, no `review`) and `TEST_UNIT_IDS` (`u1`..`u11`).
- `normalizeMemory(v)`: a valid independent `Memory` from anything.
- `getSave().memory` is the saved memory. Treat it as read-only; `createWorld({ memory })` already copies it.
- `debugSave(id, today = dayNumber())`. `BootScene` calls it without `today`, so `?save=mid&day=3` shows a broken streak and a pile of due cells, which is what `?day=` is for.

**Decisions where the brief was open**
- `progress.lessons` and `progress.tests` are kept in course order, and normalizing keeps them in step: a finished `uN-test` implies `uN` is passed and the other way round. This guarantees `nextLesson` always finds an available lesson in a repaired save.
- `review` is never stored in `progress.lessons`; a finished review still counts for the streak, the bonuses and `stats.lessons`. The Floor is stored as `floor` when cashed out, so it reads `done`.
- `stats.lessons` counts completed lessons only (replays included). Decisions and checks are added for every recorded lesson, finished or not.
- `floorBest` updates for any recorded Floor run, completed or not, so the chip can't be lost to a quit.
- `streakGrew` is true for the first finished lesson of a day (the streak went up, or restarted at 1 after a break). `firstTimeDone` is always false for the review.
- `daysMissed` is null while `stats.lessons === 0`, and never negative (a clock set back reads as 0). `currentStreak` is 0 only when `lastDay < today - 1`.
- A v1 save needs no migration code: v1's `progress.highScore` and `stats.runs` are simply not read, so it loads as a new player with volumes and haptics kept (tested in `schema.test.ts` and through `SaveStore` in `save.test.ts`).
- Summary numbers are repaired at record time (NaN, negatives, `right > decisions`).
- `mid`: 180 cells on the rows of units 1 to 4; strengths 0/1/2/3/4 on 131/22/41/44/43 items (the 131 includes the 100 cells of unmet rows and insurance); 27 due today. Unit 4's rows are only 0 or 1, since only its open lesson is done. `all`: due `today + 60`, stats invented to look plausible.

**Shims, each marked `// SHIM (T19 removes)`**: `progress.highScore` (mirrors `xp`, written by the normalizer, read by `TitleScene`), `RunResult`, `recordRun(score)` (adds the score to XP, touches nothing else). Until T19 calls `recordLesson`, playing the stub lesson only banks XP.

**Not verified**
- Nothing was looked at in a browser by eye: this ticket draws nothing. The settings overlay with the stick row removed is covered only by build and unit tests, and the e2e smoke does not open it.
- `src/ui/ui.test.ts` compares `debugSave()` against `dayNumber()`, so it could fail if run across local midnight.

**Follow-ups**
- T19: replace `recordRun` with `recordLesson`, delete the shims, and remove what is left of the stick (the `src/input` settings provider is now unused by the app).
- T19: the settings overlay's reset note may want to say settings are kept.
- T23: `src/debug/flags.test.ts` has no case for `?save=mid` (not mine to edit).
