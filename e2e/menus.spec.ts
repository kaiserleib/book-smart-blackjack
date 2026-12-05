import { expect, test } from '@playwright/test';
import {
  bookScreen,
  collectErrors,
  introPage,
  itemIds,
  playWhile,
  tapItem,
  tapPause,
  waitForScene,
  world,
} from './helpers';

test('menus: THE BOOK, STATS and SETTINGS, each back to the title', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=all');

  await tapItem(page, 'TitleScene', 'book');
  await waitForScene(page, 'BookScene');
  const open = await bookScreen(page);
  expect(open.tab).toBe('hard');
  expect(open.footer).toBe('MASTERED 280 / 280');
  for (const tab of ['soft', 'pairs', 'hard']) {
    await tapItem(page, 'BookScene', `tab-${tab}`);
    await expect.poll(async () => (await bookScreen(page)).tab).toBe(tab);
  }
  await tapItem(page, 'BookScene', 'mode');
  await tapItem(page, 'BookScene', 'back');

  await tapItem(page, 'TitleScene', 'stats');
  await waitForScene(page, 'StatsScene');
  await tapItem(page, 'StatsScene', 'back');

  await tapItem(page, 'TitleScene', 'settings');
  await waitForScene(page, 'SettingsOverlay');
  const rows = await itemIds(page);
  expect(rows).toEqual(['musicVolume', 'sfxVolume', 'haptics', 'privacy', 'reset', 'done']);
  expect(rows.filter((id) => /stick/i.test(id))).toEqual([]);
  await tapItem(page, 'SettingsOverlay', 'done');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('a new player has nothing mastered in THE BOOK', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=fresh');
  await tapItem(page, 'TitleScene', 'book');
  await waitForScene(page, 'BookScene');
  expect((await bookScreen(page)).footer).toBe('MASTERED 0 / 280');
  await tapItem(page, 'BookScene', 'back');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('the intro: once for a new player, and again from HOW IT WORKS', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=fresh');
  await tapItem(page, 'TitleScene', 'play');
  expect(await introPage(page)).toBe(0);
  await tapItem(page, 'IntroScene', 'next');
  await expect.poll(() => introPage(page)).toBe(1);
  await tapItem(page, 'IntroScene', 'back');
  await expect.poll(() => introPage(page)).toBe(0);
  // On the first page the left button is SKIP.
  await tapItem(page, 'IntroScene', 'back');
  await waitForScene(page, 'CourseScene');
  await tapItem(page, 'CourseScene', 'back');

  // Seen once: PLAY goes straight to the course now.
  await tapItem(page, 'TitleScene', 'play');
  await waitForScene(page, 'CourseScene');
  await tapItem(page, 'CourseScene', 'back');

  // Rereading it leads back to the title.
  await tapItem(page, 'TitleScene', 'intro');
  expect(await introPage(page)).toBe(0);
  await tapItem(page, 'IntroScene', 'back');
  await waitForScene(page, 'TitleScene');
  expect(errors).toEqual([]);
});

test('a player with progress is not shown the intro', async ({ page }) => {
  await page.goto('/?mute&save=mid');
  await tapItem(page, 'TitleScene', 'play');
  await waitForScene(page, 'CourseScene');
});

test('pause and background: the pause button and a hidden page both freeze the tick', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=fresh&seed=e2e&lesson=u1-open');
  await waitForScene(page, 'GameScene');
  await playWhile(page, (w) => w.tablePhase === 'player');

  await tapPause(page);
  const frozen = await world(page);
  await page.waitForTimeout(400);
  expect((await world(page)).tick).toBe(frozen.tick);
  await tapItem(page, 'PauseOverlay', 'resume');
  await waitForScene(page, 'GameScene');
  await expect.poll(async () => (await world(page)).tick).toBeGreaterThan(frozen.tick + 10);

  // The page goes to the background: the pause menu is up before another tick runs.
  const setVisibility = (state: string): Promise<void> =>
    page.evaluate((state) => {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      Object.defineProperty(document, 'hidden', { value: state === 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await setVisibility('hidden');
  await waitForScene(page, 'PauseOverlay');
  const hidden = await world(page);
  await page.waitForTimeout(300);
  expect((await world(page)).tick).toBe(hidden.tick);
  // Back in front: still paused until the player resumes.
  await setVisibility('visible');
  await page.waitForTimeout(300);
  expect((await world(page)).scene).toBe('PauseOverlay');
  expect((await world(page)).tick).toBe(hidden.tick);
  await tapItem(page, 'PauseOverlay', 'resume');
  await waitForScene(page, 'GameScene');
  await expect.poll(async () => (await world(page)).tick).toBeGreaterThan(hidden.tick + 10);
  expect(errors).toEqual([]);
});
