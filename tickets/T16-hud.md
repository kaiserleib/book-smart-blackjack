# T16 — HUD: progress, strikes, pause
Status: todo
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
- [ ] `/?mute&lesson=u1-open` shows the bar filling as the felt is tapped (stub director); `lesson=u1-test` shows three empty pips; `lesson=floor` shows the streak; `&h=520` shows the bands with the lesson's name (port 5116)
- [ ] `npm run e2e` passes with `E2E_PORT=5166` (the pause button still works)
- [ ] build, test, lint pass; committed

## Out of scope
XP popups: the generic fx. The stamp and other effects: T17.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned.

## Ports
Dev server `5116` (`npm run dev -- --port 5116`), always with `?mute` on the URL. E2E: `E2E_PORT=5166 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
