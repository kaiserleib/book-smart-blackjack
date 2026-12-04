import { expect, test, type Page } from '@playwright/test';
import {
  buttons,
  collectErrors,
  playWhile,
  tapChoice,
  ticks,
  waitForScene,
  world,
  type WorldProbe,
} from './helpers';

// Two deals the other specs only meet by chance: an insurance offer and a split.
//
// No dev flag forces a hand, so each test uses a seed whose first deal is the one it
// needs (found by playing seeds through `tests/sim/harness.ts`), and asserts that deal
// before anything else: if the shoe, the scheduler or the course ever changes what these
// seeds deal, the test fails at its precondition and needs a new seed, not a new answer.
// The answers still come from `__game.hint()`; nothing here knows the book.
const INSURANCE_URL = '/?mute&save=fresh&seed=e2e-4&lesson=u4-open';
const SPLIT_URL = '/?mute&save=fresh&seed=e2e-2&lesson=u5-open';

interface TableProbe {
  /** Rank of the dealer's upcard: 1 is an ace. */
  upcard: number;
  hands: { cards: number; fromSplit: boolean; done: boolean; result: string | null }[];
  item: number;
  last: { item: number; chosen: string; correct: string; right: boolean };
}

function table(page: Page): Promise<TableProbe> {
  return page.evaluate(() => {
    interface T {
      dealer: { rank: number }[];
      hands: { cards: unknown[]; fromSplit: boolean; done: boolean; result: string | null }[];
      item: number;
      last: { item: number; chosen: string; correct: string; right: boolean };
    }
    const t = (window as unknown as { __game: { world: { table: T } } }).__game.world.table;
    return {
      upcard: t.dealer[0]?.rank ?? 0,
      hands: t.hands.map((h) => ({
        cards: h.cards.length,
        fromSplit: h.fromSplit,
        done: h.done,
        result: h.result,
      })),
      item: t.item,
      last: { ...t.last },
    };
  });
}

/** Plays by the book until something is asked (not a wait to skip) or the round is over. */
function untilAsked(page: Page, rounds: number): Promise<WorldProbe | null> {
  return playWhile(
    page,
    (w) =>
      w.rounds > rounds ||
      ((w.tablePhase === 'insurance' || w.tablePhase === 'player') &&
        w.hint !== null &&
        w.hint !== 'next'),
  );
}

for (const answer of ['book', 'other'] as const) {
  test(`insurance: the offer appears, and the ${answer} answer is graded ${
    answer === 'book' ? 'right' : 'wrong'
  }`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(INSURANCE_URL);
    await waitForScene(page, 'GameScene');
    const asked = await untilAsked(page, 0);
    // The precondition: this seed's first deal is an ace up with insurance on offer.
    expect(asked?.rounds, 'in the first round').toBe(0);
    expect(asked?.tablePhase, 'the first thing asked is insurance').toBe('insurance');
    expect((await table(page)).upcard, 'the dealer shows an ace').toBe(1);
    expect(asked?.decisions).toBe(0);

    // The offer is two buttons, each a fair tap target, and the hint is one of them.
    const pair = (await buttons(page)).filter((b) => b.id !== 'book');
    expect(pair.map((b) => b.id).sort()).toEqual(['insure', 'noInsure']);
    for (const b of pair) {
      expect(b.enabled, b.id).toBe(true);
      expect(b.cssH, `${b.id} height`).toBeGreaterThanOrEqual(44);
      expect(b.cssW, `${b.id} width`).toBeGreaterThanOrEqual(44);
    }
    const right = asked?.hint as string;
    expect(pair.map((b) => b.id)).toContain(right);
    const wrong = pair.find((b) => b.id !== right)?.id as string;

    const choice = answer === 'book' ? right : wrong;
    await tapChoice(page, choice);
    await ticks(page);
    const after = await world(page);
    expect(after.tablePhase, 'the tap answered the offer').not.toBe('insurance');
    expect(after.decisions, 'one graded decision').toBe(1);
    const t = await table(page);
    expect(t.last.chosen).toBe(choice);
    expect(t.last.correct, 'graded against what the hint said').toBe(right);
    expect(t.last.right).toBe(answer === 'book');

    // And the round goes on to its end.
    const done = await playWhile(page, (w) => w.rounds > 0);
    expect(done?.rounds).toBe(1);
    expect(errors).toEqual([]);
  });
}

test('split: a pair is split by touch, and both hands are played to the settle', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(SPLIT_URL);
  await waitForScene(page, 'GameScene');
  const asked = await untilAsked(page, 0);
  // The precondition: this seed's first deal is a pair the book splits.
  expect(asked?.rounds, 'in the first round').toBe(0);
  expect(asked?.tablePhase).toBe('player');
  expect(asked?.hint, 'the book splits the first hand dealt').toBe('split');
  expect(asked?.hands).toBe(1);
  const split = (await buttons(page)).find((b) => b.id === 'split');
  expect(split?.enabled, 'SPLIT is lit').toBe(true);

  await tapChoice(page, 'split');
  await ticks(page);
  const two = await table(page);
  expect(two.hands.length, 'two hands after the split').toBe(2);
  expect(two.hands.map((h) => h.fromSplit)).toEqual([true, true]);
  expect(two.last.chosen).toBe('split');
  expect(two.last.right).toBe(true);

  // Both hands by the book, until the results are on show (the cards lie until the next deal).
  const settled = await playWhile(page, (w) => w.tablePhase === 'settle' || w.rounds > 0);
  expect(settled?.hands).toBe(2);
  const end = await table(page);
  expect(end.hands.length).toBe(2);
  for (const [i, h] of end.hands.entries()) {
    expect(h.cards, `hand ${i + 1} was dealt its second card`).toBeGreaterThanOrEqual(2);
    expect(h.done, `hand ${i + 1} is finished`).toBe(true);
    expect(h.result, `hand ${i + 1} has a result`).not.toBeNull();
  }
  // More was decided than the split itself: both hands were played.
  expect(settled?.decisions).toBeGreaterThan(1);

  const done = await playWhile(page, (w) => w.rounds > 0);
  expect(done?.rounds, 'the round is over').toBe(1);
  expect(done?.counted, 'and it counted').toBe(1);
  expect(errors).toEqual([]);
});
