import { describe, expect, it } from 'vitest';
import { bookAction, cellId, cellOf, colOf, INSURANCE_ITEM, rowIndex } from '../../content/book';
import { RULES, SHOE_SIZE, hiLo, isNatural, rankValue } from '../../content/rules';
import { TIMING } from '../../content/timing';
import type { GameEvents } from '../../engine/events';
import { createRng } from '../../engine/rng';
import { ACTIONS, type Action, type Card, type Choice, type Hand } from '../../sim/types';
import { createWorld, type World } from '../../sim/world';
import { pullRank } from '../cards';
import { abandonRound, FAIR_DEAL, newShoe, requestDeal, tableModule, type DealPlan } from './index';

const DT = 1 / 60;
const EPS = 1e-9;
const system = tableModule.systems![0]!;

const TABLE_EVENTS = [
  'shuffled',
  'handStarted',
  'cardDealt',
  'holeRevealed',
  'insuranceOffered',
  'decisionGraded',
  'handSplit',
  'handSettled',
  'roundOver',
] as const satisfies readonly (keyof GameEvents)[];

interface Logged {
  type: string;
  time: number;
  payload: unknown;
}

function record(w: World): Logged[] {
  const log: Logged[] = [];
  for (const type of [...TABLE_EVENTS, 'sfx'] as const) {
    w.events.on(type, (payload) => log.push({ type, time: w.time, payload: { ...payload } }));
  }
  return log;
}

function of<K extends keyof GameEvents>(log: Logged[], type: K): GameEvents[K][] {
  return log.filter((e) => e.type === type).map((e) => e.payload as GameEvents[K]);
}

function sfxIds(log: Logged[]): string[] {
  return of(log, 'sfx').map((e) => e.id);
}

function step(w: World, choice: Choice | null = null): void {
  w.tick++;
  w.time += DT;
  w.input.choice = choice;
  system.update(w, DT);
  w.input.choice = null;
}

/** Steps until `pred` holds; fails after `maxSeconds`. Returns the seconds it took. */
function until(w: World, pred: () => boolean, maxSeconds = 20): number {
  const start = w.time;
  while (!pred()) {
    if (w.time - start > maxSeconds) throw new Error(`stuck in ${w.table.phase}`);
    step(w);
  }
  return w.time - start;
}

function plan(p1: number, p2: number, up: number, patch: Partial<DealPlan> = {}): DealPlan {
  return { p1, p2, up, item: -1, insurance: false, noDealerBlackjack: true, ...patch };
}

/**
 * Starts a scripted round: the plan's three cards, then `rest` in the order the shoe
 * gives them out (hole card first, then every hit and dealer draw).
 */
function script(w: World, p: DealPlan, rest: readonly number[]): void {
  expect(requestDeal(w, p)).toBe(true);
  const t = w.table;
  for (let i = 0; i < rest.length; i++) {
    expect(pullRank(t.shoe, t.shoePos + 3 + i, rest[i] as number)).toBe(true);
  }
}

function toPhase(w: World, phase: string): void {
  until(w, () => w.table.phase === phase);
}

/** Presses `choice` and returns once the feedback has passed (pressing `next` through a wrong one). */
function act(w: World, choice: Choice): void {
  step(w, choice);
  while (w.table.phase === 'feedback') step(w, 'next');
}

/** The book's play for the pending decision, looked up, never spelled out. */
function book(w: World): Action {
  return bookAction(w.table.item, w.table.legal.double);
}

function notBook(w: World): Action {
  const right = book(w);
  return ACTIONS.find((a) => a !== right && w.table.legal[a]) as Action;
}

function ranks(cards: readonly Card[]): number[] {
  return cards.map((c) => c.rank);
}

function setup(seed = 'table'): { w: World; log: Logged[] } {
  const w = createWorld({ seed });
  const log = record(w);
  return { w, log };
}

describe('newShoe', () => {
  it('shuffles a full shoe and announces it', () => {
    const { w, log } = setup();
    newShoe(w);
    expect(w.table.shoe.length).toBe(SHOE_SIZE);
    expect(w.table.shoePos).toBe(0);
    expect(w.table.runningCount).toBe(0);
    expect(of(log, 'shuffled')).toEqual([{ burned: 0, running: 0 }]);
    expect(sfxIds(log)).toEqual(['shuffle']);
    // Shuffled: not in factory order.
    expect(ranks(w.table.shoe.slice(0, 13))).not.toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
  });

  it('burns cards into the tray and leaves their count', () => {
    const { w, log } = setup();
    w.table.shuffleDue = true;
    newShoe(w, 100);
    const t = w.table;
    let sum = 0;
    for (let i = 0; i < 100; i++) sum += hiLo((t.shoe[i] as Card).rank);
    expect(t.shoePos).toBe(100);
    expect(t.runningCount).toBe(sum);
    expect(t.shuffleDue).toBe(false);
    expect(of(log, 'shuffled')).toEqual([{ burned: 100, running: sum }]);
  });
});

describe('requestDeal', () => {
  it('shuffles an empty shoe first, then starts the round', () => {
    const { w, log } = setup();
    expect(requestDeal(w, plan(10, 6, 9, { item: 42 }))).toBe(true);
    expect(w.table.phase).toBe('deal');
    expect(log.map((e) => e.type)).toEqual(['shuffled', 'sfx', 'handStarted', 'sfx']);
    expect(of(log, 'handStarted')).toEqual([{ item: 42 }]);
    expect(sfxIds(log)).toEqual(['shuffle', 'chip']);
  });

  it('is refused while a round is on, and once the lesson is over', () => {
    const { w } = setup();
    expect(requestDeal(w)).toBe(true);
    expect(requestDeal(w)).toBe(false);
    const { w: w2 } = setup();
    w2.phase = 'over';
    expect(requestDeal(w2)).toBe(false);
    expect(w2.table.phase).toBe('idle');
  });

  it('deals player, dealer up, player, dealer hole, with the planned ranks', () => {
    const { w, log } = setup();
    script(w, plan(10, 6, 9), [5]);
    toPhase(w, 'player');
    const dealt = of(log, 'cardDealt');
    expect(dealt.map((d) => [d.to, d.hand, d.index, d.rank, d.faceUp])).toEqual([
      ['player', 0, 0, 10, true],
      ['dealer', 0, 0, 9, true],
      ['player', 0, 1, 6, true],
      ['dealer', 0, 1, 5, false],
    ]);
    expect(sfxIds(log).filter((id) => id === 'card').length).toBe(4);
    expect(w.table.holeHidden).toBe(true);
    // The hole card is not counted until it is turned.
    expect(w.table.runningCount).toBe(hiLo(10) + hiLo(9) + hiLo(6));
  });

  it('keeps the shoe whole when it stacks', () => {
    const { w } = setup();
    const census = (): Map<string, number> => {
      const m = new Map<string, number>();
      for (const c of w.table.shoe) m.set(c.rank + c.suit, (m.get(c.rank + c.suit) ?? 0) + 1);
      return m;
    };
    for (let i = 0; i < 40; i++) {
      requestDeal(w, plan(1 + (i % 13), 1 + ((i * 5) % 13), 1 + ((i * 3) % 13)));
      expect(w.table.shoe.length).toBe(SHOE_SIZE);
      const m = census();
      expect(m.size).toBe(52);
      for (const n of m.values()) expect(n).toBe(RULES.decks);
      abandonRound(w);
    }
  });

  it('falls back to a card of the same value when the exact rank is gone', () => {
    const { w } = setup();
    newShoe(w);
    const t = w.table;
    // Push every king behind the deal position by burning past them.
    const kings: Card[] = t.shoe.filter((c) => c.rank === 13);
    const others: Card[] = t.shoe.filter((c) => c.rank !== 13);
    t.shoe = [...kings, ...others];
    t.shoePos = kings.length;
    script(w, plan(13, 13, 6, { noDealerBlackjack: false }), []);
    const pos = t.shoePos;
    expect(rankValue((t.shoe[pos] as Card).rank)).toBe(10);
    expect((t.shoe[pos] as Card).rank).not.toBe(13);
    expect(rankValue((t.shoe[pos + 2] as Card).rank)).toBe(10);
  });

  it('swaps a hole card that would give the dealer a natural', () => {
    const { w } = setup();
    newShoe(w);
    const t = w.table;
    expect(pullRank(t.shoe, 3, 13)).toBe(true);
    requestDeal(w, plan(10, 7, 1));
    expect((t.shoe[1] as Card).rank).toBe(1);
    expect(isNatural([t.shoe[1] as Card, t.shoe[3] as Card])).toBe(false);

    // Without the flag the natural stands.
    const { w: w2 } = setup();
    newShoe(w2);
    pullRank(w2.table.shoe, 3, 13);
    requestDeal(w2, plan(10, 7, 1, { noDealerBlackjack: false }));
    expect((w2.table.shoe[3] as Card).rank).toBe(13);
  });
});

describe('a round of each kind', () => {
  it('stand: the dealer draws and the hand settles', () => {
    const { w, log } = setup();
    script(w, plan(10, 7, 6), [10, 10]);
    toPhase(w, 'player');
    const t = w.table;
    expect(t.item).toBe(cellId(rowIndex('H17'), colOf(6)));
    expect(t.legal).toEqual({ hit: true, stand: true, double: true, split: false });
    const choice = book(w);
    step(w, 'stand');
    expect(t.phase).toBe('feedback');
    expect(t.legal).toEqual({ hit: false, stand: false, double: false, split: false });
    expect(t.item).toBe(-1);
    expect(of(log, 'decisionGraded')).toEqual([
      {
        item: cellId(rowIndex('H17'), colOf(6)),
        hand: 0,
        chosen: 'stand',
        correct: choice,
        right: choice === 'stand',
      },
    ]);
    toPhase(w, 'dealer');
    toPhase(w, 'settle');
    expect(ranks(t.dealer)).toEqual([6, 10, 10]);
    expect(t.holeHidden).toBe(false);
    expect(of(log, 'holeRevealed')).toEqual([{ rank: 10, suit: (t.dealer[1] as Card).suit }]);
    expect(of(log, 'handSettled')).toEqual([{ hand: 0, result: 'win', net: 1 }]);
    expect((t.hands[0] as Hand).result).toBe('win');
    toPhase(w, 'idle');
    expect(of(log, 'roundOver')).toEqual([
      { net: 1, graded: 1, wrong: choice === 'stand' ? 0 : 1, best: 'win' },
    ]);
    expect(t.rounds).toBe(1);
    expect(sfxIds(log)).toContain('flip');
    expect(sfxIds(log).filter((id) => ['win', 'lose', 'push', 'blackjack'].includes(id))).toEqual([
      'win',
    ]);
  });

  it('hit to bust: the dealer shows the hole card and draws nothing', () => {
    const { w, log } = setup();
    script(w, plan(10, 6, 10), [7, 10, 2]);
    toPhase(w, 'player');
    act(w, 'hit');
    const t = w.table;
    expect((t.hands[0] as Hand).done).toBe(true);
    toPhase(w, 'settle');
    expect(ranks(t.dealer)).toEqual([10, 7]);
    expect(t.holeHidden).toBe(false);
    expect(of(log, 'handSettled')).toEqual([{ hand: 0, result: 'bust', net: -1 }]);
    toPhase(w, 'idle');
    expect(of(log, 'roundOver')[0]).toMatchObject({ net: -1, graded: 1, best: 'bust' });
    expect(sfxIds(log)).toContain('lose');
  });

  it('double: one card, then the hand is done, at twice the stake', () => {
    const { w, log } = setup();
    script(w, plan(5, 6, 6), [10, 10, 10]);
    toPhase(w, 'player');
    act(w, 'double');
    const hand = w.table.hands[0] as Hand;
    expect(ranks(hand.cards)).toEqual([5, 6, 10]);
    expect(hand.doubled).toBe(true);
    expect(hand.done).toBe(true);
    expect(w.table.phase).toBe('dealer');
    toPhase(w, 'idle');
    expect(of(log, 'handSettled')).toEqual([{ hand: 0, result: 'win', net: 2 }]);
    expect(of(log, 'roundOver')[0]).toMatchObject({ net: 2, graded: 1 });
  });

  it('split: two hands, played left to right, graded on their own cells', () => {
    const { w, log } = setup();
    // 8,8 v 6 → [8,3] and [8,10]; the dealer has 16 and draws a ten.
    script(w, plan(8, 8, 6), [10, 3, 10, 10]);
    toPhase(w, 'player');
    const t = w.table;
    expect(t.item).toBe(cellId(rowIndex('P8'), colOf(6)));
    expect(t.legal.split).toBe(true);
    const before = log.length;
    step(w, 'split');
    expect(log.slice(before).map((e) => e.type)).toEqual([
      'decisionGraded',
      'sfx',
      'handSplit',
      'cardDealt',
      'sfx',
      'cardDealt',
      'sfx',
    ]);
    expect(t.hands.map((h) => ranks(h.cards))).toEqual([
      [8, 3],
      [8, 10],
    ]);
    expect(t.hands.every((h) => h.fromSplit)).toBe(true);
    expect(
      of(log, 'cardDealt')
        .slice(-2)
        .map((d) => [d.hand, d.index]),
    ).toEqual([
      [0, 1],
      [1, 1],
    ]);
    toPhase(w, 'player');
    expect(t.active).toBe(0);
    expect(t.item).toBe(cellId(rowIndex('H11'), colOf(6)));
    expect(t.legal).toEqual({ hit: true, stand: true, double: true, split: false });
    act(w, 'stand');
    expect(t.phase).toBe('player');
    expect(t.active).toBe(1);
    expect(t.item).toBe(cellId(rowIndex('H17'), colOf(6)));
    act(w, 'stand');
    expect(t.phase).toBe('dealer');
    toPhase(w, 'idle');
    expect(of(log, 'decisionGraded').map((g) => g.hand)).toEqual([0, 0, 1]);
    expect(of(log, 'handSettled')).toEqual([
      { hand: 0, result: 'win', net: 1 },
      { hand: 1, result: 'win', net: 1 },
    ]);
    expect(of(log, 'roundOver')[0]).toMatchObject({ net: 2, graded: 3, best: 'win' });
  });

  it('refuses a second split', () => {
    const { w, log } = setup();
    script(w, plan(8, 8, 6), [10, 8, 8]);
    toPhase(w, 'player');
    act(w, 'split');
    const t = w.table;
    expect(ranks((t.hands[0] as Hand).cards)).toEqual([8, 8]);
    expect(t.legal.split).toBe(false);
    // Not a pair any more: two eights that can't be split are a hard 16.
    expect(t.item).toBe(cellId(rowIndex('H16'), colOf(6)));
    step(w, 'split');
    expect(t.phase).toBe('player');
    expect(t.hands.length).toBe(2);
    expect(of(log, 'handSplit').length).toBe(1);
    expect(of(log, 'decisionGraded').length).toBe(1);
  });

  it('split aces: one card each and no more decisions', () => {
    const { w, log } = setup();
    script(w, plan(1, 1, 6), [10, 10, 9, 10]);
    toPhase(w, 'player');
    act(w, 'split');
    const t = w.table;
    expect(t.hands.map((h) => ranks(h.cards))).toEqual([
      [1, 10],
      [1, 9],
    ]);
    expect(t.hands.every((h) => h.done)).toBe(true);
    expect(t.phase).toBe('dealer');
    toPhase(w, 'idle');
    // A split ace and a ten is 21, not a blackjack.
    expect(of(log, 'handSettled')).toEqual([
      { hand: 0, result: 'win', net: 1 },
      { hand: 1, result: 'win', net: 1 },
    ]);
    expect(of(log, 'roundOver')[0]).toMatchObject({ net: 2, graded: 1, best: 'win' });
  });

  it('player blackjack: settled at once with no decision', () => {
    const { w, log } = setup();
    script(w, plan(1, 13, 5), [9]);
    until(w, () => w.table.phase !== 'deal');
    const t = w.table;
    expect(t.phase).toBe('settle');
    expect(t.holeHidden).toBe(false);
    expect(t.runningCount).toBe(hiLo(1) + hiLo(13) + hiLo(5) + hiLo(9));
    expect(of(log, 'holeRevealed').length).toBe(1);
    expect(of(log, 'handSettled')).toEqual([
      { hand: 0, result: 'blackjack', net: RULES.blackjackPays },
    ]);
    toPhase(w, 'idle');
    expect(of(log, 'decisionGraded')).toEqual([]);
    expect(of(log, 'roundOver')).toEqual([
      { net: RULES.blackjackPays, graded: 0, wrong: 0, best: 'blackjack' },
    ]);
    expect(sfxIds(log)).toContain('blackjack');
  });

  it('dealer blackjack without insurance: the peek ends the round', () => {
    const { w, log } = setup();
    script(w, plan(10, 9, 1, { noDealerBlackjack: false }), [13]);
    until(w, () => w.table.phase !== 'deal');
    expect(w.table.phase).toBe('settle');
    expect(of(log, 'insuranceOffered')).toEqual([]);
    expect(of(log, 'holeRevealed')).toEqual([{ rank: 13, suit: (w.table.dealer[1] as Card).suit }]);
    expect(sfxIds(log)).toContain('flip');
    toPhase(w, 'idle');
    expect(of(log, 'roundOver')).toEqual([{ net: -1, graded: 0, wrong: 0, best: 'lose' }]);
  });

  it('dealer blackjack under a ten is caught by the peek too', () => {
    const { w, log } = setup();
    script(w, plan(10, 9, 12, { noDealerBlackjack: false, insurance: true }), [1]);
    until(w, () => w.table.phase !== 'deal');
    expect(w.table.phase).toBe('settle');
    expect(of(log, 'insuranceOffered')).toEqual([]);
    expect(of(log, 'handSettled')).toEqual([{ hand: 0, result: 'lose', net: -1 }]);
  });

  it('insurance taken against a dealer blackjack: graded wrong, and it pays', () => {
    const { w, log } = setup();
    script(w, plan(10, 9, 1, { noDealerBlackjack: false, insurance: true }), [13]);
    toPhase(w, 'insurance');
    const t = w.table;
    expect(of(log, 'insuranceOffered').length).toBe(1);
    expect(t.item).toBe(INSURANCE_ITEM);
    expect(t.legal).toEqual({ hit: false, stand: false, double: false, split: false });
    step(w, 'hit');
    step(w, 'next');
    expect(t.phase).toBe('insurance');
    step(w, 'insure');
    expect(t.phase).toBe('feedback');
    expect(of(log, 'decisionGraded')).toEqual([
      { item: INSURANCE_ITEM, hand: 0, chosen: 'insure', correct: 'noInsure', right: false },
    ]);
    expect(t.last).toEqual({
      item: INSURANCE_ITEM,
      chosen: 'insure',
      correct: 'noInsure',
      right: false,
      hand: 0,
    });
    expect(sfxIds(log)).toContain('wrong');
    until(w, () => t.phase !== 'feedback');
    expect(t.phase).toBe('settle');
    toPhase(w, 'idle');
    // -1 on the hand, half a unit insured at 2:1.
    expect(of(log, 'roundOver')).toEqual([{ net: 0, graded: 1, wrong: 1, best: 'lose' }]);
  });

  it('insurance declined against a dealer blackjack: graded right, the hand loses', () => {
    const { w, log } = setup();
    script(w, plan(10, 9, 1, { noDealerBlackjack: false, insurance: true }), [13]);
    toPhase(w, 'insurance');
    step(w, 'noInsure');
    expect(of(log, 'decisionGraded')[0]).toMatchObject({ item: INSURANCE_ITEM, right: true });
    expect(sfxIds(log)).toContain('correct');
    toPhase(w, 'idle');
    expect(of(log, 'roundOver')).toEqual([{ net: -1, graded: 1, wrong: 0, best: 'lose' }]);
  });

  it('insurance taken with no dealer blackjack costs half a unit and play goes on', () => {
    const { w, log } = setup();
    script(w, plan(10, 9, 1, { insurance: true }), [6, 5, 5]);
    toPhase(w, 'insurance');
    act(w, 'insure');
    const t = w.table;
    expect(t.phase).toBe('player');
    expect(t.holeHidden).toBe(true);
    expect(t.item).toBe(cellId(rowIndex('H17'), colOf(1)));
    act(w, 'stand');
    toPhase(w, 'idle');
    // Dealer: A,6 is a soft 17 and stands; 19 beats it.
    expect(ranks(t.dealer)).toEqual([1, 6]);
    expect(of(log, 'roundOver')[0]).toMatchObject({ net: 0.5, graded: 2, best: 'win' });
  });

  it('an ace up with no insurance in the plan asks nothing', () => {
    const { w, log } = setup();
    script(w, plan(10, 9, 1), [6]);
    toPhase(w, 'player');
    expect(of(log, 'insuranceOffered')).toEqual([]);
  });

  it('push', () => {
    const { w, log } = setup();
    script(w, plan(10, 8, 10), [8]);
    toPhase(w, 'player');
    act(w, 'stand');
    toPhase(w, 'idle');
    expect(of(log, 'handSettled')).toEqual([{ hand: 0, result: 'push', net: 0 }]);
    expect(of(log, 'roundOver')[0]).toMatchObject({ net: 0, best: 'push' });
    expect(sfxIds(log)).toContain('push');
  });
});

describe('grading', () => {
  it('is right for the book play and wrong for anything else, on the first decision', () => {
    for (const [p1, p2, up] of [
      [10, 6, 10],
      [5, 6, 6],
      [8, 8, 9],
      [1, 7, 3],
      [10, 2, 2],
    ] as const) {
      for (const pickBook of [true, false]) {
        const { w, log } = setup(`g${p1}${p2}${up}`);
        script(w, plan(p1, p2, up), [7]);
        toPhase(w, 'player');
        const t = w.table;
        const hand = t.hands[0] as Hand;
        const item = cellOf(hand.cards, up, t.legal.split);
        expect(t.item).toBe(item);
        const correct = book(w);
        const chosen = pickBook ? correct : notBook(w);
        step(w, chosen);
        expect(of(log, 'decisionGraded')).toEqual([
          { item, hand: 0, chosen, correct, right: pickBook },
        ]);
        expect(t.last).toEqual({ item, chosen, correct, right: pickBook, hand: 0 });
        expect(hand.graded).toBe(1);
        expect(hand.wrong).toBe(pickBook ? 0 : 1);
        expect(sfxIds(log)).toContain(pickBook ? 'correct' : 'wrong');
        expect(sfxIds(log)).not.toContain(pickBook ? 'wrong' : 'correct');
      }
    }
  });

  it('grades a third-card decision on its own cell, where double is not legal', () => {
    for (const pickBook of [true, false]) {
      const { w, log } = setup();
      // 5,3 v 10, then an 8: hard 16 against a ten.
      script(w, plan(5, 3, 10), [7, 8, 2, 10]);
      toPhase(w, 'player');
      act(w, 'hit');
      const t = w.table;
      expect(t.phase).toBe('player');
      expect(t.item).toBe(cellId(rowIndex('H16'), colOf(10)));
      expect(t.legal).toEqual({ hit: true, stand: true, double: false, split: false });
      step(w, 'double');
      expect(t.phase).toBe('player');
      expect(of(log, 'decisionGraded').length).toBe(1);
      const correct = bookAction(t.item, false);
      const chosen = pickBook ? correct : notBook(w);
      step(w, chosen);
      expect(of(log, 'decisionGraded')[1]).toEqual({
        item: cellId(rowIndex('H16'), colOf(10)),
        hand: 0,
        chosen,
        correct,
        right: pickBook,
      });
      expect((t.hands[0] as Hand).graded).toBe(2);
    }
  });

  it('resolves a double cell to its fallback once doubling is off', () => {
    const { w, log } = setup();
    // 2,3 v 6, then a 6: hard 11 on three cards.
    script(w, plan(2, 3, 6), [10, 6, 10, 10]);
    toPhase(w, 'player');
    act(w, 'hit');
    const item = cellId(rowIndex('H11'), colOf(6));
    expect(w.table.item).toBe(item);
    expect(bookAction(item, true)).toBe('double');
    const correct = bookAction(item, false);
    step(w, correct);
    expect(of(log, 'decisionGraded')[1]).toMatchObject({ item, correct, right: true });
  });

  it('ignores choices that are not legal actions', () => {
    const { w, log } = setup();
    script(w, plan(10, 6, 10), [7]);
    toPhase(w, 'player');
    for (const c of ['split', 'next', 'book', 'insure', 'noInsure', 'opt0'] as const) step(w, c);
    expect(w.table.phase).toBe('player');
    expect(of(log, 'decisionGraded')).toEqual([]);
  });

  it('a hand that reaches 21 is done without a decision', () => {
    const { w } = setup();
    script(w, plan(5, 6, 10), [7, 10]);
    toPhase(w, 'player');
    act(w, 'hit');
    expect((w.table.hands[0] as Hand).done).toBe(true);
    expect(w.table.phase).toBe('dealer');
  });
});

describe('timings', () => {
  it('deals the cards one gap apart', () => {
    const { w, log } = setup();
    script(w, plan(10, 6, 9), [5]);
    toPhase(w, 'player');
    const times = log.filter((e) => e.type === 'cardDealt').map((e) => e.time);
    expect(times.length).toBe(4);
    for (let i = 1; i < 4; i++) {
      const gap = (times[i] as number) - (times[i - 1] as number);
      expect(Math.abs(gap - TIMING.dealGap)).toBeLessThanOrEqual(DT + EPS);
    }
    // No drift: the fourth card is three gaps after the first, to the tick.
    expect(
      Math.abs((times[3] as number) - (times[0] as number) - 3 * TIMING.dealGap),
    ).toBeLessThanOrEqual(DT + EPS);
  });

  it('shows right feedback for its time; `next` does not shorten it', () => {
    const { w } = setup();
    script(w, plan(10, 6, 9), [5, 5]);
    toPhase(w, 'player');
    step(w, book(w));
    const start = w.time;
    while (w.table.phase === 'feedback') step(w, 'next');
    expect(w.time - start).toBeGreaterThanOrEqual(TIMING.feedbackRight - EPS);
    expect(w.time - start).toBeLessThanOrEqual(TIMING.feedbackRight + DT + EPS);
  });

  it('holds wrong feedback for its minimum, then lets `next` end it', () => {
    const { w } = setup();
    script(w, plan(10, 6, 9), [5, 5]);
    toPhase(w, 'player');
    step(w, notBook(w));
    const start = w.time;
    while (w.table.phase === 'feedback') step(w, 'next');
    expect(w.time - start).toBeGreaterThanOrEqual(TIMING.feedbackWrongMin - EPS);
    expect(w.time - start).toBeLessThanOrEqual(TIMING.feedbackWrongMin + DT + EPS);
  });

  it('ends wrong feedback by itself at the maximum', () => {
    const { w } = setup();
    script(w, plan(10, 6, 9), [5, 5]);
    toPhase(w, 'player');
    step(w, notBook(w));
    const took = until(w, () => w.table.phase !== 'feedback');
    expect(took).toBeGreaterThanOrEqual(TIMING.feedbackWrongMax - EPS);
    expect(took).toBeLessThanOrEqual(TIMING.feedbackWrongMax + DT + EPS);
  });

  it('paces the dealer: reveal, draws, settle, gap', () => {
    const { w, log } = setup();
    // 10,8 stands; the dealer has 2,3 and draws 4, 5, 6 to make 20.
    script(w, plan(10, 8, 2), [3, 4, 5, 6]);
    toPhase(w, 'player');
    step(w, 'stand');
    toPhase(w, 'dealer');
    const start = w.time;
    toPhase(w, 'idle');
    const at = (type: string): number[] =>
      log.filter((e) => e.type === type && e.time >= start).map((e) => e.time - start);
    const near = (a: number, b: number): void =>
      expect(Math.abs(a - b)).toBeLessThanOrEqual(DT + EPS);
    near(at('holeRevealed')[0] as number, TIMING.holeReveal);
    const draws = at('cardDealt');
    expect(draws.length).toBe(3);
    draws.forEach((time, i) => near(time, TIMING.holeReveal + (i + 1) * TIMING.dealerGap));
    const settled = TIMING.holeReveal + 4 * TIMING.dealerGap;
    near(at('handSettled')[0] as number, settled);
    expect(
      Math.abs((at('roundOver')[0] as number) - (settled + TIMING.settle + TIMING.handGap)),
    ).toBeLessThanOrEqual(3 * DT);
    expect(ranks(w.table.dealer)).toEqual([2, 3, 4, 5, 6]);
  });

  it('`next` plays the dealer out at once, then ends the settle and the gap', () => {
    const { w, log } = setup();
    script(w, plan(10, 8, 2), [3, 4, 5, 6]);
    toPhase(w, 'player');
    step(w, 'stand');
    toPhase(w, 'dealer');
    step(w, 'next');
    const t = w.table;
    expect(t.phase).toBe('settle');
    expect(ranks(t.dealer)).toEqual([2, 3, 4, 5, 6]);
    expect(t.holeHidden).toBe(false);
    expect(of(log, 'handSettled')).toEqual([{ hand: 0, result: 'lose', net: -1 }]);
    step(w, 'next');
    expect(t.phase).toBe('settle');
    step(w, 'next');
    expect(t.phase).toBe('idle');
    expect(of(log, 'roundOver').length).toBe(1);
  });

  it('counts seconds in the phase', () => {
    const { w } = setup();
    script(w, plan(10, 6, 9), [5]);
    toPhase(w, 'player');
    expect(w.table.phaseT).toBe(0);
    for (let i = 0; i < 30; i++) step(w);
    expect(w.table.phaseT).toBeCloseTo(0.5, 6);
  });
});

describe('stopping', () => {
  it('abandonRound goes idle with no roundOver and leaves the cards', () => {
    const { w, log } = setup();
    script(w, plan(10, 6, 9), [5]);
    toPhase(w, 'player');
    step(w, 'stand');
    abandonRound(w);
    const t = w.table;
    expect(t.phase).toBe('idle');
    expect(t.item).toBe(-1);
    expect(t.rounds).toBe(0);
    expect(t.hands.length).toBe(1);
    for (let i = 0; i < 600; i++) step(w);
    expect(of(log, 'roundOver')).toEqual([]);
    expect(of(log, 'handSettled')).toEqual([]);
    // The next deal clears what was left.
    expect(requestDeal(w, plan(9, 9, 9))).toBe(true);
    expect(t.dealer.length).toBe(0);
    expect(t.hands.length).toBe(1);
    expect((t.hands[0] as Hand).cards.length).toBe(0);
    expect(t.holeHidden).toBe(true);
  });

  it('freezes while the lesson is not in play', () => {
    const { w, log } = setup();
    script(w, plan(10, 6, 9), [5]);
    toPhase(w, 'player');
    w.phase = 'over';
    const events = log.length;
    for (let i = 0; i < 120; i++) step(w, 'stand');
    expect(w.table.phase).toBe('player');
    expect(w.table.phaseT).toBe(0);
    expect(log.length).toBe(events);
  });

  it('marks the shuffle due at the cut card and reshuffles on the next deal', () => {
    const { w, log } = setup();
    newShoe(w, RULES.cutCard - 5);
    script(w, plan(10, 8, 10), [8]);
    toPhase(w, 'player');
    act(w, 'stand');
    toPhase(w, 'idle');
    expect(w.table.shoePos).toBeLessThan(RULES.cutCard);
    expect(w.table.shuffleDue).toBe(false);
    for (let i = 0; i < 2 && !w.table.shuffleDue; i++) {
      script(w, plan(10, 8, 10), [8]);
      toPhase(w, 'player');
      act(w, 'stand');
      toPhase(w, 'idle');
    }
    expect(w.table.shuffleDue).toBe(true);
    const shuffles = of(log, 'shuffled').length;
    requestDeal(w);
    expect(of(log, 'shuffled').length).toBe(shuffles + 1);
    expect(of(log, 'shuffled').at(-1)).toEqual({ burned: 0, running: 0 });
    expect(w.table.shoePos).toBe(0);
    expect(w.table.shuffleDue).toBe(false);
    expect(w.table.runningCount).toBe(0);
  });
});

/** Plays `rounds` rounds with random legal choices; checks the count on every tick. */
function randomRun(seed: string, rounds: number): { w: World; log: Logged[] } {
  const { w, log } = setup(seed);
  const pick = createRng(seed + '#player');
  const t = w.table;
  let seen = 0;
  w.events.on('shuffled', (e) => (seen = e.running));
  w.events.on('cardDealt', (e) => {
    if (e.faceUp) seen += hiLo(e.rank);
  });
  w.events.on('holeRevealed', (e) => (seen += hiLo(e.rank)));
  const legal: Choice[] = [];
  let guard = 0;
  while (t.rounds < rounds) {
    if (++guard > rounds * 3000) throw new Error(`stuck in ${t.phase}`);
    let choice: Choice | null = null;
    if (t.phase === 'idle') {
      const stacked = pick.chance(0.5);
      const p: DealPlan = stacked
        ? plan(pick.int(1, 13), pick.int(1, 13), pick.int(1, 13), {
            insurance: true,
            noDealerBlackjack: pick.chance(0.5),
          })
        : { ...FAIR_DEAL, insurance: pick.chance(0.5) };
      expect(requestDeal(w, p)).toBe(true);
    } else if (t.phase === 'player') {
      legal.length = 0;
      for (const a of ACTIONS) if (t.legal[a]) legal.push(a);
      choice = pick.pick(legal);
    } else if (t.phase === 'insurance') {
      choice = pick.chance(0.5) ? 'insure' : 'noInsure';
    } else if (pick.chance(0.2)) {
      choice = 'next';
    }
    step(w, choice);
    if (t.runningCount !== seen)
      throw new Error(`count ${t.runningCount} != ${seen} at tick ${w.tick}`);
  }
  return { w, log };
}

describe('long runs', () => {
  it('plays 200 random rounds with a true running count, across reshuffles', () => {
    const { w, log } = randomRun('long', 200);
    const t = w.table;
    expect(t.phase).toBe('idle');
    expect(t.rounds).toBe(200);
    expect(of(log, 'roundOver').length).toBe(200);
    expect(of(log, 'handStarted').length).toBe(200);
    const shuffles = of(log, 'shuffled');
    expect(shuffles.length).toBeGreaterThan(2);
    for (const s of shuffles) expect(s).toEqual({ burned: 0, running: 0 });
    // Every table event was emitted along the way.
    const types = new Set(log.map((e) => e.type));
    for (const type of TABLE_EVENTS) expect(types.has(type), type).toBe(true);
    for (const id of [
      'shuffle',
      'chip',
      'card',
      'flip',
      'correct',
      'wrong',
      'win',
      'lose',
      'push',
      'blackjack',
    ]) {
      expect(sfxIds(log), id).toContain(id);
    }
    // Each round's totals agree with its own events.
    let graded = 0;
    let wrong = 0;
    let net = 0;
    for (const e of log) {
      if (e.type === 'decisionGraded') {
        graded++;
        if (!(e.payload as GameEvents['decisionGraded']).right) wrong++;
      } else if (e.type === 'handSettled') {
        net += (e.payload as GameEvents['handSettled']).net;
      } else if (e.type === 'roundOver') {
        const r = e.payload as GameEvents['roundOver'];
        expect(r.graded).toBe(graded);
        expect(r.wrong).toBe(wrong);
        // Insurance is the only money outside the hands: -0.5, or +1 against a blackjack.
        expect([0, -0.5, 1]).toContain(r.net - net);
        graded = 0;
        wrong = 0;
        net = 0;
      }
    }
    expect(t.shoe.length).toBe(SHOE_SIZE);
  });

  it('is deterministic: the same seed and choices give the same event log', () => {
    const a = randomRun('same', 60).log;
    const b = randomRun('same', 60).log;
    expect(b).toEqual(a);
    const c = randomRun('other', 60).log;
    expect(c).not.toEqual(a);
  });
});
