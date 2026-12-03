# T02 — SRS: the scheduler
Status: todo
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
- [ ] Every rule in "Spaced repetition" has a named test
- [ ] `ranksForItem` round-trips through `cellOf` for all 280 cells
- [ ] build, test, lint pass; committed

## Out of scope
Calling these during a lesson, strikes, XP: T18. The save format: T07.

## Contracts touched
Reads `sim/types.ts`, `sim/world.ts`. No changes planned.

## Ports
Dev server `5102` (`npm run dev -- --port 5102`), always with `?mute` on the URL. E2E: `E2E_PORT=5152 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
