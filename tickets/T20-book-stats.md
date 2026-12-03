# T20 — The Book and Stats screens
Status: todo
Wave: 3 · Depends on: T07, T08, T09 · Blocks: T21, T23

## Goal
Two screens that show the player what they know: the whole chart as a heat map that turns gold, and the numbers.

## Owns
`src/scenes/BookScene.ts`, `src/scenes/StatsScene.ts`, `src/scenes/bookStats.test.ts`, `tools/sections/bookscene.ts`

Everything else is read-only. This ticket's file (`tickets/T20-book-stats.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Menus and flow" (The Book, Stats), "Spaced repetition" (the strength table), "Meta progression" (ranks). `docs/art-direction.md` → UI, Palette (strength tints), Sprite sizes (chart cell 18×10 on this screen). `src/gfx/chart.ts` (T08: `drawChart` with `mode`, `memory`, `hidden`, `cellH`), `src/meta` (T07: `getSave`, `accuracy`, `currentStreak`, `chipsEarned`), `src/game/srs` (T02: `masteredCount`, `strengthHistogram`), `src/content/book.ts`, `src/content/course.ts` (`UNITS`: which rows are taught by which unit), `src/content/xp.ts` (`RANKS`, `rankIndex`), `src/content/srs.ts` (`STRENGTH_NAMES`), `src/ui/menuScene.ts`, the stub scenes as they stand (keep the class names and that BACK returns to the title), `src/ui/draw.ts` (T09). `tickets/WAVE3-NOTES.md`.

## Requirements
1. **BookScene.** Tabs HARD, SOFT, PAIRS (menu items `tab-hard`, `tab-soft`, `tab-pairs`; left and right also switch), a toggle item `mode` between STRENGTH and ANSWERS, and BACK. The chart for the tab's rows (10, 8 or 10 rows) drawn with `drawChart` at `cellH: 10`, centred. STRENGTH mode uses `getSave().memory`. In ANSWERS mode, rows of units whose open lesson is not finished are `hidden` (drawn as `?`): a player can't read ahead.
2. Under the chart: a legend (STRENGTH: six swatches with `STRENGTH_NAMES`; ANSWERS: the four action colours with HIT, STAND, DOUBLE, SPLIT) and the footer `MASTERED 37 / 280` with a thin brass bar.
3. When the screen opens in STRENGTH mode, cells appear in a diagonal wave over 0.6 s (each cell switches from felt to its tint as the wave passes): the "book turning gold" moment. Implement it by passing a memory clipped by the wave, or by drawing a felt mask over cells the wave has not reached; no per-frame allocation after setup.
4. **StatsScene.** Rank name and XP with a bar to the next rank (`LEGEND` shows a full bar); streak and best streak; lessons finished; accuracy as a percentage; count-check accuracy (or `—` with none); Floor best; six rows `NEW 120`, `SEEN 40`… with a proportional bar each in the strength tint; `WEAKEST` with up to five items by `wrong` count (ties by lower strength), as `HARD 16 VS 10  x7`, or `NOTHING YET` for a new player. BACK.
5. Both scenes: `playSong('theme')` is already playing from the title; don't restart it. Layout must fit 240×400 and use extra height on tall buffers only for spacing.
6. `tools/sections/bookscene.ts`: both scenes rendered for the `fresh`, `mid` and `all` debug saves.

## Tests
`src/scenes/bookStats.test.ts` on exported pure helpers: `hiddenRows(save)` for fresh (all rows hidden), mid (units 1–4's rows shown) and all (none hidden); `weakest(memory, 5)` ordering and ties; `rankProgress(xp)` at 0, 499, 500 and beyond the last rank; the tab → rows mapping covers all 28 rows once.

## Acceptance criteria
- [ ] With `?save=all` the Book screen turns gold in a wave and reads `MASTERED 280 / 280`; with `?save=mid` the heat map is mixed and ANSWERS hides rows from units not opened; with `?save=fresh` Stats shows `NOTHING YET` (port 5120; reach them from the title's THE BOOK and STATS if T19's links are not merged in your worktree, otherwise `__scene.flow.book()` / `.stats()` in the console)
- [ ] build, test, lint pass; committed

## Out of scope
Linking to these from the title: T19.

## Contracts touched
None.

## Ports
Dev server `5120` (`npm run dev -- --port 5120`), always with `?mute` on the URL. E2E: `E2E_PORT=5170 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
