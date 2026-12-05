import { expect, test } from '@playwright/test';
import {
  collectErrors,
  courseStates,
  introPage,
  playHand,
  playLesson,
  playWhile,
  results,
  tapChoice,
  tapItem,
  ticks,
  waitForScene,
  world,
} from './helpers';

// Lessons played by touch on the real buttons. Answers come from `__game.hint()`.
const FRESH = '/?mute&save=fresh&seed=e2e';
const INTRO_PAGES = 7;

test("a new player's first lesson, by touch", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.goto(FRESH);
  await tapItem(page, 'TitleScene', 'play');
  // The intro comes first, and its last page leads to the course.
  expect(await introPage(page)).toBe(0);
  for (let i = 1; i < INTRO_PAGES; i++) {
    await tapItem(page, 'IntroScene', 'next');
    await expect.poll(() => introPage(page)).toBe(i);
  }
  await tapItem(page, 'IntroScene', 'next');
  const before = await courseStates(page);
  expect(
    Object.keys(before).filter((id) => before[id] !== 'locked'),
    'lessons open to a new player',
  ).toEqual(['u1-open']);
  expect(before['u1-open']).toBe('available');
  expect(before['review'], 'no Daily Review yet').toBeUndefined();

  await tapItem(page, 'CourseScene', 'u1-open');
  await waitForScene(page, 'GameScene');
  const start = await world(page);
  expect(start.lesson).toBe('u1-open');
  expect(start.target).toBe(20);
  expect(start.counted).toBe(0);

  await playLesson(page);
  const end = await world(page);
  expect(end.counted).toBe(20);
  expect(end.phase).toBe('over');
  const r = await results(page);
  expect(r.outcome).toBe('done');
  expect(r.title).toBe('LESSON DONE');

  await tapItem(page, 'ResultsOverlay', 'continue');
  const after = await courseStates(page);
  expect(after['u1-open']).toBe('done');
  expect(after['u1-peek']).toBe('available');
  expect(after['u1-test']).toBe('locked');
  expect(errors).toEqual([]);
});

test('walked out: three wrong plays end a test, and RETRY starts it again', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=u1-test`);
  await waitForScene(page, 'GameScene');
  expect((await world(page)).lives).toBe(3);
  for (let strike = 1; strike <= 3; strike++) {
    const w = await playHand(page, { wrong: true });
    expect(w?.lives, `strikes left after wrong play ${strike}`).toBe(3 - strike);
  }
  const r = await results(page);
  expect(r.outcome).toBe('walkedOut');
  expect(r.title).toBe('WALKED OUT');
  const w = await world(page);
  expect(w.walkedOut).toBe(true);
  expect(w.phase).toBe('over');

  await tapItem(page, 'ResultsOverlay', 'retry');
  await waitForScene(page, 'GameScene');
  const again = await world(page);
  expect(again.lesson).toBe('u1-test');
  expect(again.counted).toBe(0);
  expect(again.lives).toBe(3);
  expect(again.walkedOut).toBe(false);
  expect(errors).toEqual([]);
});

test('peek: a tap on the book zone opens the book for this hand only', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=u1-peek`);
  await waitForScene(page, 'GameScene');
  const asked = (w: { tablePhase: string; hint: string | null }): boolean =>
    w.tablePhase === 'player' && w.hint !== null && w.hint !== 'next';
  // A dealt blackjack asks nothing: play on until a decision is waiting.
  const first = await playWhile(page, asked);
  expect(first?.bookOpen).toBe(false);
  await tapChoice(page, 'book');
  await ticks(page);
  expect((await world(page)).bookOpen).toBe(true);

  const rounds = first?.rounds ?? 0;
  const next = await playWhile(page, (w) => w.rounds > rounds && asked(w));
  expect(next?.bookOpen, 'shut again on the next hand').toBe(false);
  expect(errors).toEqual([]);
});

test('Daily Review: from the course, between 10 and 30 hands', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=mid&seed=e2e');
  await tapItem(page, 'TitleScene', 'play');
  expect((await courseStates(page))['review']).toBe('available');
  await tapItem(page, 'CourseScene', 'review');
  await waitForScene(page, 'GameScene');
  const w = await world(page);
  expect(w.lesson).toBe('review');
  expect(w.kind).toBe('review');
  expect(w.target).toBeGreaterThanOrEqual(10);
  expect(w.target).toBeLessThanOrEqual(30);
  // And it deals: one hand by touch.
  await playHand(page);
  expect(errors).toEqual([]);
});

test('persistence: a finished lesson is still done after a reload', async ({ page }) => {
  const errors = collectErrors(page);
  // No `save=`: the real stored save, in this test's own fresh browser context.
  await page.goto('/?mute&seed=e2e&lesson=u1-open&t=19');
  await waitForScene(page, 'GameScene');
  await playLesson(page);
  expect((await results(page)).outcome).toBe('done');
  // The save is written on a short debounce.
  await expect
    .poll(() => page.evaluate(() => JSON.stringify({ ...localStorage }).includes('u1-open')))
    .toBe(true);

  await page.goto('/?mute');
  await page.reload();
  await tapItem(page, 'TitleScene', 'play');
  const states = await courseStates(page);
  expect(states['u1-open']).toBe('done');
  expect(states['u1-peek']).toBe('available');
  expect(errors).toEqual([]);
});

test('keyboard: a hand played with H / S / D / P and Space', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=u1-open`);
  await waitForScene(page, 'GameScene');
  // Rounds until one has been decided (a dealt blackjack decides nothing).
  let w = await world(page);
  while (w.counted < 1) w = (await playHand(page, { by: 'key' })) ?? w;
  expect(w.counted).toBe(1);
  expect(w.rounds).toBeGreaterThanOrEqual(1);
  expect(w.lastRight).toBe(true);
  expect(w.xp).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
