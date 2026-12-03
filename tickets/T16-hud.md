# T16 — HUD: progress, strikes, pause
Status: done
Wave: 2 · Depends on: T03 · Blocks: T21

## Goal
The top row during a lesson: a progress bar that fills hand by hand, three strike pips in a test, and the pause button; the rail and felt in the bands on tall phones.

## Owns
`src/game/hud/**`

Everything else is read-only. This ticket's file (`tickets/T16-hud.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Scoring", "Strikes", "What is on the table" (the Top row), "Counting" → the Floor. `docs/art-direction.md` → UI (HUD paragraph), Sprite list (`icon_strike`, `icon_pause`). `src/game/hud/index.ts` and `layout.ts` (keep every export: `hudModule`, `hudLayout`, `hudPauseHit`, `setHudViewport`, `computeHudLayout`, `NumberText`, the `HudLayout` fields `main.ts`, `GameScene` and `debug/overlay.ts` read), `src/game/hud/hud.test.ts`, `src/engine/display.ts` (bands), `src/sim/types.ts` (`Lesson`), `src/engine/events.ts` (`lessonProgress`, `lifeLost`). `tickets/WAVE2-NOTES.md`.

## Requirements
1. Replace the score and lives drawing. Top row (buffer coordinates, as now): the progress bar from x 6 to x 170, 7 px tall: `FELT.outline` track, `BRASS.base` fill with a `BRASS.light` top pixel, 1 px `BRASS.dark` frame. Fill = `lesson.counted / lesson.spec.target`, eased toward its value over 0.3 s, with a 0.15 s `BRASS.hot` flash on the newly filled part when `lessonProgress` arrives.
2. The Floor (`target === 0`): instead of the bar, `STREAK 12` and `BEST 30` in the `ui` font (`lesson.streak`, `lesson.bestStreak`), formatted through `NumberText` so steady frames don't allocate.
3. Strikes: only when `lesson.maxStrikes > 0`, three `icon_strike` pips at x 180, 192, 204; pip `i` is filled (frame 1) when `i < maxStrikes - run.lives`. A pip flashes white for 0.2 s when it fills (`lifeLost`).
4. `icon_pause` where it is now, with the same hit area (`hudPauseHit` and `__game.pause()` must keep working).
5. Bands: the top band is `WOOD.dark` with a 1 px `BRASS.base` line on its lower edge; the bottom band is `FELT.outline`. When there is a bottom band, the lesson's name is centred in it in the `small` font: `UNIT 1 · STAND OR HIT · OPEN BOOK` (kind names: `OPEN BOOK`, `PEEK`, `PIT BOSS TEST`; `DAILY REVIEW`; `THE FLOOR`).
6. Presentation state (eased fill, flash timers) in a `WeakMap<World, …>` fed by events subscribed in `init`. Never write the world. No allocation per frame.

## Tests
Update `src/game/hud/hud.test.ts`: layout tests stay; new tests with a fake renderer: the bar's fill width at 0, half and full; no bar and a streak text on the Floor; three pips only in a test and the right number filled; the pause sprite is drawn at `pauseIcon`.

## Acceptance criteria
- [x] `/?mute&lesson=u1-open` shows the bar filling as the felt is tapped (stub director); `lesson=u1-test` shows three empty pips; `lesson=floor` shows the streak; `&h=520` shows the bands with the lesson's name (port 5116)
- [x] `npm run e2e` passes with `E2E_PORT=5166` (the pause button still works)
- [x] build, test, lint pass; committed

## Out of scope
XP popups: the generic fx. The stamp and other effects: T17.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned.

## Ports
Dev server `5116` (`npm run dev -- --port 5116`), always with `?mute` on the URL. E2E: `E2E_PORT=5166 npm run e2e`.

## Contract changes
- No contract file changed.
- **New file outside Owns:** `tools/sections/hud.ts`, the gallery section ("HUD"), as `WAVE2-NOTES.md` asks. Nothing existing was edited.
- **Removed export:** `formatHudScore` (the scaffold's six-digit score formatter). Nothing outside `src/game/hud` imported it. `formatStreak` and `formatBest` replace it.
- `hudModule` now has `init` and one system (`hud`). The system only moves the HUD's own timers; it does not touch the world.

## Notes
**API.** `src/game/hud/index.ts` exports, unchanged: `hudModule`, `hudLayout`, `hudPauseHit`, `setHudViewport`, `computeHudLayout`, `NumberText`, the `HudLayout` and `HudViewport` types. `layout.ts` is untouched, so the pause icon, its hit area and `__game.pause()` are exactly where they were. New: `lessonNameParts(spec)` (`['UNIT 1', 'STAND OR HIT', 'OPEN BOOK']`, or one part for Daily Review and the Floor), which the pause or results screens can reuse; `formatStreak`, `formatBest`; the constants `BAR_X`, `BAR_RIGHT`, `BAR_H`, `PIP_X`, `FILL_EASE`, `FILL_FLASH`, `PIP_FLASH`. The layer is still `hud` at z 100.

**What the director (T18) must do for the HUD to look right.** Emit `lessonProgress` after writing `lesson.counted` (the flash starts from the fill on screen when the event arrives). Emit `lifeLost` with `livesLeft` equal to `run.lives` after the decrement: the pip that flashes is `maxStrikes - livesLeft - 1`. Emit `runStarted` after setting `counted`: the bar snaps to that value instead of sweeping up to it (`?t=`). The fill itself is read from the world each tick, so it is right even if an event is missed.

**Decisions.**
- The fonts have no `·` glyph (it would draw as `?`) and the font is not this ticket's to change, so the name is drawn as separate strings with a 1 px dot between them (4 px gap each side). The longest name, `UNIT 10 · COUNTING: RUNNING COUNT · PIT BOSS TEST`, fits with about 26 px to spare on each side.
- "Pips at x 180, 192, 204" is read as the pips' left edges, so they span x 180–212, inside the design's 176–214 zone. The sprites are drawn centred at x + 4.
- The bar is 7 px tall at `topRowY + 1`, so it sits in the middle of the 9 px row beside the 9 px pips. Its frame runs x 6–169; the track inside is 162 px wide.
- The ease is a quadratic ease-out over 0.3 s from whatever is on screen, restarted when the value changes. The flash covers the part from the fill at the moment of `lessonProgress` to the current fill, for 0.15 s, so it grows with the ease.
- The timers advance in a system on the sim tick, not in `draw`, so they stop under the pause overlay and during a hitstop and stay deterministic for ad capture.
- The Floor: `STREAK n` in cream at x 6 and `BEST n` in brass at x 96, both in the `ui` font. No bar.
- The lesson's name is centred both ways in the bottom band, in `CREAM.dark`. In a band of 20–60 px that keeps it clear of the controls above and the screen edge below.
- With a safe-area inset on the left the bar starts further right; with one on the right wide enough to push the pause icon into the pips, the pips and the bar's right end shift left by the same amount. On current layouts `computeLayout` keeps the buffer inside the safe area, so both are no-ops.
- Daily Review's spec has `unit: 0`, so its name is `DAILY REVIEW` alone. A spec with a unit the course doesn't know falls back to the kind name.

**How I looked.** Playwright screenshots of the dev server on port 5116, read as images: `/?mute&lesson=u1-open` after 7 taps (bar part-filled), `lesson=u1-test` (three empty pips), `lesson=floor` (streak and best), `lesson=u10-test&h=520` (wood band with the brass line, felt band with the name), and the gallery's HUD section, from which I captured a frame with a pip flashing white and one with it red.

**Not verified.**
- The 0.15 s brass flash on the bar was not caught in a screenshot; it is covered by a unit test only.
- A filled pip and its flash were seen only in the gallery, where the section stands in for the director. In the game nothing takes a life until T18.
- The streak on the Floor was seen only at 0 in the game (the stub director never moves it); other values in the gallery and tests.
- Safe-area insets: unit-tested layout only, no device.
- No allocation per frame was checked by reading the code, not measured.

**Follow-ups.**
- T21: `icon_life` is no longer drawn by anything; art-direction says to keep it.
- T19/T21: the debug overlay draws at `hudLayout().topRowY + 12`, which is under the bar; that still looks right, but check it against the Vig zone once the table is in.
- If a `·` glyph is ever added to the `small` font, `drawName` can become one `r.text` call.
