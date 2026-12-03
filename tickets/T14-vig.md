# T14 — Vig at the table
Status: done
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
- [x] The gallery section shows every mood's line in the bubble with the matching pose; looked at in a browser (port 5114); no line overflows the bubble
- [x] build, test, lint pass; committed

## Out of scope
When Vig speaks: T18 emits `vigSays`. The title screen's greeting: T19.

## Contracts touched
Reads `engine/events.ts`. No changes planned.

## Ports
Dev server `5114` (`npm run dev -- --port 5114`), always with `?mute` on the URL. E2E: `E2E_PORT=5164 npm run e2e`.

## Contract changes
None. No file outside **Owns** was changed.

## Notes
**Looked at:** the gallery's "Vig at the table" section on port 5114, through headless Playwright screenshots (no interactive browser tool). All twelve moods in their stages with the pose each one sets, plus captures of the scold's three frames, the nod, both deal frames, the point, a line part-way through typing, and three-row lines. No console errors. `E2E_PORT=5164 npm run e2e` also passes (6 of 6).

**API** (all from `src/game/vig/index.ts`):
- `vigModule`: `init` subscribes to `vigSays` and `cardDealt`; one layer `vig`, z 50. No systems: everything is worked out from `w.time` when it is drawn or asked for.
- `vigView(w)` → `{ pose, frame, rows, chars, speaking }` at `w.time` (a reused object). For tests, tools, and anything that wants to know whether the bubble is up.
- `pickLine(mood, ctx, rng, recent)` → the filled line. `ctx` is `{ spec?, item?, chosen?, correct?, n? }` (`LineContext`). `pickTemplate` is the same without filling, `lineVars(mood, ctx)` gives the fills, `openKind(spec)` the opener group, `signed(n)` the `+4` form.
- `drawVig(r, pose, frame, x, y)`: x is his centre, y the counter line (the sprite's bottom). `VigPose` is `'idle' | 'deal' | 'scold' | 'nod' | 'point' | 'shrug'`.
- `drawBubble(r, lines, x, y, w, h, chars?, tailY?)`: `lines` are rows from `wrapLine`; `chars` defaults to all of them; the tail points left from `tailY` px below the top (default `BUBBLE_TAIL_Y` 18, level with his beak when the bubble is at `BUBBLE_RECT`) and reaches 5 px past the left edge.
- Timing, for a bubble on another clock (T19): `lineLength(rows)`, `typedChars(total, elapsed)`, `typeTime`, `holdTime`, `bubbleTime`.
- `VIG_POS` `{ x: 28, y: 70 }` (the design's "centred at (28, 46)" for a 48 px sprite anchored at the bottom), `BUBBLE_RECT` `{ x: 54, y: 20, w: 180, h: 46 }`.

**Decisions made where the brief was open**
- `{up}` is `2`…`10` and `ACE`, as the wave notes ask, not the ticket's `A`.
- A line is only picked if the payload can fill every placeholder in it. So a scold with no item gets a line with no placeholders, and a scold with `chosen`/`correct` but no item may still say "YOU STOOD. THE BOOK SAYS HIT…".
- Insurance (`item` 280) fills `{did}` and `{should}` but not `{hand}` or `{up}`, so it gets "YOU TOOK INSURANCE. THE BOOK SAYS PASS…" and the plain lines, never "INSURANCE AGAINST ACE".
- If a mood has no line the payload can fill (a `count` with no `n`), a line is said with the placeholder showing rather than nothing: the missing value is then visible.
- "Never one of the last three" is kept per mood, by unfilled line. Moods or opener groups with three lines or fewer can't keep it, so they drop the oldest first: `strike` and `out` go round all three, a two-line opener alternates. The lesson's opener group has its own short list, but `open` shares one history.
- `open` group: `review` and `floor` by kind first, then the counting units by mode (`tags`, `running`, `true`), then `open`/`peek`/`test` by kind. So `u11-test` opens with the true-count line, not the three-strikes one, as the ticket says.
- `{n}` is signed for `count` and `burn` only; a `guilt` with `n` gets it plain.
- Poses: `scold` and `shrug` last as long as the bubble; `nod` is two dips (0.8 s); `deal` is frame 0 for 0.07 s then frame 1. `open`, `guilt`, `shuffle` and `burn` leave the pose alone. A card dealt in the first 0.8 s of a reaction does not cut it short; later it does. Scold frames: 0.15 s raised, 0.12 s slam, then the glare.
- `point` is never released: once `out` is said he points whatever follows, including `runOver` (the world is thrown away after the results). The module does not listen for `runOver`.
- Idle: a blink (0.12 s) or, one time in five, a glance (0.8 s), every 2 to 5 s.
- The text block is centred top to bottom in the bubble (a four-row line starts 5 px down, as T04 drew it).
- The bubble counts characters over the wrapped rows, so the spaces that became row breaks are not typed or counted.
- `sfx caw` is emitted here on `scold`, `scoldWon` and `out`. If juice (T16/T18) also plays `caw` on a wrong decision it will sound twice; one of them should drop it.

**Tests** (`src/game/vig/vig.test.ts`): besides the list in the ticket, every scold line is filled for all 280 cells × 12 wrong plays and held to 4 rows and 170 px (the bubble less its padding, measured with the `ui` font), and the other moods likewise with `n` = ±24.

**Not verified**
- Vig on the real table (T12's rail and felt): the gallery draws a stand-in rail at y 70–76. In the running game nothing emits `vigSays` yet (T18), so there he only idles and blinks.
- The `caw` by ear, and anything on a physical phone.
- The wing in `vig_point` reaches x 48 and the bubble's tail starts at x 49: close, not touching, in the screenshot.

**Follow-ups**
- T18: emit `vigSays` with `item`, `chosen`, `correct` for scolds, `n` for `count` and `burn`. `scoldWon` after a `scold` replaces the line at once.
- T19: use `drawVig`, `drawBubble`, `wrapLine`, and the timing helpers with the scene's own clock; `GUILT_LINES[kind]` for the greeting.
- T21: decide who owns `caw` (see above).
