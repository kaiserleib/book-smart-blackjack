import { describe, expect, it } from 'vitest';
import { INSURANCE_ITEM, itemName } from '../../content/book';
import type { GameEvents } from '../../engine/events';
import { fxFor, fxModule, PK } from '../../gfx/fx';
import { setTable } from '../../sim/fixtures';
import { createGame, type Game } from '../game';
import {
  BET_Y,
  CASCADE_TIME,
  DEALER_X,
  DEALER_Y,
  FLASH_TIME,
  HAND_Y,
  TICK_TIME,
  flawlessTest,
  handX,
  juiceFor,
  juiceModule,
  popScale,
  showing,
  type Juice,
} from './index';

const DT = 1 / 60;
const ITEM = 84;
const RIGHT = { item: ITEM, hand: 0, chosen: 'hit', correct: 'hit', right: true } as const;
const WRONG = { item: ITEM, hand: 0, chosen: 'stand', correct: 'hit', right: false } as const;

type Logged = { [K in keyof GameEvents]: [K, GameEvents[K]] }[keyof GameEvents];

function setup(lessonId = 'u1-open', withFx = false): { g: Game; s: Juice; log: Logged[] } {
  const g = createGame({
    seed: 'juice-test',
    lessonId,
    modules: withFx ? [fxModule, juiceModule] : [juiceModule],
  });
  setTable(g.world, { dealer: [10, 6], hands: [[10, 6]] });
  const log: Logged[] = [];
  for (const type of ['shake', 'haptic', 'toast', 'hitstop', 'sfx', 'vigSays'] as const) {
    g.world.events.on(type, (p) => log.push([type, { ...p }] as Logged));
  }
  return { g, s: juiceFor(g.world) as Juice, log };
}

function steps(g: Game, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) g.step(DT);
}

describe('hand positions', () => {
  it('one hand sits in the middle, two either side', () => {
    expect(handX(0, 1)).toBe(120);
    expect(handX(0, 2)).toBe(66);
    expect(handX(1, 2)).toBe(174);
    expect(HAND_Y).toBe(172);
  });
});

describe('popScale', () => {
  it('runs from 2× to 1× and stays there', () => {
    expect(popScale(0, 0.12)).toBe(2);
    expect(popScale(0.06, 0.12)).toBeLessThan(2);
    expect(popScale(0.06, 0.12)).toBeGreaterThan(1);
    expect(popScale(0.12, 0.12)).toBe(1);
    expect(popScale(5, 0.12)).toBe(1);
  });
});

describe('a right decision', () => {
  it('pops a tick beside the hand for 0.5 s, with a light haptic', () => {
    const { g, s, log } = setup();
    g.world.events.emit('decisionGraded', RIGHT);
    expect(showing(s.tickT)).toBe(1);
    expect(s.tickX[0]).toBeGreaterThan(120 + 20);
    expect(s.tickY[0]).toBe(HAND_Y);
    expect(showing(s.stampT)).toBe(0);
    expect(log).toEqual([['haptic', { kind: 'light' }]]);
    steps(g, TICK_TIME - 0.05);
    expect(showing(s.tickT)).toBe(1);
    steps(g, 0.1);
    expect(showing(s.tickT)).toBe(0);
  });

  it('puts the left split hand’s tick on its outside', () => {
    const { g, s } = setup();
    setTable(g.world, {
      dealer: [10, 6],
      hands: [
        [8, 3],
        [8, 5],
      ],
    });
    g.world.events.emit('decisionGraded', RIGHT);
    g.world.events.emit('decisionGraded', { ...RIGHT, hand: 1 });
    expect(s.tickX[0]).toBeLessThan(66 - 20);
    expect(s.tickX[1]).toBeGreaterThan(174 + 20);
  });
});

describe('a wrong decision', () => {
  it('stamps the hand, shakes, flashes for two frames and buzzes hard', () => {
    const { g, s, log } = setup();
    g.world.events.emit('decisionGraded', WRONG);
    expect(showing(s.stampT)).toBe(1);
    expect(s.stampX[0]).toBe(120);
    expect(s.stampY[0]).toBe(HAND_Y);
    expect(showing(s.tickT)).toBe(0);
    expect(log).toEqual([
      ['shake', { mag: 3, dur: 0.25 }],
      ['haptic', { kind: 'heavy' }],
    ]);
    expect(s.flashT).toBeGreaterThanOrEqual(0);
    g.step(DT);
    expect(s.flashT).toBeGreaterThanOrEqual(0);
    g.step(DT);
    expect(s.flashT).toBe(-1);
    expect(FLASH_TIME).toBeLessThan(2 / 60);
  });

  it('keeps the stamp through the settle, until the next hand starts', () => {
    const { g, s } = setup();
    g.world.events.emit('decisionGraded', WRONG);
    steps(g, 3);
    g.world.events.emit('handSettled', { hand: 0, result: 'win', net: 1 });
    steps(g, 1);
    expect(showing(s.stampT)).toBe(1);
    g.world.events.emit('handStarted', { item: ITEM });
    expect(showing(s.stampT)).toBe(0);
    expect(showing(s.chipT)).toBe(0);
  });

  it('stamps the second hand of a split where it sits', () => {
    const { g, s } = setup();
    setTable(g.world, {
      dealer: [10, 6],
      hands: [
        [8, 3],
        [8, 5],
      ],
      active: 1,
    });
    g.world.events.emit('decisionGraded', { ...WRONG, hand: 1 });
    expect(s.stampT[1]).toBeGreaterThanOrEqual(0);
    expect(s.stampX[1]).toBe(174);
  });

  it('stamps the dealer’s cards for the insurance item', () => {
    const { g, s } = setup();
    g.world.events.emit('decisionGraded', {
      item: INSURANCE_ITEM,
      hand: 0,
      chosen: 'insure',
      correct: 'noInsure',
      right: false,
    });
    expect(s.stampT[2]).toBeGreaterThanOrEqual(0);
    expect(s.stampX[2]).toBe(DEALER_X);
    expect(s.stampY[2]).toBe(DEALER_Y);
    expect(s.stampT[0]).toBe(-1);
  });
});

describe('a settled hand', () => {
  it('slides one chip to the bet spot on a win, two on a blackjack, none otherwise', () => {
    const { g, s } = setup();
    g.world.events.emit('handSettled', { hand: 0, result: 'win', net: 1 });
    expect(showing(s.chipT)).toBe(1);
    expect(s.chipX[0]).toBe(120);
    expect(Math.abs((s.chipY[0] as number) - BET_Y)).toBeLessThanOrEqual(4);
    g.world.events.emit('handStarted', { item: -1 });
    g.world.events.emit('handSettled', { hand: 0, result: 'blackjack', net: 1.5 });
    expect(showing(s.chipT)).toBe(2);
    g.world.events.emit('handStarted', { item: -1 });
    for (const result of ['push', 'lose', 'bust'] as const) {
      g.world.events.emit('handSettled', { hand: 0, result, net: 0 });
    }
    expect(showing(s.chipT)).toBe(0);
  });
});

describe('the walk-out', () => {
  it('turns the spotlight on the player’s hand', () => {
    const { g, s } = setup('u1-test');
    expect(s.spotT).toBe(-1);
    steps(g, 0.5);
    g.world.events.emit('walkedOut', {});
    expect(s.spotT).toBeCloseTo(0.5);
    expect(s.spotX).toBe(120);
    expect(s.spotY).toBe(HAND_Y);
    steps(g, 5);
    expect(s.spotT).toBeCloseTo(0.5);
    g.world.events.emit('runStarted', { time: 0 });
    expect(s.spotT).toBe(-1);
  });
});

describe('the end of a lesson', () => {
  it('throws 12 brass sparks from the progress bar on a pass', () => {
    const { g, s } = setup('u1-open', true);
    const fx = fxFor(g.world)!;
    g.world.events.emit('runOver', { victory: true });
    let sparks = 0;
    for (let i = 0; i < fx.particles.count; i++) if (fx.particles.kind[i] === PK.spark) sparks++;
    expect(sparks).toBe(12);
    // Not a test: no cascade, however clean the lesson.
    expect(flawlessTest(g.world)).toBe(false);
    expect(s.cascadeT).toBe(-1);
  });

  it('cascades chips only for a flawless test', () => {
    const flawless = setup('u1-test');
    const l = flawless.g.world.lesson;
    l.decisions = l.right = 20;
    l.checks = l.checksRight = 2;
    flawless.g.world.events.emit('runOver', { victory: true });
    expect(flawless.s.cascadeT).toBeGreaterThanOrEqual(0);
    for (const x of flawless.s.cascadeX) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(240);
    }
    steps(flawless.g, CASCADE_TIME + 0.1);
    expect(flawless.s.cascadeT).toBe(-1);

    const oneWrong = setup('u1-test');
    oneWrong.g.world.lesson.decisions = 20;
    oneWrong.g.world.lesson.right = 19;
    oneWrong.g.world.events.emit('runOver', { victory: true });
    expect(oneWrong.s.cascadeT).toBe(-1);

    const badCheck = setup('u1-test');
    badCheck.g.world.lesson.checks = 3;
    badCheck.g.world.lesson.checksRight = 2;
    badCheck.g.world.events.emit('runOver', { victory: true });
    expect(badCheck.s.cascadeT).toBe(-1);

    const walked = setup('u1-test');
    walked.g.world.events.emit('runOver', { victory: false });
    expect(walked.s.cascadeT).toBe(-1);
  });
});

describe('a mastered item', () => {
  it('toasts its name and starts the ring on reaching 5, and only then', () => {
    const { g, s, log } = setup();
    const ev = g.world.events;
    ev.emit('itemGraded', { item: ITEM, right: true, credit: true, from: 3, to: 4 });
    ev.emit('itemGraded', { item: ITEM, right: true, credit: true, from: 5, to: 5 });
    expect(log).toEqual([]);
    expect(s.ringT).toBe(-1);
    ev.emit('itemGraded', { item: ITEM, right: true, credit: true, from: 4, to: 5 });
    expect(log).toEqual([['toast', { text: 'MASTERED: ' + itemName(ITEM) }]]);
    expect(s.ringT).toBeGreaterThanOrEqual(0);
    steps(g, 1);
    expect(s.ringT).toBe(-1);
  });
});

describe('juice stays out of the sim', () => {
  it('emits nothing but shake, haptic and toast, and leaves world.rng alone', () => {
    const { g, log } = setup('u1-test', true);
    const w = g.world;
    const probe = createGame({ seed: 'juice-test', lessonId: 'u1-test', modules: [] }).world.rng;
    w.events.emit('decisionGraded', RIGHT);
    w.events.emit('decisionGraded', WRONG);
    w.events.emit('handSettled', { hand: 0, result: 'blackjack', net: 1.5 });
    w.events.emit('itemGraded', { item: ITEM, right: true, credit: true, from: 4, to: 5 });
    w.events.emit('walkedOut', {});
    w.events.emit('runOver', { victory: true });
    steps(g, 2);
    // `hitstop` is the fx module's own reaction; the rest of the log is juice's.
    const kinds = new Set(log.map(([type]) => type));
    kinds.delete('hitstop');
    expect([...kinds].sort()).toEqual(['haptic', 'shake', 'toast']);
    expect(w.rng.next()).toBe(probe.next());
  });
});
