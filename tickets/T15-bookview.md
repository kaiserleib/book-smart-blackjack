# T15 — The book panel
Status: done
Wave: 2 · Depends on: T03, T08 · Blocks: T21

## Goal
The strip between the cards and the buttons: the open book with the pending cell ringed, the shut book you can tap to peek, the book slamming open on your mistake, and the legends for the counting lessons.

## Owns
`src/game/bookview/**`, `tools/sections/bookview.ts`

Everything else is read-only. This ticket's file (`tickets/T15-bookview.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "The in-run book panel", "Lesson kinds", "Feedback" (wrong decision row), "Counting" (what "book" means in units 9–11), "What is on the table" (the Book row: y 226–306). `docs/art-direction.md` → UI, Sprite list (`book_closed`). `src/gfx/chart.ts` (T08: `drawChart`, `windowRows`, `chartSize`), `src/sim/types.ts` (`Lesson.bookOpen`, `Lesson.peeked`, `Table.item`, `Table.last`, `Table.phase`), `src/engine/events.ts` (`bookToggled`), `src/content/book.ts`, `src/content/vig.ts` (`ACTION_VERB`), `src/sim/fixtures.ts`, `src/game/bookview/index.ts` (the stub). `tickets/WAVE2-NOTES.md`.

## Requirements
1. `bookviewModule`: `init` subscribes to `bookToggled`; one layer `book` (z 60) that draws only inside y 226–306.
2. What it shows, first match wins:
   1. **Mistake.** `table.phase === 'feedback'` and `!table.last.right`: the chart (rows from `windowRows(spec.rows, row of last.item)`) with `ring = last.item`, and a caption above it: `THE BOOK SAYS HIT` (the `correct` action, in that action's light colour). For the insurance item: a panel reading `INSURANCE: NEVER TAKE IT`. This shows in every lesson kind, tests included.
   2. **Hands lessons** (`spec.mode === 'hands'`), `lesson.bookOpen`: the chart with the pending cell ringed (`table.item` when it is a cell and the phase is `player`); for a pending insurance item, the insurance panel.
   3. **Hands lessons**, book shut: `book_closed` centred; in a `peek` lesson with `TAP TO PEEK` blinking beside it; otherwise `BOOK'S SHUT` in dim text.
   4. **Tags** (`spec.mode === 'tags'`): `bookOpen` → the legend in three coloured boxes: `2-6 +1` (`OKAY`), `7-9 0` (`CREAM`), `T-A -1` (`BURGUNDY`); shut → as 3.
   5. **Running / true count:** `bookOpen` → the same legend, smaller, plus for `true` mode the line `TRUE = COUNT / DECKS LEFT`; shut → as 3.
3. The chart is centred in the zone: header 10 px + up to 6 rows × 11 px. Pass `t: w.time` for the ring's pulse.
4. Opening and closing slide the panel up from the bottom of the zone over 0.15 s (presentation state in a `WeakMap<World, …>`, started by `bookToggled` and by the mistake case appearing). Emit `sfx book_open` when a `bookToggled { open: true, peek: true }` arrives.
5. No allocation per frame. Never write the world.
6. `tools/sections/bookview.ts`: one canvas per case above (unit 1 open with a ring; unit 8 open, windowed; a mistake in a test; peek shut; test shut; insurance; tags open; true-count open).

## Tests
A recording fake renderer and `setTable` fixtures: each case draws what it should (chart cells for case 2, the sprite for case 3, legend text for case 4) and nothing outside y 226–306; the mistake case wins over a shut book in a test; the ring follows `table.item`; a world with an idle table draws the chart without a ring.

## Acceptance criteria
- [x] The gallery section shows all eight cases; looked at in a browser (port 5115)
- [x] In the running app (`/?mute&lesson=u1-open`) the unit 1 chart is on screen; with `lesson=u1-peek` the shut book and TAP TO PEEK; with `lesson=u1-test` the shut book
- [x] build, test, lint pass; committed

## Out of scope
Opening the book on a tap: T18 (it sets `bookOpen` and emits `bookToggled`). The Book screen in the menus: T20.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned.

## Ports
Dev server `5115` (`npm run dev -- --port 5115`), always with `?mute` on the URL. E2E: `E2E_PORT=5165 npm run e2e`.

## Contract changes
None. No file outside **Owns** was touched (apart from this ticket).

## Notes

**API.** `src/game/bookview/index.ts` exports:
- `bookviewModule`: `init` subscribes to `bookToggled`; one layer, `book`, z 60.
- `BOOK_ZONE_Y` (226), `BOOK_ZONE_H` (80): the Book row. T13 or T18 can use them as the tap target for `book`.
- `bookViewOf(w)`: which case is showing: `'chart' | 'insurance' | 'shut' | 'legend'`.
- `slideOffset(elapsed)`, `BOOK_SLIDE_TIME` (0.15), `CAPTION_COLOR`.

**Decisions.**
- **The caption costs the mistake chart a row.** Six rows are 79 px, the whole zone, so the mistake case shows at most five rows (a 10 px caption line + 67 px of chart = 77 px). When `windowRows` gives six (a six-row unit such as unit 1), the panel cuts that to the five around the mistake's row. The column header stays, because it lights the upcard. The open chart still shows all six.
- The real chart sizes are used (header 8 px, rows 12 px pitch), not the "10 px + 11 px" in requirement 3.
- **Caption colours.** `THE BOOK SAYS` is cream and only the verb takes the action's colour. Stand uses `BURGUNDY.hot`, not `.light`: light burgundy on the burgundy panel could not be read (seen in the gallery). The other three use `.light` as asked.
- **The chart sits on a `BURGUNDY.dark` backing** (x 4–236, as tall as the chart plus 2 px, clipped to the zone), since the chart paints no background and its labels need one on felt.
- **The slide.** Any change of view (chart, insurance panel, shut book, legend) slides the new view up from the bottom of the zone over 0.15 s, eased; a `bookToggled` event restarts it too. Closing is the shut book sliding in, not the chart sliding out. The first frame of a world shows the panel in place. A mistake in an open lesson does not slide (chart to chart). The slide is clipped to the zone with `ctx.clip()`; a renderer with no `ctx` (tests) gets no slide, so nothing can leave the zone.
- **Between hands the window stays put**: with no cell pending, the chart keeps the rows of the last ringed row instead of jumping back to the top of the book.
- **The ring** shows only while `table.phase === 'player'` and `table.item` is a cell (or on the mistake's cell during a wrong feedback).
- **TAP TO PEEK "blinks"** between `BRASS.hot` and `BRASS.base` at 1.5 Hz, so it never disappears.
- **Legend values are looked up** from `hiLo()` in `content/rules.ts`; only the range labels are written here. Tags: three 68×40 boxes, range over value. Running / true: three 68×15 boxes with `2-6 +1` on one line; true adds `TRUE = COUNT / DECKS LEFT` under them.
- **Insurance.** `INSURANCE: NEVER TAKE IT` is written out as the ticket gives it: `content/book.ts` has no lookup for the insurance answer (only `INSURANCE_ITEM`, documented as "never take insurance"). In a counting lesson with the legend open, a pending insurance offer leaves the legend up; the insurance panel shows there only on a mistake.
- A mistake shows in every mode whenever `table.phase === 'feedback'`, `!last.right` and `last.item >= 0`.
- `sfx book_open` is emitted from the `bookToggled` listener only for `{ open: true, peek: true }`.
- Allocation: `windowRows` runs only when the lesson rows, the anchored row or the row limit change. All strings and widths are built at module load. `ctx.save()/restore()` run only during the 0.15 s slide.

**How it was looked at.** Playwright screenshots of `tools/gallery.html?mute` (section "Book panel", 17 canvases covering the eight cases and more) and of the running app at `/?mute&lesson=u1-open`, `u1-peek`, `u1-test` on port 5115; a mid-slide frame was captured from the gallery's toggling canvas. No interactive browser was used.

**Not verified.**
- The panel in a live round: the director and table are stubs, so the ring following real play, the mistake panel during real feedback and the slide timing against Vig and the stamp are proven only with fixtures and the gallery.
- `sfx book_open` was checked as an event (test), not heard.
- No allocation profiling was done; the no-allocation claim is by reading the code.

**Follow-ups.**
- T18: emit `bookToggled` when `lesson.bookOpen` changes; the panel also notices the change by itself, so a missing event only loses the sound.
- T13 / T18: the tap target for `book` is the whole zone (`BOOK_ZONE_Y`, `BOOK_ZONE_H`); this module handles no input.
- T21: check the mistake panel against the `WRONG PLAY` stamp and the feedback time in a real run, and that `table.item` is -1 outside the `player` and `insurance` phases (the insurance panel keys on `table.item === INSURANCE_ITEM`).
- `docs/design.md` says the book row may show "nothing"; this module always shows something (the shut book in tests, review and the Floor), as the ticket asks.
