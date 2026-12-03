import { expect, test } from '@playwright/test';
import {
  collectErrors,
  pausePoint,
  probe,
  tapItem,
  thumbPoint,
  waitForScene,
  type WorldProbe,
} from './helpers';

// Title → PLAY → the course → a lesson → pause and resume → the lesson ends → results, all by touch.
// `?mute` keeps it silent, `?save=fresh` keeps it off the stored save, `?seed=` makes
// every run the same deal.
// STUB expectations (wave 0: every tap on the felt counts a hand): the e2e ticket (T23)
// rewrites the middle for the real game.
const URL = '/?mute&save=fresh&seed=e2e';

test('boots to the title without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('title to the course to a lesson: taps count, pause and resume', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  await tapItem(page, 'TitleScene', 'play');
  await waitForScene(page, 'CourseScene');
  await tapItem(page, 'CourseScene', 'u1-open');
  await waitForScene(page, 'GameScene');

  const start = (await probe(page)) as WorldProbe;
  expect(start.phase).toBe('play');
  expect(start.lesson).toBe('u1-open');
  expect(start.counted).toBe(0);

  // T23: every tap on the felt counts a hand only under the stub director.
  const felt = await thumbPoint(page);
  for (let i = 0; i < 3; i++) {
    await page.touchscreen.tap(felt.x, felt.y);
    await page.waitForTimeout(150);
  }
  expect(((await probe(page)) as WorldProbe).counted, 'hands counted').toBe(3);

  // Pause from the HUD button: the sim stops. Resume: it runs again.
  const pause = await pausePoint(page);
  await page.touchscreen.tap(pause.x, pause.y);
  await waitForScene(page, 'PauseOverlay');
  const frozen = (await probe(page)) as WorldProbe;
  await page.waitForTimeout(400);
  expect(((await probe(page)) as WorldProbe).tick).toBe(frozen.tick);
  await tapItem(page, 'PauseOverlay', 'resume');
  await waitForScene(page, 'GameScene');
  await expect
    .poll(async () => ((await probe(page)) as WorldProbe).tick, { timeout: 5000 })
    .toBeGreaterThan(frozen.tick + 10);

  expect(errors).toEqual([]);
});

test('?lesson= and ?t= jump into a lesson; finishing shows results, and RETRY starts over', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${URL}&lesson=u1-peek&t=19`);
  await waitForScene(page, 'GameScene');
  const w = (await probe(page)) as WorldProbe;
  expect(w.lesson).toBe('u1-peek');
  expect(w.counted).toBe(19);
  // T23: one tap finishes the lesson only under the stub director.
  const felt = await thumbPoint(page);
  await page.waitForTimeout(300);
  await page.touchscreen.tap(felt.x, felt.y);
  await waitForScene(page, 'ResultsOverlay', 15_000);
  expect(((await probe(page)) as WorldProbe).phase).toBe('over');
  await tapItem(page, 'ResultsOverlay', 'retry');
  await waitForScene(page, 'GameScene');
  const again = (await probe(page)) as WorldProbe;
  expect(again.lesson).toBe('u1-peek');
  expect(again.counted).toBe(0);
  expect(errors).toEqual([]);
});

test('a finished lesson is saved: CONTINUE returns to the course with the next lesson open', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${URL}&lesson=u1-open&t=19`);
  await waitForScene(page, 'GameScene');
  // T23: one tap finishes the lesson only under the stub director.
  const felt = await thumbPoint(page);
  await page.waitForTimeout(300);
  await page.touchscreen.tap(felt.x, felt.y);
  await tapItem(page, 'ResultsOverlay', 'continue');
  await waitForScene(page, 'CourseScene');
  // PEEK is locked for a new player: reaching the lesson through it proves the unlock.
  await tapItem(page, 'CourseScene', 'u1-peek');
  await waitForScene(page, 'GameScene');
  expect(((await probe(page)) as WorldProbe).lesson).toBe('u1-peek');
  expect(errors).toEqual([]);
});
