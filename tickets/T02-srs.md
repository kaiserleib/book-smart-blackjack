# T02 — SRS: the scheduler
Status: done
Wave: 1 · Depends on: T00 · Blocks: T18, T19, T21

## Goal
The spaced-repetition scheduler in `src/game/srs/`: pure functions that grade a memory, build a lesson's pool, draw the next cell and turn a cell into the ranks to deal. The director (T18) calls these; the menus (T19, T20) use the counting helpers.

## Owns
`src/game/srs/**`

Everything else is read-only. This ticket's file (`tickets/T02-srs.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Spaced repetition" (all of it; the tables are the spec), "The course" (Daily Review's pool). `src/content/srs.ts` (every number), `src/content/book.ts` (`cellsOfRows`, `INSURANCE_ITEM`, row helpers), `src/content/course.ts` (`UNITS`, `LESSONS`, `LESSON_TARGETS`, `REVIEW_ID`), `src/sim/types.ts` (`Memory`, `LessonSpec`), `src/sim/world.ts` (`createMemory`).

## Requirements
1. Export from `src/game/srs/index.ts`:
   - `applyGrade(m: Memory, item: number, right: boolean, credit: boolean, today: number): { from: number; to: number }`: mutates `m` exactly per the design's rules (including `seen++`, and `wrong++` on a wrong answer). `credit` is only meaningful when `right`.
   - `isDue(m, item, today): boolean`: strength ≥ 1 and `due <= today`.
   - `countDue(m, items: readonly number[], today): number`.
   - `lessonPool(spec: LessonSpec): number[]`: the cells of `spec.rows`, plus `INSURANCE_ITEM` when the lesson's unit teaches insurance (`UNITS[spec.unit - 1].insurance`) or the spec is the review and it has `insurance` set.
   - `reviewPool(unit: number, m: Memory, today: number): number[]`: due cells (strength ≥ 1) from the rows of units before `unit`.
   - `reviewSpec(m: Memory, finishedLessons: readonly string[], today: number): LessonSpec`: Daily Review as it should run now: `rows` = rows of every unit whose `-open` lesson is in `finishedLessons`; `insurance` true once `u4-open` is finished; `target` = due count in that pool clamped to `LESSON_TARGETS.reviewMin..reviewMax`; other fields from `LESSONS.review`.
   - `drawItem(pool: readonly number[], m: Memory, today: number, rng: Rng, dealt: Uint8Array, help: boolean): number`: one weighted draw per the weight table (`dealt[item] > 0` means already dealt this lesson). Returns −1 for an empty pool. For Daily Review the same weights give "due first, weakest first when nothing is due" well enough; do not special-case it.
   - `class Requeue`: `add(item, handIndex, rng)` schedules the item 3–6 hands later; `take(handIndex): number` returns a due item (oldest first) or −1; an item already queued is not added twice.
   - `ranksForItem(item: number, left: readonly number[], rng: Rng): { p1: number; p2: number; up: number } | null`: `left[1..13]` is how many of each rank remain. Pairs: two of the rank (tens: any two ten-value ranks, which may differ). Soft rows: an ace and the kicker. Hard rows: pick the total (`H8`: 5–8, `H17`: 17–19, others exact), then a random two-card split with no ace and no pair (so hard 12 is 10+2, 9+3, 8+4 or 7+5, never 6+6), with ten-value cards drawn from 10/J/Q/K at random. The upcard is the column's rank (tens: any ten-value rank). Only ranks with enough cards left are used (a pair needs two; the upcard needs one more if it is the same rank). Null only if no combination is possible. `INSURANCE_ITEM`: ace up, `p1 = p2 = 0` (any).
   - `masteredCount(m): number` and `strengthHistogram(m): number[]` (six buckets, cells only), for the menus.
2. Everything is deterministic given the `Rng`. No `Math.random`, no dates.
3. No per-call allocation in `drawItem` beyond what is unavoidable (it runs once per hand, so a scratch weights array on the module is fine).

## Tests
Vitest beside the source: every transition in the strength table, including "right but not due: no change", "peeked right at 0 → 1", "wrong at 5 → 1". `drawItem` statistics over 20,000 draws match the weights within 10% for a hand-built memory. `ranksForItem` for every one of the 281 items, 50 times each: `cellOf([p1, p2], up, true)` from `content/book.ts` equals the item (insurance excepted), and it never asks for a rank with none left when given a depleted `left`. `reviewSpec` clamps. `Requeue` returns items at the right hand and not before.

## Acceptance criteria
- [x] Every rule in "Spaced repetition" has a named test
- [x] `ranksForItem` round-trips through `cellOf` for all 280 cells
- [x] build, test, lint pass; committed

## Out of scope
Calling these during a lesson, strikes, XP: T18. The save format: T07.

## Contracts touched
Reads `sim/types.ts`, `sim/world.ts`. No changes planned.

## Ports
Dev server `5102` (`npm run dev -- --port 5102`), always with `?mute` on the URL. E2E: `E2E_PORT=5152 npm run e2e`.

## Contract changes
None. Only `src/game/srs/index.ts` (the stub, replaced) and `src/game/srs/index.test.ts` (new) changed.

## Notes
**API** (all from `src/game/srs/index.ts`, signatures exactly as in Requirements): `applyGrade`, `isDue`, `countDue`, `lessonPool`, `reviewPool`, `reviewSpec`, `drawItem`, `Requeue`, `ranksForItem`, `masteredCount`, `strengthHistogram`. No module, no layers, no events: functions only. `Requeue` also has `size`, `has(item)` and `clear()` beyond what the brief asked for.

**Decisions where the brief was open**
- *Mastered, due, right with credit*: strength stays 5 and the due day moves to today + 21. The design's table does not say; without this a mastered cell would stay "due" forever and crowd the review.
- *Strength 1 → 2 has no due check* ("closed-book right while at 1"). A cell at 1 is always due today in practice, so this only matters for a hand-edited save.
- *`reviewPool` holds cells only*, never the insurance item (the design says "every cell of earlier units"). Rows are de-duplicated, so units 9 and later (which list all rows) return each cell once. The result is in ascending cell order.
- *`reviewSpec`*: `rows` are ascending. `target` counts due items in `lessonPool(spec)`, which includes the insurance item once `u4-open` is finished. It returns a new object; `LESSONS.review` is not touched. Unit 12 has no `-open` lesson, which changes nothing, since unit 8 already opens every row.
- *`lessonPool` for the review is every cell of its rows, including strength 0.* The design says Daily Review's pool is cells with strength ≥ 1, but the brief defines `lessonPool(spec)` without a memory and says not to special-case the review. A row whose open lesson was finished can still hold never-dealt cells (an open lesson is 20 hands over 40 to 60 cells), and those draw at weight 8, above due cells at 6. **T18 should decide**: either accept it (the review then also introduces leftovers) or filter with `pool.filter((i) => m.strength[i] >= 1)` before drawing. It is a one-line filter on the caller's side.
- *`drawItem`* spends exactly one `rng.next()` per call and allocates nothing (weights are computed twice instead of stored). It does not check `isDue`-style strength for the "due" weight beyond the table: strength ≥ 2 and `due <= today`.
- *`Requeue.take`* returns one item per call, the longest-queued one whose hand has come ("oldest" = added first, not earliest slot). Re-adding a queued item keeps its first slot. The director should `clear()` it (or make a new one) per lesson.
- *`ranksForItem`*: for hard rows the total is picked evenly among totals that the shoe can still make, then the split evenly among splits that fit. Which of the two cards is `p1` is a coin flip. A ten-value card picks evenly among the ten-value *ranks* that have cards left (not weighted by how many). Rank numbering is 1 ace, 2 to 10, 11 jack, 12 queen, 13 king, as in `rankValue`. It returns a new object per call (once per hand). It spends a varying number of rng values, so give it `world.rng` or a fork and don't rely on the count.
- *`ranksForItem` returning null*: the caller needs a fallback (draw again, or deal fair). With a six-deck shoe it only happens near the end of a badly depleted shoe.
- `masteredCount` and `strengthHistogram` count the 280 cells, not the insurance item, to match the Book screen's "out of 280".

**One thing worth knowing about `cellOf`**: `rowOf` clamps a two-card 21 (ace plus ten) into the `S20` row. That is harmless at the table, where a blackjack never reaches a decision, but a test or bot that brute-forces hands through `cellOf` has to skip blackjacks (the depleted-shoe test here does).

**Verified**: `npm run build`, `npm run test` (39 files, 343 tests; 46 are this ticket's) and `npm run lint` pass. **Not verified**: nothing was looked at in a browser and `npm run e2e` was not run; this ticket is pure logic that nothing calls yet, so neither would exercise it. The dev server was never started.

**Follow-ups**
- T18: the review-pool question above; the null fallback for `ranksForItem`; the 25% review-pool mix (`SRS.reviewChance`) and the silent-help window are the director's to apply, this module only takes the `help` flag and whichever pool it is handed.
- T19/T20: `countDue(m, lessonPool(reviewSpec(...)), today)` is the due badge; `reviewSpec(...).target` is the review's length.
