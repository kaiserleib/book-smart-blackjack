// Store screenshots from the dev server: `npx vite --port 5141` then
// `node tools/release/screenshots.mjs [outDir]`. Dev flags (?t, ?god, ?save) and the
// `window.__scene` / `window.__game` hooks only exist in dev builds, which is why this
// doesn't run against `dist/`.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import process from 'node:process';
import { installBot } from '../autopilot.mjs';

const BASE = process.env.SHOT_URL ?? 'http://localhost:5141';
const OUT = process.argv[2] ?? 'store/screenshots';

// App Store 6.9" (1290x2796) and Play phone (1080x1920; Play rejects anything taller than 2:1).
const SIZES = {
  ios: { width: 430, height: 932 },
  android: { width: 360, height: 640 },
  // App Store 13" iPad (2048x2732).
  ipad: { width: 1024, height: 1366, scale: 2 },
};

const game = (page) => page.waitForFunction(() => !!window.__game?.world);
/** Waits until the player is being asked for a play on a hand dealt after `hands` others. */
const decision = (page, hands) =>
  page.waitForFunction((n) => {
    const w = window.__game?.world;
    return (
      !!w && w.table.phase === 'player' && w.lesson.counted >= n && window.__game.hint() !== 'next'
    );
  }, hands);

/**
 * [name, query, what to do before the shot]. Each moment shows a different place: the
 * open book, a mistake, the heat map, counting, the course, the title.
 */
const SHOTS = [
  [
    '1-open-book',
    'lesson=u3-open&save=mid&seed=shot1',
    async (page) => {
      await game(page);
      await page.evaluate(installBot, { skip: true });
      await decision(page, 3);
      await page.evaluate(() => window.__ad.stop());
      await page.waitForTimeout(700);
    },
  ],
  [
    '2-wrong-play',
    'lesson=u5-peek&save=mid&seed=shot2',
    async (page) => {
      await game(page);
      await page.evaluate(installBot, { skip: true });
      await decision(page, 2);
      await page.evaluate(() => window.__ad.stop());
      await page.waitForTimeout(500);
      // Any legal play the book doesn't make.
      await page.evaluate(() => {
        const right = window.__game.hint();
        const wrong = window.__game
          .buttons()
          .find(
            (b) =>
              b.enabled && b.id !== right && ['hit', 'stand', 'double', 'split'].includes(b.id),
          );
        window.__game.press(wrong.id);
      });
      // The stamp is solid for 0.6 s and a screenshot takes about that long, so the game
      // is frozen while it is: 30 frames in, once the hit flash has cleared, the chart is
      // up and Vig has typed most of his line.
      await page.evaluate(
        () =>
          new Promise((done) => {
            let frames = 0;
            const raf = window.requestAnimationFrame.bind(window);
            const tick = () => {
              if (window.__game.world.table.phase === 'feedback' && ++frames > 30) {
                window.requestAnimationFrame = () => 0;
                done();
              } else raf(tick);
            };
            raf(tick);
          }),
      );
    },
  ],
  [
    '3-the-book',
    'save=mid',
    async (page) => {
      await page.waitForFunction(() => window.__scene?.name() === 'TitleScene');
      await page.evaluate(() => window.__scene.flow.book());
      await page.waitForTimeout(1200);
    },
  ],
  [
    '4-count',
    'lesson=u10-peek&save=all&seed=shot4',
    async (page) => {
      await game(page);
      await page.evaluate(installBot, { skip: true });
      await page.waitForFunction(() => window.__game.world.prompt.open);
      await page.evaluate(() => window.__ad.stop());
      await page.waitForTimeout(600);
    },
  ],
  [
    '5-course',
    'save=mid',
    async (page) => {
      await page.waitForFunction(() => window.__scene?.name() === 'TitleScene');
      await page.evaluate(() => window.__scene.flow.course());
      await page.waitForTimeout(1200);
    },
  ],
  [
    '6-title',
    'save=all',
    async (page) => {
      await page.waitForFunction(() => window.__scene?.name() === 'TitleScene');
      await page.waitForTimeout(2500);
    },
  ],
];

const browser = await chromium.launch();
for (const [platform, { scale = 3, ...viewport }] of Object.entries(SIZES)) {
  // SHOT_PLATFORM=ipad retakes one platform's set.
  if (process.env.SHOT_PLATFORM && platform !== process.env.SHOT_PLATFORM) continue;
  mkdirSync(`${OUT}/${platform}`, { recursive: true });
  for (const [name, query, setUp] of SHOTS) {
    // SHOT_ONLY=title retakes just the shots whose name contains it.
    if (process.env.SHOT_ONLY && !name.includes(process.env.SHOT_ONLY)) continue;
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`${BASE}/?mute&${query}`);
    await setUp(page);
    await page.screenshot({ path: `${OUT}/${platform}/${name}.png` });
    console.log(platform, name);
    await ctx.close();
  }
}
await browser.close();
