# T14 — Vig at the table
Status: todo
Wave: 2 · Depends on: T04 · Blocks: T19, T21

## Goal
Vig in the run: he stands at the top of the table, changes pose with what happens, and says his lines in a speech bubble. Also the two drawing helpers the title screen will reuse.

## Owns
`src/game/vig/**`, `tools/sections/vigtable.ts`

Everything else is read-only. This ticket's file (`tickets/T14-vig.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Vig" (moods, when, placeholders), "What is on the table" (the Vig row: positions and bubble size), "Feedback". `docs/art-direction.md` (the `vig_*` sprites, UI panels). `src/content/vig.ts` (T04: `VIG_LINES`, `OPEN_LINES`, `GUILT_LINES`, `wrapLine`, `fillLine`, `ACTION_PAST`, `ACTION_VERB`), `src/art/vig.sprites.ts` (frames per pose), `src/engine/events.ts` (`vigSays` and its optional fields, `cardDealt`, `runOver`), `src/content/book.ts` (`BOOK_ROWS`, `COL_LABELS`, `rowOfCell`, `colOfCell`, `INSURANCE_ITEM`), `src/game/vig/index.ts` (the stub). `tickets/WAVE2-NOTES.md`.

## Requirements
1. `vigModule` with `init` (subscribes) and one layer `vig` (z 50). All state in a `WeakMap<World, …>`; its own rng (`createRng(seed + '#vig')`), never `world.rng`; time from `w.time`.
2. On `vigSays { mood, item, chosen, correct, n }`: pick a line and show it. `open` picks from `OPEN_LINES` by the lesson (`tags`, `running`, `true` by mode for counting units; otherwise by kind). `scold` fills `{hand}` (the row's `name`, or `INSURANCE`), `{up}` (the column label, `10` for `T`, `AN ACE` is not needed: use `A`), `{did}` (`ACTION_PAST[chosen]`), `{should}` (`ACTION_VERB[correct]`); if the payload has no item, pick a line without placeholders. `count` and `burn` fill `{n}` signed (`+4`, `0`, `-3`). Never repeat any of the last three lines used for that mood.
3. The bubble: x 54–234, y 20–66, a `CREAM.light` box with a 1 px `INK` border and a small tail toward Vig, text in `INK` with no shadow, up to 4 lines of 29 characters (`wrapLine`), typed on at 60 characters a second. It stays `1.2 + 0.05 × characters` seconds (at most 5) after it finishes typing, then closes. A new line replaces the current one at once.
4. Poses: `idle` by default (blink every 2–5 s, a glance now and then); `deal` for 0.2 s on each `cardDealt`; `scold` (three frames: raise, slam, hold) for `scold`, `scoldWon`, `count`, `strike`; `nod` for `praise` and `pass`; `shrug` for `console`; `point` for `out`, held until the run ends. Emit `sfx caw` once when a `scold`, `scoldWon` or `out` line starts.
5. Export `pickLine(mood, ctx, rng, recent)` (pure, for tests), `drawVig(r, pose, frame, x, y)` and `drawBubble(r, lines, x, y, w, h, chars)` (pure drawing, for the title screen), and `VIG_POS`, `BUBBLE_RECT`.
6. `tools/sections/vigtable.ts`: a canvas with Vig and the bubble, and a button per mood that emits `vigSays` with a sample payload.

## Tests
Unit tests: `pickLine` fills every placeholder for a scold with an item (no `{` left), handles a payload without an item, signs `{n}`, picks the right `open` group for `u1-open`, `u3-test`, `u9-peek`, `u10-open`, `u11-test`, `review` and `floor`, and never returns one of the `recent` lines when the mood has more than three; the bubble's visible character count grows with time and the bubble closes; a `vigSays` on a headless world with the module attached does not throw and changes the pose.

## Acceptance criteria
- [ ] The gallery section shows every mood's line in the bubble with the matching pose; looked at in a browser (port 5114); no line overflows the bubble
- [ ] build, test, lint pass; committed

## Out of scope
When Vig speaks: T18 emits `vigSays`. The title screen's greeting: T19.

## Contracts touched
Reads `engine/events.ts`. No changes planned.

## Ports
Dev server `5114` (`npm run dev -- --port 5114`), always with `?mute` on the URL. E2E: `E2E_PORT=5164 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
