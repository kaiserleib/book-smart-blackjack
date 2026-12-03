import { expect, type Page } from '@playwright/test';

// Everything here goes through the dev-only hooks `window.__scene`, `window.__game` and
// `window.__perf` (src/main.ts, docs/tech-stack.md → "Dev hooks"), so taps land on real
// item rects instead of hard-coded coordinates.

export interface Point {
  x: number;
  y: number;
}

/** The handful of world fields the smoke test reads. Extend it per test. */
export interface WorldProbe {
  tick: number;
  phase: string;
  lesson: string;
  counted: number;
  target: number;
  xp: number;
  lives: number;
  tablePhase: string;
}

export interface PerfRun {
  frames: number;
  ticks: number;
  sim: number;
  render: number;
  frame: number;
  frameMax: number;
  slowFrames: number;
  intervalMax: number;
}

export interface PerfStats {
  fps: number;
  tps: number;
  run: PerfRun;
  entities: number;
  particles: number;
}

/** Console errors and uncaught exceptions; assert it is empty at the end of a test. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

export function sceneName(page: Page): Promise<string | undefined> {
  return page.evaluate(() =>
    (window as unknown as { __scene?: { name(): string } }).__scene?.name(),
  );
}

export async function waitForScene(page: Page, name: string, timeout = 15_000): Promise<void> {
  await expect.poll(() => sceneName(page), { timeout, message: name }).toBe(name);
}

/** Waits for `scene` to be on top with item `id` laid out, then taps the item's centre. */
export async function tapItem(page: Page, scene: string, id: string): Promise<void> {
  let at: Point | null = null;
  await expect
    .poll(
      async () => {
        at = await page.evaluate(
          ([scene, id]) => {
            const s = (
              window as unknown as {
                __scene?: {
                  name(): string;
                  items(): { id: string; cssX: number; cssY: number }[];
                };
              }
            ).__scene;
            if (!s || s.name() !== scene) return null;
            const it = s.items().find((i) => i.id === id);
            return it ? { x: it.cssX, y: it.cssY } : null;
          },
          [scene, id] as const,
        );
        return at !== null;
      },
      { timeout: 15_000, message: `${scene} item "${id}"` },
    )
    .toBe(true);
  // Menus ignore input for a moment after they open; scene changes run from update().
  await page.waitForTimeout(250);
  const p = at as unknown as Point;
  await page.touchscreen.tap(p.x, p.y);
}

export function probe(page: Page): Promise<WorldProbe | null> {
  return page.evaluate(() => {
    interface W {
      tick: number;
      phase: string;
      run: { score: number; lives: number };
      lesson: { counted: number; spec: { id: string; target: number } };
      table: { phase: string };
    }
    const w = (window as unknown as { __game?: { world: W | null } }).__game?.world;
    if (!w) return null;
    return {
      tick: w.tick,
      phase: w.phase,
      lesson: w.lesson.spec.id,
      counted: w.lesson.counted,
      target: w.lesson.spec.target,
      xp: w.run.score,
      lives: w.run.lives,
      tablePhase: w.table.phase,
    };
  });
}

/** What `__game.hint()` says the book would press now, or null. */
export function hint(page: Page): Promise<string | null> {
  return page.evaluate(() =>
    (window as unknown as { __game: { hint(): string | null } }).__game.hint(),
  );
}

/** Queues a press through `__game.press()`, as a tap on that button would. */
export function press(page: Page, choice: string): Promise<void> {
  return page.evaluate(
    (c) => (window as unknown as { __game: { press(c: string): void } }).__game.press(c),
    choice,
  );
}

/** CSS-px centre of the HUD pause button. */
export function pausePoint(page: Page): Promise<Point> {
  return page.evaluate(() => {
    const p = (
      window as unknown as { __game: { pause(): { cssX: number; cssY: number } } }
    ).__game.pause();
    return { x: p.cssX, y: p.cssY };
  });
}

/** A spot on the felt between the hands, clear of every button: a tap here is `next`. */
export async function thumbPoint(page: Page): Promise<Point> {
  const v = page.viewportSize();
  if (!v) throw new Error('no viewport');
  return { x: v.width / 2, y: v.height * 0.36 };
}

export function perfStats(page: Page): Promise<PerfStats> {
  return page.evaluate(() => (window as unknown as { __perf(): PerfStats }).__perf());
}

export function perfReset(page: Page): Promise<void> {
  return page.evaluate(() => (window as unknown as { __perf: { reset(): void } }).__perf.reset());
}

/**
 * Plays rounds by keyboard until `counted` reaches `until` or the lesson ends: stands on every
 * decision (always legal; right or wrong doesn't matter in a lesson without strikes) and
 * presses Space to move past feedback and waits. The touch suite (T23) plays by the book.
 */
export async function playUntil(page: Page, until: number, timeout = 60_000): Promise<void> {
  const end = Date.now() + timeout;
  for (;;) {
    const w = await probe(page);
    if (!w || w.phase !== 'play' || w.counted >= until) return;
    if (Date.now() > end) throw new Error(`playUntil(${until}) timed out at ${w.counted}`);
    await page.keyboard.press(w.tablePhase === 'player' ? 'KeyS' : 'Space');
    await page.waitForTimeout(60);
  }
}
