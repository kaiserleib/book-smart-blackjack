import { expect, test } from '@playwright/test';
import {
  collectErrors,
  hint,
  pausePoint,
  playToCourse,
  playUntil,
  press,
  probe,
  tapItem,
  waitForScene,
  type WorldProbe,
} from './helpers';

// Title → PLAY → the course → a lesson → pause and resume → the lesson ends → results, all by touch.
// `?mute` keeps it silent, `?save=fresh` keeps it off the stored save, `?seed=` makes
// every run the same deal.
// Hands are played by keyboard here (`playUntil`); the e2e ticket (T23) adds the touch suite.
const URL = '/?mute&save=fresh&seed=e2e';

test('boots to the title without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('title to the course to a lesson: hands count, pause and resume', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(URL);
  // A new player: PLAY opens the intro, and SKIP leads on to the course.
  await playToCourse(page);
  await tapItem(page, 'CourseScene', 'u1-open');
  await waitForScene(page, 'GameScene');

  const start = (await probe(page)) as WorldProbe;
  expect(start.phase).toBe('play');
  expect(start.lesson).toBe('u1-open');
  expect(start.counted).toBe(0);

  await playUntil(page, 2);
  expect(((await probe(page)) as WorldProbe).counted, 'hands counted').toBeGreaterThanOrEqual(2);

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
  await playUntil(page, 20);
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
  await playUntil(page, 20);
  await tapItem(page, 'ResultsOverlay', 'continue');
  await waitForScene(page, 'CourseScene');
  // PEEK is locked for a new player: reaching the lesson through it proves the unlock.
  await tapItem(page, 'CourseScene', 'u1-peek');
  await waitForScene(page, 'GameScene');
  expect(((await probe(page)) as WorldProbe).lesson).toBe('u1-peek');
  expect(errors).toEqual([]);
});

test('the dev hooks play by the book: hint() and press() finish a test without a strike', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${URL}&lesson=u1-test&t=22`);
  await waitForScene(page, 'GameScene');
  const end = Date.now() + 60_000;
  for (;;) {
    const w = (await probe(page)) as WorldProbe;
    if (w.phase !== 'play') break;
    if (Date.now() > end) throw new Error(`still at ${w.counted} hands`);
    const h = await hint(page);
    if (h) await press(page, h);
    await page.waitForTimeout(40);
  }
  const w = (await probe(page)) as WorldProbe;
  expect(w.counted).toBe(25);
  expect(w.lives, 'no strike taken').toBe(3);
  expect(w.xp).toBeGreaterThanOrEqual(30);
  // In menus there is nothing to hint at, and a press is ignored.
  await tapItem(page, 'ResultsOverlay', 'continue');
  await waitForScene(page, 'CourseScene');
  expect(await hint(page)).toBeNull();
  await press(page, 'hit');
  expect(errors).toEqual([]);
});
