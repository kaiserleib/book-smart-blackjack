import { expect, test } from '@playwright/test';
import {
  buttons,
  collectErrors,
  courseStates,
  playHand,
  playLesson,
  playWhile,
  results,
  tapChoice,
  tapItem,
  tapPause,
  ticks,
  waitForScene,
  world,
} from './helpers';

const FRESH = '/?mute&save=fresh&seed=e2e';

test('counting: a count check follows the round, and the right option closes it', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=u10-open&t=14`);
  await waitForScene(page, 'GameScene');
  const asked = await playWhile(page, (w) => w.promptOpen && w.promptChosen === -1);
  expect(asked?.promptKind).toBe('running');
  expect(asked?.rounds, 'after a round').toBeGreaterThanOrEqual(1);
  expect(asked?.hint).toMatch(/^opt[0-4]$/);

  // Five options, each a fair tap target.
  const opts = (await buttons(page)).filter((b) => b.id.startsWith('opt'));
  expect(opts.map((b) => b.id)).toEqual(['opt0', 'opt1', 'opt2', 'opt3', 'opt4']);
  for (const b of opts) {
    expect(b.cssH, `${b.id} height`).toBeGreaterThanOrEqual(44);
    expect(b.cssW, `${b.id} width`).toBeGreaterThanOrEqual(44);
  }

  await tapChoice(page, asked?.hint as string);
  await ticks(page);
  const answered = await world(page);
  expect(answered.promptChosen, 'the tap answered it').toBeGreaterThanOrEqual(0);
  await expect.poll(async () => (await world(page)).promptOpen, { timeout: 10_000 }).toBe(false);

  await playLesson(page);
  expect((await results(page)).outcome).toBe('done');
  expect(errors).toEqual([]);
});

test('the tag drill: two tags finish the lesson', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=u9-open&t=38`);
  await waitForScene(page, 'GameScene');
  const start = await world(page);
  expect(start.mode).toBe('tags');
  expect(start.counted).toBe(38);
  // The first card is on show a moment after the lesson opens: three tag buttons.
  await expect
    .poll(async () =>
      (await buttons(page))
        .filter((b) => b.id.startsWith('opt'))
        .map((b) => b.id)
        .join(' '),
    )
    .toBe('opt0 opt1 opt2');

  expect((await playHand(page))?.counted).toBe(39);
  expect((await playHand(page))?.counted).toBe(40);
  expect((await results(page)).outcome).toBe('done');
  expect(errors).toEqual([]);
});

test('the Floor: CASH OUT before any answer is a plain quit', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=floor`);
  await waitForScene(page, 'GameScene');
  await tapPause(page);
  await tapItem(page, 'PauseOverlay', 'quit');
  // No results: straight back to the course, with nothing recorded.
  const states = await courseStates(page);
  expect(states['floor']).toBe('locked');
  expect(errors).toEqual([]);
});

test('the Floor: three rounds, pause, CASH OUT, results', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${FRESH}&lesson=floor`);
  await waitForScene(page, 'GameScene');
  const start = await world(page);
  expect(start.kind).toBe('floor');
  expect(start.target, 'endless').toBe(0);
  let w = start;
  // Three rounds, and at least one answer to cash (a dealt blackjack asks nothing).
  while (w.rounds < 3 || w.decisions < 1) {
    w = (await playHand(page)) ?? w;
    expect(w.phase).toBe('play');
  }
  await tapPause(page);
  await tapItem(page, 'PauseOverlay', 'quit');
  const r = await results(page);
  expect(r.outcome).toBe('cashedOut');
  expect((await world(page)).phase).toBe('over');
  await tapItem(page, 'ResultsOverlay', 'continue');
  await waitForScene(page, 'CourseScene');
  expect(errors).toEqual([]);
});
