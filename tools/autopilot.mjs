// Puts the book on the controls of a running dev build, through the dev hooks alone:
// `__game.hint()` says what the book would press and `__game.press()` presses it
// (docs/tech-stack.md → "Dev hooks"). `installBot` runs inside the page (pass it to
// Playwright's `page.evaluate`), so it must stay self-contained: no imports or closures
// from this file. Used by tools/release/screenshots.mjs and tools/ads/capture.mjs.

/**
 * Starts playing and returns nothing; `window.__ad` then holds `{ world(), log, stop() }`.
 *
 * - `reactFrames`: display frames the bot looks at a decision before answering (21 is
 *   about a third of a second at 60 Hz: quick, but a person could follow it).
 * - `skip`: also press `next` through the waits (dealer, settle). Off by default, so
 *   filmed rounds keep their own pace; a wrong answer's feedback is always moved on.
 * - `god`: strikes don't count, so a clip can't end early.
 * - `events`: world events to collect in `log`, with the run time and capture frame.
 *
 * It runs on `requestAnimationFrame`, which capture.mjs's virtual clock steps, so a
 * captured clip is the same every time.
 */
export async function installBot({ reactFrames = 21, skip = false, god = true, events = [] } = {}) {
  const game = window.__game;
  const world = () => game.world;
  let running = true;
  let looked = 0;
  // `pin` is the scaffold's stick hook; nothing reads it here, but old cues may still set it.
  const ad = (window.__ad = {
    world,
    pin: null,
    log: [],
    stop: () => {
      running = false;
    },
  });
  const frame = () => {
    if (!running) return;
    const w = world();
    const hint = w ? game.hint() : null;
    if (w && god) w.god = true;
    if (hint === null) {
      looked = 0;
    } else if (hint === 'next') {
      looked = 0;
      // Nothing is being asked: only a wrong answer's feedback truly needs a press.
      if (skip || w.table.phase === 'feedback' || w.prompt.open) game.press(hint);
    } else if (++looked >= reactFrames) {
      looked = 0;
      game.press(hint);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const w0 = world();
  for (const ev of events) {
    w0?.events.on(ev, () =>
      ad.log.push({ ev, t: +w0.run.time.toFixed(2), frame: window.__shots?.() ?? 0 }),
    );
  }
}
