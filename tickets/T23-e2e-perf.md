# T23 — End-to-end tests and performance
Status: done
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
- [x] `npm run e2e` passes on both phone projects, twice in a row (no flakes) with `E2E_PORT=5173` (43 tests: 21 on each phone project and the performance run; 2 min 31 s a run on this machine)
- [x] The performance numbers are in the Notes
- [x] build, test, lint pass; committed

## Out of scope
Balance: T21. Ad capture and store screenshots: stages 7 and 8.

## Contracts touched
A dev hook may be added in `src/main.ts`; document it in `docs/tech-stack.md`.

## Ports
Dev server `5123` (`npm run dev -- --port 5123`), always with `?mute` on the URL. E2E: `E2E_PORT=5173 npm run e2e`.

## Contract changes
- `src/main.ts` (dev hook, additive): **`__game.buttons()`**. The button rects live in `src/game/controls/layout.ts` in playfield px and nothing on `window` reached them, so the suite could not tap a real button or measure one without it. It returns what a tap can press right now: `{ id, enabled, x, y, w, h, cssX, cssY, cssW, cssH }[]`, where `id` is the `Choice`, the rect is in buffer px, `cssX` / `cssY` is the centre to tap and `cssW` / `cssH` the size in CSS px. It lists the open prompt's options, or the insurance pair, or the four actions (`enabled` when legal now), and always `book` (the book zone); `[]` in menus. Dev builds only.
- `src/debug/overlay.ts` (owned; the `__perf()` shape is a contract, changed additively): `run.lateFrames`, the frames that arrived more than `LATE_FRAME_MS` (25 ms) after the one before. Unit test in `src/debug/debug.test.ts`.
- `docs/tech-stack.md`: the two hooks above in "Dev hooks", and the suite in "Testing".
- `e2e/playwright.config.ts` (owned, but the coordinator and CI run it): four workers and `fullyParallel` locally (two workers, one retry and longer timeouts under `CI`); a third project, `perf`, that runs after `iphone` and `pixel`; Chromium's frame-rate cap is off (below).

No game module was changed: the suite found no bug in the game.

## Notes

### What is there
- `e2e/helpers.ts`: `probe` / `world` (now also the top scene, lesson kind and mode, strikes, rounds, prompt state and the hint, read in one call), `buttons`, `ticks`, `tapChoice(page, choice)` (taps the real rect; throws if the button is missing or dimmed; `next` taps the bare felt), `playWhile(page, done, { wrong, by })`, `playHand(page, { wrong, by })`, `playLesson(page)`, `tapPause`, and what a menu shows: `courseStates`, `results`, `bookScreen`, `itemIds`. `by` is `tap` (default), `key` or `press`. `hint`, `press` and `playUntil` are unchanged.
- **Answers never come from the test files.** A right play is whatever `__game.hint()` says; a wrong play is any other lit action button, and the game grades it (the spec asserts the strike, not the chart).
- After every tap the helpers wait two sim ticks, so one hint is never tapped twice.
- Specs (each ends with `expect(errors).toEqual([])`):
  - `lesson.spec.ts`: the new player's first lesson by touch (course shows only `u1-open` open; 20 hands; LESSON DONE; CONTINUE; `u1-open` done, `u1-peek` available, `u1-test` locked); walked out (three wrong plays, strikes 2 / 1 / 0, WALKED OUT, `lesson.walkedOut`, RETRY back to three strikes); peek (book zone tap sets `lesson.bookOpen`, false again at the next hand's decision); Daily Review from the course with `?save=mid` (target 10 to 30, and a hand is dealt and played); persistence (the stored save, a new page load and a reload, `u1-open` done); keyboard (a hand with H / S / D / P and Space).
  - `counting.spec.ts`: `u10-open&t=14` (a RUNNING COUNT check after the round, five options each at least 44 × 44 CSS px, the right one closes it, the lesson ends); `u9-open&t=38` (three tag buttons, two tags, results); the Floor: CASH OUT with nothing answered is a plain quit to the course (the wave-5 note), and three rounds, pause, CASH OUT, CASHED OUT results.
  - `menus.spec.ts`: THE BOOK (`MASTERED 280 / 280` with `?save=all`, tabs switch, the mode toggle, back), STATS, SETTINGS (rows are exactly music, sound, haptics, privacy, reset, done: no stick row); a fresh save reads `MASTERED 0 / 280`; pause freezes the tick, and a hidden page opens the pause menu, stays paused when it is visible again, and runs after RESUME.
  - `layout.spec.ts`: at the device's own height, `?h=400` and `?h=520`, on both projects: the canvas is inside the viewport, and the four action buttons are inside the canvas and at least 44 CSS px tall and wide (40 logical px: 65 CSS px tall on the iPhone 13, 61 on the Pixel 7, by the layout maths).
  - `perf.spec.ts`: below.
  - `smoke.spec.ts` is kept as it was.

### Decisions
- **The frame-rate cap is off.** On this Mac, headless Chromium hands out `requestAnimationFrame` 8 to 15 times a second (15 on `about:blank`, so it is the host, with its display asleep, not the game). At that rate the loop's five-ticks-a-frame cap makes the game run slower than real time, and a frame rate cannot be measured at all. With `--disable-gpu-vsync --disable-frame-rate-limit` the sim ticks at its fixed 60 Hz in real time and the page renders as many frames as it can. The `perf` project always runs that way; the phone projects do locally (the first lesson went from 49 s to 33 s) and keep the default under `CI`, where four uncapped pages would fight over two cores.
- **What "holds 60 fps" is asserted as**, since the cap is off: (1) one sim tick plus one render pass, which is one frame's JavaScript at 60 Hz, under 4 ms; the average JavaScript per frame under 4 ms too; (2) under 2% of frames with more than 50 ms of JavaScript (`slowFrames`); (3) under 2% of frames more than 25 ms after the one before (`lateFrames`: a missed refresh); (4) at least 120 frames a second uncapped, twice what the display needs; (5) the most hands alive in a round never over 2, and the particle peak of the last 20 rounds no more than 1.5 × the first 20 plus 32. **Under `CI`**: 8 ms and 60 frames a second (a hosted runner has no GPU and roughly half the single-core speed); the shares stay at 2%. The CI numbers are a guess until the suite has run there.
- **The performance run is its own project**, on the iPhone 13 profile (the larger canvas, 1170 × 2532), after both phone projects, so nothing else is running. If a phone project fails it is skipped. Alone: `npx playwright test -c e2e/playwright.config.ts --project=perf --no-deps`.
- **Three minutes.** 60 rounds take 86 s whatever the machine (the deal is not skippable), so the specs run four at a time to fit: about 60 s for the 42 phone tests, then the performance run. They wait on game state, not on time.
- What a menu shows (lesson states on the course, the results headline, the Book's tab and footer) is read from the top scene object through `__scene.flow.top()`: fields that are private in TypeScript (`cards`, `model`, `tab`, `footer`). A rename there breaks the helper, loudly. I chose that over more hooks.
- "Reload" in the persistence spec is a new load of `/?mute` followed by `page.reload()`: reloading the first URL would boot straight back into the lesson.
- "Shut again on the next hand" is checked at the next hand's first decision, not at the deal.

### Performance numbers
`?perf&lesson=floor&seed=perf`, 60 rounds after 3 of warm-up, iPhone 13 profile (390 × 844 at 3×), headless Chromium, cap off, on this machine (Apple silicon, 8 cores). Two full-suite runs gave the same numbers to the second digit.

| Measure | Result | Limit |
|---|---|---|
| Sim, per tick | 0.008 ms | |
| Render, per frame (present included) | 0.26 ms | |
| One tick + one render | **0.27 ms** | < 4 ms |
| JavaScript per frame, average / worst | 0.26 ms / 1.2 ms | < 4 ms |
| Frames over 50 ms of JavaScript | 0 of 66,627 | < 2% |
| Frames over 25 ms apart | 0 (longest gap 6.1 ms) | < 2% |
| Frames per second, uncapped | 775 | > 120 |
| Hands alive, peak (first 20 rounds / last 20) | 1 / 2 (one split) | ≤ 2 |
| Particles, peak (first 20 / last 20), at the end | 6 / 6, 0 | no growth |

For comparison, the same 60 rounds with the cap on (15 frames a second from the host): render 1.5 ms a frame, one frame of 126 ms of JavaScript in 1,778. A cold, rarely scheduled page is slower per frame, and still inside the budget. Nothing was slow, so nothing was profiled or changed.

### Not verified
- **CI.** The suite has not run on GitHub Actions: `.github/workflows/pages.yml` (T22's) does not run it. The `CI` branch of the config and the CI thresholds are untested.
- Only Chromium with phone emulation: no WebKit, no real device, no real touch screen. Safe-area insets are zero in emulation.
- The frame rate on a real display. The numbers are the cost of the game's JavaScript and the uncapped rate in a headless browser; nothing here watched a phone hold 60.
- The screen itself was not looked at: the specs assert on state and rects, not pixels (no screenshots were read).
- Insurance and splits are tapped only when the seeded deals happen to offer them (the Floor run split once); no spec forces one.

### Follow-ups
- To run the suite in Actions: `npx playwright install --with-deps chromium`, then `npm run e2e` (the config starts its own server under `CI`). Watch the first `PERF` line and tighten or loosen the CI limits from it.
- A `?h=` layout check for the pause button's 44 px target would need its rect on a hook (`__game.pause()` gives only the centre).
- `Loop`'s cap of five ticks a frame means that below 12 frames a second the game runs slower than real time rather than skipping. That is the right call for a card game; it is only worth knowing when a tool drives the game on a slow host.
