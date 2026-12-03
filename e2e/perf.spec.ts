import { expect, test } from '@playwright/test';
import { collectErrors, perfReset, perfStats, waitForScene } from './helpers';

// 60 rounds of the Floor on autoplay, measured by the game's own `__perf()`.
//
// The `perf` project runs Chromium with the frame-rate cap off (playwright.config.ts), so
// the sim still ticks at its fixed 60 Hz in real time while the page renders as many
// frames as the machine can make. That turns "does it hold 60 fps" into numbers that
// don't depend on the host's display:
//   - cost: one sim tick + one render pass, which is one frame's JavaScript at 60 Hz;
//   - headroom: frames per second with the cap off, which must clear 60 with room;
//   - hitches: frames whose JavaScript ran over 50 ms, and frames that arrived over
//     25 ms after the one before (a missed refresh at 60 Hz).
// `CI` relaxes the budgets: a hosted runner has no GPU and about half the single-core
// speed of a dev laptop. The local numbers are the ticket's.
const CI = !!process.env.CI;
const ROUNDS = 60;
const WARMUP_ROUNDS = 3;
/** One sim tick + one render pass, ms. */
const FRAME_BUDGET_MS = CI ? 8 : 4;
/** Share of frames whose JavaScript took over 50 ms (`SLOW_FRAME_MS`). */
const SLOW_FRAME_SHARE = 0.02;
/** Share of frames over 25 ms after the one before (`LATE_FRAME_MS`). */
const LATE_FRAME_SHARE = 0.02;
/** Frames per second with the cap off: 2× headroom over 60 locally, 60 itself in CI. */
const MIN_FPS = CI ? 60 : 120;

interface Sample {
  round: number;
  /** Most particles and hands alive on any frame of the round. */
  particles: number;
  hands: number;
}

interface Bot {
  rounds: number;
  samples: Sample[];
  done: boolean;
}

test('performance: 60 rounds of the Floor on autoplay hold the frame budget', async ({
  page,
}, testInfo) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await page.goto('/?mute&perf&save=fresh&seed=perf&lesson=floor');
  await waitForScene(page, 'GameScene');

  // The book on the buttons, once a frame, skipping every wait: the busiest the table gets.
  const install = (until: number): Promise<void> =>
    page.evaluate((until) => {
      interface W {
        table: { rounds: number; hands: unknown[] };
      }
      const win = window as unknown as {
        __game: { world: W | null; hint(): string | null; press(c: string): void };
        __perf(): { particles: number };
        __bot: Bot;
      };
      const from = win.__game.world?.table.rounds ?? 0;
      const bot: Bot = (win.__bot = { rounds: from, samples: [], done: false });
      let particles = 0;
      let hands = 0;
      const frame = (): void => {
        const w = win.__game.world;
        if (!w) {
          bot.done = true;
          return;
        }
        particles = Math.max(particles, win.__perf().particles);
        hands = Math.max(hands, w.table.hands.length);
        if (w.table.rounds > bot.rounds) {
          bot.rounds = w.table.rounds;
          bot.samples.push({ round: bot.rounds, particles, hands });
          particles = hands = 0;
        }
        if (bot.rounds >= until) {
          bot.done = true;
          return;
        }
        const h = win.__game.hint();
        if (h) win.__game.press(h);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }, until);
  const finished = (timeout: number): Promise<unknown> =>
    page.waitForFunction(() => (window as unknown as { __bot: Bot }).__bot.done, undefined, {
      timeout,
      polling: 250,
    });

  await install(WARMUP_ROUNDS);
  await finished(30_000);
  await perfReset(page);
  const t0 = Date.now();
  await install(WARMUP_ROUNDS + ROUNDS);
  await finished(240_000);
  const stats = await perfStats(page);
  const seconds = (Date.now() - t0) / 1000;
  const samples = await page.evaluate(() => (window as unknown as { __bot: Bot }).__bot.samples);

  const run = stats.run;
  const fps = run.frames / seconds;
  const cost = run.sim + run.render;
  const slowShare = run.slowFrames / run.frames;
  const lateShare = run.lateFrames / run.frames;
  const third = Math.floor(ROUNDS / 3);
  const peak = (xs: Sample[], key: 'particles' | 'hands'): number =>
    xs.reduce((m, s) => Math.max(m, s[key]), 0);
  const early = samples.slice(0, third);
  const late = samples.slice(-third);
  const numbers = {
    project: testInfo.project.name,
    rounds: samples.length,
    seconds: +seconds.toFixed(1),
    frames: run.frames,
    fps: +fps.toFixed(1),
    simMsPerTick: +run.sim.toFixed(3),
    renderMsPerFrame: +run.render.toFixed(3),
    tickPlusRenderMs: +cost.toFixed(3),
    jsPerFrameMs: +run.frame.toFixed(3),
    frameMaxMs: +run.frameMax.toFixed(1),
    slowFrames: run.slowFrames,
    lateFrames: run.lateFrames,
    intervalMaxMs: +run.intervalMax.toFixed(1),
    particlesPeakEarly: peak(early, 'particles'),
    particlesPeakLate: peak(late, 'particles'),
    handsPeakEarly: peak(early, 'hands'),
    handsPeakLate: peak(late, 'hands'),
    particlesAtEnd: stats.particles,
    entitiesAtEnd: stats.entities,
  };
  console.log(`PERF ${JSON.stringify(numbers)}`);
  await testInfo.attach('perf.json', {
    body: JSON.stringify(numbers, null, 2),
    contentType: 'application/json',
  });

  expect(samples.length, 'rounds measured').toBe(ROUNDS);
  expect(cost, 'one sim tick + one render pass, ms').toBeLessThan(FRAME_BUDGET_MS);
  expect(run.frame, 'average JavaScript per frame, ms').toBeLessThan(FRAME_BUDGET_MS);
  expect(slowShare, 'share of frames over 50 ms of JavaScript').toBeLessThan(SLOW_FRAME_SHARE);
  expect(lateShare, 'share of frames over 25 ms apart').toBeLessThan(LATE_FRAME_SHARE);
  expect(fps, 'frames per second, uncapped').toBeGreaterThan(MIN_FPS);
  // Nothing piles up: the last 20 rounds are no busier than the first 20. One seat can
  // split once, so two hands is the most a round ever holds; particles are pooled.
  expect(numbers.handsPeakLate).toBeLessThanOrEqual(2);
  expect(numbers.handsPeakLate).toBeLessThanOrEqual(Math.max(numbers.handsPeakEarly, 2));
  expect(numbers.particlesPeakLate).toBeLessThanOrEqual(numbers.particlesPeakEarly * 1.5 + 32);
  expect(errors).toEqual([]);
});
