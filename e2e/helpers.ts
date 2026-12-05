import { expect, type Page } from '@playwright/test';

// Everything here goes through the dev-only hooks `window.__scene`, `window.__game` and
// `window.__perf` (src/main.ts, docs/tech-stack.md → "Dev hooks"), so taps land on real
// item rects instead of hard-coded coordinates.

export interface Point {
  x: number;
  y: number;
}

/** The world fields the specs read, plus the top scene and the hint. Extend it per test. */
export interface WorldProbe {
  scene: string;
  tick: number;
  phase: string;
  lesson: string;
  kind: string;
  mode: string;
  counted: number;
  target: number;
  xp: number;
  lives: number;
  maxStrikes: number;
  decisions: number;
  bookOpen: boolean;
  walkedOut: boolean;
  tablePhase: string;
  rounds: number;
  hands: number;
  /** The last graded decision was right (true before the first one). */
  lastRight: boolean;
  promptOpen: boolean;
  promptKind: string;
  /** -1 while the prompt waits for an answer. */
  promptChosen: number;
  /** `__game.hint()` at the same instant. */
  hint: string | null;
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
  lateFrames: number;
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
      lesson: {
        counted: number;
        decisions: number;
        maxStrikes: number;
        bookOpen: boolean;
        walkedOut: boolean;
        spec: { id: string; kind: string; mode: string; target: number };
      };
      table: { phase: string; rounds: number; hands: unknown[]; last: { right: boolean } };
      prompt: { open: boolean; kind: string; chosen: number };
    }
    const win = window as unknown as {
      __scene?: { name(): string };
      __game?: { world: W | null; hint(): string | null };
    };
    const w = win.__game?.world;
    if (!w) return null;
    return {
      scene: win.__scene?.name() ?? '',
      tick: w.tick,
      phase: w.phase,
      lesson: w.lesson.spec.id,
      kind: w.lesson.spec.kind,
      mode: w.lesson.spec.mode,
      counted: w.lesson.counted,
      target: w.lesson.spec.target,
      xp: w.run.score,
      lives: w.run.lives,
      maxStrikes: w.lesson.maxStrikes,
      decisions: w.lesson.decisions,
      bookOpen: w.lesson.bookOpen,
      walkedOut: w.lesson.walkedOut,
      tablePhase: w.table.phase,
      rounds: w.table.rounds,
      hands: w.table.hands.length,
      lastRight: w.table.last.right,
      promptOpen: w.prompt.open,
      promptKind: w.prompt.kind,
      promptChosen: w.prompt.chosen,
      hint: win.__game?.hint() ?? null,
    };
  });
}

/** `probe` where a world must exist. */
export async function world(page: Page): Promise<WorldProbe> {
  const w = await probe(page);
  if (!w) throw new Error('no lesson is running');
  return w;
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

// --- The touch suite (T23) ---

/** One entry of `__game.buttons()`: buffer-px rect, CSS-px centre and size. */
export interface GameButton {
  id: string;
  enabled: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  cssX: number;
  cssY: number;
  cssW: number;
  cssH: number;
}

/** What a tap can press right now (`__game.buttons()`); `[]` in menus. */
export function buttons(page: Page): Promise<GameButton[]> {
  return page.evaluate(() =>
    (window as unknown as { __game: { buttons(): GameButton[] } }).__game.buttons(),
  );
}

/** Returns once the sim has run `n` more ticks (so a tap has been taken), or an overlay is up. */
export async function ticks(page: Page, n = 2): Promise<void> {
  const t0 = await page.evaluate(
    () => (window as unknown as { __game: { world: { tick: number } | null } }).__game.world?.tick,
  );
  if (t0 === undefined) return;
  await page.waitForFunction(
    (until) => {
      const win = window as unknown as {
        __scene: { name(): string };
        __game: { world: { tick: number } | null };
      };
      const w = win.__game.world;
      return !w || win.__scene.name() !== 'GameScene' || w.tick >= until;
    },
    t0 + n,
    { timeout: 15_000 },
  );
}

/**
 * Taps the real button for `choice` at its on-screen rect: an action, an insurance or
 * prompt button, the book zone (`book`), or the bare felt (`next`). Throws when the
 * button is not there or is dimmed, so a test can't pass by tapping nothing.
 */
export async function tapChoice(page: Page, choice: string): Promise<void> {
  if (choice === 'next') {
    const p = await thumbPoint(page);
    await page.touchscreen.tap(p.x, p.y);
    return;
  }
  const all = await buttons(page);
  const b = all.find((x) => x.id === choice);
  if (!b) throw new Error(`no "${choice}" button on screen (${all.map((x) => x.id).join(' ')})`);
  if (!b.enabled) throw new Error(`"${choice}" is dimmed`);
  await page.touchscreen.tap(b.cssX, b.cssY);
}

const KEYS: Readonly<Record<string, string>> = {
  hit: 'KeyH',
  stand: 'KeyS',
  double: 'KeyD',
  split: 'KeyP',
  book: 'KeyB',
  insure: 'KeyY',
  noInsure: 'KeyN',
  next: 'Space',
  opt0: 'Digit1',
  opt1: 'Digit2',
  opt2: 'Digit3',
  opt3: 'Digit4',
  opt4: 'Digit5',
};

const ACTIONS: readonly string[] = ['hit', 'stand', 'double', 'split'];

export interface PlayOptions {
  /** Make one legal wrong play (at the first decision met), then play by the book. */
  wrong?: boolean;
  /** How a choice is made: taps on the real buttons (default), keys, or `__game.press`. */
  by?: 'tap' | 'key' | 'press';
  timeout?: number;
}

async function make(page: Page, choice: string, by: PlayOptions['by']): Promise<void> {
  if (by === 'press') await press(page, choice);
  else if (by === 'key') await page.keyboard.press(KEYS[choice] as string);
  else await tapChoice(page, choice);
  await ticks(page);
}

/**
 * Plays what `__game.hint()` says, one choice at a time, until `done(w)`. Returns the
 * probe that satisfied it (null if the lesson was left). The answers come from the game's
 * own hint, never from this file: the book is in `src/content/book.ts` only.
 */
export async function playWhile(
  page: Page,
  done: (w: WorldProbe) => boolean,
  opts: PlayOptions = {},
): Promise<WorldProbe | null> {
  const end = Date.now() + (opts.timeout ?? 60_000);
  let wrongLeft = opts.wrong ? 1 : 0;
  for (;;) {
    const w = await probe(page);
    if (!w || done(w)) return w;
    if (Date.now() > end) {
      throw new Error(`playWhile timed out: ${JSON.stringify(w)}`);
    }
    if (w.scene !== 'GameScene' || w.hint === null) {
      await page.waitForTimeout(25);
      continue;
    }
    let choice = w.hint;
    if (wrongLeft > 0 && ACTIONS.includes(choice)) {
      // Any other lit action is a wrong play: the game grades it, not this file.
      const lit = (await buttons(page)).filter((b) => b.enabled && ACTIONS.includes(b.id));
      const other = lit.find((b) => b.id !== choice);
      if (other) {
        choice = other.id;
        wrongLeft--;
      }
    }
    await make(page, choice, opts.by);
  }
}

/**
 * Plays one round until the table is done with it (one card, in the tag drill), or the
 * lesson ends. A count check that follows the round is left for the next call.
 */
export async function playHand(page: Page, opts: PlayOptions = {}): Promise<WorldProbe | null> {
  const start = await world(page);
  return playWhile(
    page,
    (w) =>
      w.phase !== 'play' ||
      (w.mode === 'tags' ? w.counted > start.counted : w.rounds > start.rounds),
    opts,
  );
}

/** Plays by the book until the results are up. */
export async function playLesson(page: Page, opts: PlayOptions = {}): Promise<void> {
  await playWhile(page, (w) => w.scene === 'ResultsOverlay', { timeout: 150_000, ...opts });
  await waitForScene(page, 'ResultsOverlay');
}

/** Opens the pause menu from the HUD's button. */
export async function tapPause(page: Page): Promise<void> {
  const p = await pausePoint(page);
  await page.touchscreen.tap(p.x, p.y);
  await waitForScene(page, 'PauseOverlay');
}

// What a menu is showing. These read the top scene object through `__scene.flow.top()`:
// its fields are private in TypeScript, so a rename there must be followed here.

function topScene<T>(page: Page, field: string): Promise<T | undefined> {
  return page.evaluate(
    (field) =>
      (
        window as unknown as { __scene: { flow: { top(): Record<string, unknown> | null } } }
      ).__scene.flow.top()?.[field] as T | undefined,
    field,
  );
}

/** The intro's page on screen, 0-based. */
export async function introPage(page: Page): Promise<number> {
  await waitForScene(page, 'IntroScene');
  return (await topScene<number>(page, 'page')) ?? -1;
}

/** A new player's PLAY: through the intro's SKIP to the course. */
export async function playToCourse(page: Page): Promise<void> {
  await tapItem(page, 'TitleScene', 'play');
  await tapItem(page, 'IntroScene', 'back');
  await waitForScene(page, 'CourseScene');
}

/** Lesson id → `locked` / `available` / `done`, as the course screen shows them. */
export async function courseStates(page: Page): Promise<Record<string, string>> {
  await waitForScene(page, 'CourseScene');
  let cards: { buttons: { id: string; state: string }[] }[] = [];
  // The cards are laid out on the scene's first frame.
  await expect
    .poll(async () => {
      cards = (await topScene<typeof cards>(page, 'cards')) ?? [];
      return cards.length;
    })
    .toBeGreaterThan(0);
  const out: Record<string, string> = {};
  for (const c of cards) for (const b of c.buttons) out[b.id] = b.state;
  return out;
}

/** The results screen's headline: `outcome` is `done`, `passed`, `walkedOut`, `cashedOut`. */
export async function results(page: Page): Promise<{ outcome: string; title: string }> {
  await waitForScene(page, 'ResultsOverlay');
  const m = await topScene<{ outcome: string; title: string }>(page, 'model');
  if (!m) throw new Error('the results have no model');
  return { outcome: m.outcome, title: m.title };
}

export async function bookScreen(page: Page): Promise<{ tab: string; footer: string }> {
  return {
    tab: (await topScene<string>(page, 'tab')) ?? '',
    footer: (await topScene<string>(page, 'footer')) ?? '',
  };
}

/** Ids of the top menu's items, in order. */
export function itemIds(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { __scene: { items(): { id: string }[] } }).__scene
      .items()
      .map((i) => i.id),
  );
}
