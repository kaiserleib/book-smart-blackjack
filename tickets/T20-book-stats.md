# T20 — The Book and Stats screens
Status: done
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
- [x] With `?save=all` the Book screen turns gold in a wave and reads `MASTERED 280 / 280`; with `?save=mid` the heat map is mixed and ANSWERS hides rows from units not opened; with `?save=fresh` Stats shows `NOTHING YET` (port 5120; reach them from the title's THE BOOK and STATS if T19's links are not merged in your worktree, otherwise `__scene.flow.book()` / `.stats()` in the console)
- [x] build, test, lint pass; committed

## Out of scope
Linking to these from the title: T19.

## Contracts touched
None.

## Ports
Dev server `5120` (`npm run dev -- --port 5120`), always with `?mute` on the URL. E2E: `E2E_PORT=5170 npm run e2e`.

## Contract changes
None. Nothing outside **Owns** was edited.

## Notes

### API
- `src/scenes/BookScene.ts`: `BookScene(save = getSave(), mode: BookMode = 'strength')`; `BOOK_TABS`, `TAB_ROWS` (tab → chart rows, derived from `BOOK_ROWS[].group`), `hiddenRows(save)`, `WAVE_TIME` (0.6), `waveReached(line, col, lines, k)`; types `BookTab`, `BookMode`. Menu items: `tab-hard`, `tab-soft`, `tab-pairs`, `mode`, `back`.
- `src/scenes/StatsScene.ts`: `StatsScene(save = getSave(), today = dayNumber() + flags.day)`; `rankProgress(xp)` → `{ index, name, next, into, span, frac }`, `weakest(memory, n)` → item ids, `percent(share)`. Menu item: `back`.
- The constructor arguments exist for the gallery (three saves side by side). `flow.book()` and `flow.stats()` still call the constructors with none, and both scenes read the save once, when they are made.
- No events, layers or world state: both are plain `MenuScene`s.

### Decisions
- **A row opens in ANSWERS** when the first lesson (`lessons[0]`, the open lesson) of any unit whose `rows` include it is in `progress.lessons`. So unit 8's open lesson would also open everything, though by then units 1–7 already have.
- **Left and right:** from anywhere except the view toggle they turn the page (HARD → SOFT → PAIRS, wrapping), and focus follows only if it was on a tab. On the `mode` item they flip the view, like any `adjustable` row; a tap or confirm flips it too.
- **The open tab** is drawn with the brass `split` tone; the others are wood.
- **The wave** plays once, when the screen opens on the heat map; switching tabs afterwards is instant. It is done by copying strengths into a scratch `Memory` allocated in the constructor (no allocation per frame). A fresh save has nothing to reveal, so nothing visibly moves. If the tab is switched inside the 0.6 s, the wave carries on over the new tab.
- **The legend** sits under the tallest chart (10 rows) so it does not jump between tabs; the SOFT tab leaves two empty lines above it. In ANSWERS a second legend line, `? NOT TAUGHT YET`, shows on tabs that still have a hidden row. The STRENGTH legend is two rows of three (one row of six does not fit 240 px in the small font).
- **`MASTERED n / 280`** turns gold at 280. The bar is `drawBar` at 4 px high.
- **Stats** is four panels: rank (name, XP, bar, `600 XP TO GRINDER` or `TOP RANK`), six number rows, six strength rows, WEAKEST. STREAK is `currentStreak(save, today)`, so it reads 0 once a day has been skipped; LESSONS is `stats.lessons` (replays count).
- **The font has no em dash.** With no count checks the row shows `-`, not `—`; ACCURACY also shows `-` before the first decision rather than `0%`. Adding the glyph belongs to whoever owns `src/gfx/font.ts` (the art direction says the user likes the font as it is, so it was left alone).
- **`x7` is drawn with the font's `×` glyph** (`×7`): the font has no lowercase, so a typed `x` would come out as a capital X.
- **Strength bars** are proportional to 280 cells (a non-zero count shows at least 1 px), on a `FELT.outline` track.
- **WEAKEST** includes the insurance item (`INSURANCE ×3`) when it has been missed; ties go to the lower strength, then the lower item id. Items never missed are never listed.
- Extra buffer height only loosens spacing: the Book spreads its blocks; Stats widens the gaps between panels (2 to 12 px). At 240×400 the Stats panels already sit 12 px apart, with BACK 17 px under the last one.

### How it was looked at
Playwright screenshots (no interactive browser), read as images:
- The game at a 390×700 touch viewport on port 5120, `/?mute&save=<fresh|mid|all>`, opened with `__scene.flow.book()` / `.stats()` (T19's title links are not in this worktree), driven by taps on `__scene.items()` and by arrow keys and Esc.
  - `all`: the Book fills gold along a diagonal from the top left (caught mid-sweep at about 0.18 s and 0.3 s), ends all gold with `MASTERED 280 / 280` in gold and a full bar; ANSWERS shows every row. Stats: LEGEND, 23,000 XP, full bar, `TOP RANK`, 92% / 88%, FLOOR BEST 64, MASTERED 280 with a full gold bar, five weakest at ×2.
  - `mid`: a mixed heat map on HARD and SOFT (reds, oranges, yellows, pale gold, some felt), PAIRS all felt, `MASTERED 0 / 280`; ANSWERS shows HARD and SOFT and draws all of PAIRS as `?` with the `? NOT TAUGHT YET` line. Stats: REGULAR, 1,400 XP, bar about 60% with `600 XP TO GRINDER`, streak 3, best 5, 13 lessons, 81%, count checks `-`, the six strength bars in their tints, five weakest.
  - `fresh`: the Book is all felt, `MASTERED 0 / 280`, an empty bar; ANSWERS is all `?` on every tab. Stats: TOURIST, 0 XP, `500 XP TO REGULAR`, zeros, NEW 280 with a full felt bar, `NOTHING YET`.
- The gallery section "Book and Stats screens" at 240×400: nine cards (Book strength, Book answers, Stats × three saves), which reopen every 4 s so the wave can be watched. Everything fits at 400 high.
- No console or page errors in any of it. `E2E_PORT=5170 npm run e2e` passes (the existing smoke suite; it does not visit these screens).

### Not verified
- On a real phone or with a real finger; only Playwright's touch taps.
- The wave was judged from two still frames per save, not watched in motion.
- Buffer heights between 431 (the 390×700 viewport) and 520 were not looked at; the layout maths only adds spacing there.
- Whether `theme` keeps playing across title → Book → back: the scenes never call `playSong`, and everything was run with `?mute`.

### Follow-ups
- **T19:** the title's THE BOOK and STATS buttons call `flow.book()` / `flow.stats()`; nothing else is needed. Neither scene passes the scaffold's neon colours, so they do not hold up removing `SCAFFOLD_ACCENTS` / `SCAFFOLD_TEXT`.
- **T23:** an e2e step can tap `tab-soft`, `tab-pairs`, `mode`, `back` by id on `BookScene` and `back` on `StatsScene`.
- **T21/T22 (screenshots):** `?save=all` then `flow.book()` is the all-gold moment; wait 0.6 s for the wave to finish.
- An em dash glyph in the fonts, if the `—` in the brief matters.
