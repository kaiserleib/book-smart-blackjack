# T08 — The chart widget
Status: done
Wave: 1 · Depends on: T00 · Blocks: T15, T20

## Goal
One function that draws the strategy chart, used by the in-run book panel (T15) and the Book screen (T20): answers coloured by action, or the heat map tinted by strength.

## Owns
`src/gfx/chart.ts`, `src/gfx/chart.test.ts`, `tools/sections/chart.ts`

Everything else is read-only. This ticket's file (`tickets/T08-chart.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "The book", "The in-run book panel", "Spaced repetition" (strength table), "Menus and flow" (The Book). `docs/art-direction.md` → Rules 7, Palette (action colours, strength tints), Sprite sizes (chart cell), Typography. `src/content/book.ts` (`BOOK_ROWS`, `COL_LABELS`, `codeOf`, `cellId`, groups), `src/gfx/palette.ts` (`ACTION_RAMPS`, `STRENGTH_TINTS`, `INK`, `CREAM`, `FELT`, `BRASS`), `src/gfx/renderer.ts`, `src/gfx/ui.ts` (how a gfx helper draws with the renderer), `src/sim/fixtures.ts`.

## Requirements
1. `src/gfx/chart.ts` exports:
   - `interface ChartOpts { rows: readonly number[]; mode: 'answers' | 'strength'; memory?: Memory; ring?: number; hidden?: readonly number[]; cellW?: number; cellH?: number; labelW?: number; t?: number }`: `ring` is a cell id to ring (and whose row and column headers light up); `hidden` are rows drawn as `?` in answers mode; defaults `cellW 18`, `cellH 11`, `labelW 34`; `t` is seconds, for the ring's pulse.
   - `drawChart(r: Renderer, x: number, y: number, o: ChartOpts): void`: top-left anchored. A header row of the ten column labels, then one line per row: the row label right-aligned in `labelW`, then ten cells with 1 px gaps.
   - `chartSize(o): { w: number; h: number }`.
   - `cellRect(o, x, y, cell): { x, y, w, h } | null` (for tests and for tap targets).
   - `windowRows(unitRows: readonly number[], currentRow: number): number[]`: the in-run panel's rule: if `unitRows.length <= 6` return them; else the five-row window centred on `currentRow`, clamped inside its group (hard 0–9, soft 10–17, pairs 18–27). With `currentRow < 0`, the first five of the first group present.
2. Answers mode: each cell is filled with its action's ramp base (`H` cream, `S` burgundy, `D` and `d` denim, `P` brass) with a 1 px lighter top edge, and the code letter centred in the `small` font (`H`, `S`, `D`, `P`; `d` drawn as `D` with a 1 px `BURGUNDY.base` underline to mean "else stand"). Text is `INK` on cream and brass, `CREAM.hot` on burgundy and denim, no shadow.
3. Strength mode: each cell filled with `STRENGTH_TINTS[strength]`; strength 5 gets the 1 px `BRASS.hot` top edge; no letters. Without `memory`, all cells are strength 0.
4. The ring: a 1 px `CREAM.hot` rectangle around the cell that pulses to `BRASS.light` twice a second (use `o.t`), drawn last. The ringed cell's row label and column header are drawn in `BRASS.light`; others in `CREAM.base`.
5. No allocation per call: `drawChart` runs every frame. Use module-level scratch objects for text options and rects.
6. `tools/sections/chart.ts`: the whole book in answers mode (three groups), the heat map for a seeded random memory, a six-row unit panel with a ring that moves every second, and a `hidden` example.

## Tests
`chartSize` and `cellRect` agree for all 280 cells; `windowRows` cases (unit of 6 rows unchanged; whole book with current row 0, 9, 10, 17, 18, 27 and −1; always 5 rows inside one group); a recording fake renderer shows `drawChart` issues one fill per cell with the right colour for a sample of cells in both modes, and draws the ring only when `ring` is in `rows`.

## Acceptance criteria
- [x] The gallery section shows all four examples and you have looked at it in a browser (port 5108): letters are legible at 1×
- [x] build, test, lint pass; committed

## Out of scope
Where and when the chart is shown: T15, T20.

## Contracts touched
Reads `gfx/renderer.ts`, `sim/types.ts`. No changes planned.

## Ports
Dev server `5108` (`npm run dev -- --port 5108`), always with `?mute` on the URL. E2E: `E2E_PORT=5158 npm run e2e`.

## Contract changes
None. Only the three owned files and this ticket were touched.

## Notes
**API** (`src/gfx/chart.ts`): `drawChart(r, x, y, o)`, `chartSize(o)`, `cellRect(o, x, y, cell)`, `windowRows(unitRows, currentRow)`, the types `ChartOpts` and `ChartRect`, and the constants `CHART_CELL_W` (18), `CHART_CELL_H` (11), `CHART_LABEL_W` (34), `CHART_HEADER_H` (8).

**Layout.** Width is `labelW + 10 * cellW + 9` (223 px at the defaults, so it fits the 240 px screen with 8 px each side if centred). Height is `8 + rows * (cellH + 1) - 1`: an 8 px header line (the 5 px `small` digits, their shadow, and a 1 px gap), then the rows. All 28 rows at `cellH 10` are 315 px tall. Cell `c` of line `i` is at `x + labelW + c * (cellW + 1)`, `y + 8 + i * (cellH + 1)`; `cellRect` returns exactly that, or `null` when the cell's row is not in `rows`. The ring is drawn in the 1 px gap around the cell, so it sticks out 1 px past the chart's box on edge cells (and above the first row into the header gap): leave 1 px of margin.

**Decisions where the brief was open**
- Row labels and column headers use the `small` font with the default drop shadow; cell letters have no shadow. Labels are right-aligned 3 px short of the first cell.
- Hidden rows (answers mode only) are `CROW.base` cells with a `CROW.light` top edge and a `CROW.hot` `?`: a neutral colour that is none of the four action colours. `hidden` is ignored in strength mode.
- The ring's pulse is a hard switch, not a fade: `CREAM.hot` for the first quarter second, `BRASS.light` for the next, twice a second.
- `ring` works in strength mode too (T20 may want it for a tapped cell). A `ring` whose row is not in `rows`, or `ring: -1`, draws nothing and lights nothing.
- `windowRows` with more than six unit rows windows over **the unit's rows in the current row's group**, sorted. If the current row is not one of the unit's rows (a review cell from an earlier unit), it windows over that row's whole group instead, so the ringed cell is always visible. It returns fewer than five rows only when the unit has fewer than five rows in that group. It allocates: call it when the current cell changes, not every frame. With six rows or fewer it returns a copy in the order given.
- Strength is read as `memory.strength[cell]`, clamped to 0..5.
- The chart draws no background: the caller paints the panel or felt first.

**Looked at** in headless Chromium (Playwright screenshots of `tools/gallery.html?mute` on port 5108, at 1× and 4×): all examples render, the letters and `?` are legible at 1×, the ring and lit headers are right.

**Not verified / follow-ups**
- The `d` underline (`BURGUNDY.base` on `DENIM.base`, as specified) is faint: visible at 4×, easy to miss at 1×. If T15 or T20 finds "double, else stand" needs to read better, `BURGUNDY.light` or `CREAM.hot` would stand out more; that is a one-constant change in `chart.ts`.
- The no-allocation rule was met by construction (one module-level text-options object, no arrays or closures in `drawChart`) and not measured with a profiler.
- `npm run e2e` was not run: nothing in the game uses the chart yet.
- Only seen in headless Chromium on this machine, not on a phone.
