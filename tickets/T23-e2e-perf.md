# T23 — End-to-end tests and performance
Status: todo
Wave: 5 · Depends on: T21 · Blocks: —

## Goal
A browser test suite that proves the real game works by touch on phone-sized screens, and a performance check that proves it holds 60 fps.

## Owns
`e2e/**`, `tests/perf*.ts` if needed, `src/debug/**` (only if the perf readout needs a field)

Everything else is read-only. This ticket's file (`tickets/T23-e2e-perf.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/tech-stack.md` → Dev URL flags, Dev hooks (including `__game.press` and `__game.hint`, added by T21), Testing. `e2e/helpers.ts`, `e2e/smoke.spec.ts`, `e2e/playwright.config.ts` (two phone projects). `docs/design.md` → "Menus and flow", "The run: one lesson", "Dev moments". T19's and T21's Notes.

## Requirements
1. Helpers in `e2e/helpers.ts`: `press(page, choice)` and `hint(page)` over the dev hooks; `tapChoice(page, choice)` that taps the real button for a choice (add a dev hook in `src/main.ts` only if the button rects can't be reached otherwise: say so); `playHand(page, { wrong?: boolean })` that plays one round to `idle` by tapping what `hint` says (or a legal wrong action); `playLesson(page)` that loops until `ResultsOverlay`.
2. Specs, each ending with `expect(errors).toEqual([])`:
   - **A new player's first lesson, by touch:** `?save=fresh` → title → PLAY → course (only `u1-open` available) → the lesson → play all 20 hands by tapping the real buttons → results say LESSON DONE → CONTINUE → `u1-peek` is available.
   - **Walked out:** `?lesson=u1-test`, three wrong plays → `ResultsOverlay` with the walked-out state; the world's `lesson.walkedOut` is true; RETRY starts the test again with three strikes.
   - **Peek:** `?lesson=u1-peek`: tapping the book zone opens the book (`lesson.bookOpen`), and it is shut again on the next hand.
   - **Daily Review:** `?save=mid` → course → `review` → the lesson's target is between 10 and 30.
   - **Counting:** `?lesson=u10-open&t=14`: a count check appears after the round; tapping the right option closes it. `?lesson=u9-open&t=38`: two tags finish the lesson.
   - **The Floor:** `?lesson=floor`: play three rounds, pause, CASH OUT → results.
   - **Menus:** THE BOOK (tabs switch, with `?save=all` the footer reads 280 / 280), STATS, SETTINGS (no stick row), each back to the title.
   - **Persistence:** finish `?lesson=u1-open&t=19` without `save=fresh` in a fresh browser context, reload, and the course shows `u1-open` done.
   - **Pause and background:** the pause button freezes the tick; `visibilitychange` to hidden pauses.
   - **Keyboard:** one hand played with H / S / D / P and Space.
3. **Layout:** at `?h=400` and `?h=520`, and on both phone projects, assert (through the exported rects, exposed by a dev hook if needed) that the action buttons are inside the canvas and at least 44 CSS px tall.
4. **Performance:** with `?perf&lesson=floor`, autoplay 60 rounds through `hint` and assert from `__perf()`: average sim + render per frame under 4 ms on the test machine, fewer than 2% slow frames, no growth in particle or hand counts. Report the numbers in Notes. If something is slow, profile and fix it in the module that owns it, and list the change.
5. Keep the whole suite under three minutes on two projects; use `?t=` to shorten lessons where the test is not about length (only the first spec plays a full lesson).

## Tests
The suite itself.

## Acceptance criteria
- [ ] `npm run e2e` passes on both phone projects, twice in a row (no flakes) with `E2E_PORT=5173`
- [ ] The performance numbers are in the Notes
- [ ] build, test, lint pass; committed

## Out of scope
Balance: T21. Ad capture and store screenshots: stages 7 and 8.

## Contracts touched
A dev hook may be added in `src/main.ts`; document it in `docs/tech-stack.md`.

## Ports
Dev server `5123` (`npm run dev -- --port 5123`), always with `?mute` on the URL. E2E: `E2E_PORT=5173 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
