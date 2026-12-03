# T15 — The book panel
Status: todo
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
- [ ] The gallery section shows all eight cases; looked at in a browser (port 5115)
- [ ] In the running app (`/?mute&lesson=u1-open`) the unit 1 chart is on screen; with `lesson=u1-peek` the shut book and TAP TO PEEK; with `lesson=u1-test` the shut book
- [ ] build, test, lint pass; committed

## Out of scope
Opening the book on a tap: T18 (it sets `bookOpen` and emits `bookToggled`). The Book screen in the menus: T20.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned.

## Ports
Dev server `5115` (`npm run dev -- --port 5115`), always with `?mute` on the URL. E2E: `E2E_PORT=5165 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
