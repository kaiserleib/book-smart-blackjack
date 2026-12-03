import { describe, expect, it } from 'vitest';
import { decksLeft, hiLo, trueCount } from '../../content/rules';
import { TIMING } from '../../content/timing';
import type { GameEvents } from '../../engine/events';
import { card } from '../../sim/fixtures';
import type { Choice, PromptKind } from '../../sim/types';
import { createGame, type Game } from '../game';
import {
  CHECK_OPTIONS,
  countModule,
  openPrompt,
  PROMPT_SKIP_MIN,
  PROMPT_TICK_AT,
  promptRight,
} from './index';

const DT = 1 / 60;
const OPTS: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

type Logged =
  | { type: 'promptOpened'; p: GameEvents['promptOpened'] }
  | { type: 'promptAnswered'; p: GameEvents['promptAnswered'] }
  | { type: 'promptClosed'; p: GameEvents['promptClosed'] }
  | { type: 'sfx'; p: GameEvents['sfx'] };

function setup(seed = 'count'): { g: Game; log: Logged[]; sfx: () => string[] } {
  const g = createGame({ seed, modules: [countModule] });
  const log: Logged[] = [];
  const ev = g.world.events;
  ev.on('promptOpened', (p) => log.push({ type: 'promptOpened', p }));
  ev.on('promptAnswered', (p) => log.push({ type: 'promptAnswered', p }));
  ev.on('promptClosed', (p) => log.push({ type: 'promptClosed', p }));
  ev.on('sfx', (p) => log.push({ type: 'sfx', p }));
  const sfx = (): string[] => log.flatMap((e) => (e.type === 'sfx' ? [e.p.id] : []));
  return { g, log, sfx };
}

function press(g: Game, choice: Choice): void {
  g.world.input.choice = choice;
  g.step(DT);
}

/** Steps until `seconds` have passed, give or take a tick. */
function run(g: Game, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) g.step(DT);
}

/** Steps until the prompt closes; returns the seconds it took. */
function untilClosed(g: Game, max = 20): number {
  let t = 0;
  while (g.world.prompt.open && t < max) {
    g.step(DT);
    t += DT;
  }
  return t;
}

function indexOfAnswer(g: Game): number {
  return g.world.prompt.options.indexOf(g.world.prompt.answer);
}

function wrongIndex(g: Game): number {
  return (indexOfAnswer(g) + 1) % g.world.prompt.options.length;
}

describe('openPrompt', () => {
  it('fills a running count check', () => {
    const { g, log } = setup();
    const w = g.world;
    w.table.runningCount = 7;
    expect(openPrompt(w, { kind: 'running' })).toBe(true);
    const p = w.prompt;
    expect(p.open).toBe(true);
    expect(p.kind).toBe('running');
    expect(p.answer).toBe(7);
    expect(p.options).toHaveLength(CHECK_OPTIONS);
    expect(p.chosen).toBe(-1);
    expect(p.t).toBe(0);
    expect(p.answeredT).toBe(0);
    expect(p.limit).toBe(0);
    expect(p.card).toBeNull();
    expect(log).toEqual([{ type: 'promptOpened', p: { kind: 'running' } }]);
    expect(promptRight(w)).toBeNull();
  });

  it('offers five consecutive integers holding the answer once, uniformly placed', () => {
    const { g } = setup('uniform');
    const w = g.world;
    const N = 2000;
    const at = new Array<number>(CHECK_OPTIONS).fill(0);
    for (let i = 0; i < N; i++) {
      w.table.runningCount = (i % 41) - 20;
      w.prompt.open = false;
      expect(openPrompt(w, { kind: i % 2 ? 'running' : 'true' })).toBe(true);
      const { options, answer } = w.prompt;
      expect(options).toHaveLength(CHECK_OPTIONS);
      for (let k = 1; k < options.length; k++) {
        expect(options[k]).toBe((options[k - 1] as number) + 1);
      }
      expect(options.filter((v) => v === answer)).toHaveLength(1);
      (at[options.indexOf(answer)] as number)++;
    }
    const expected = N / CHECK_OPTIONS;
    for (const n of at) {
      expect(n).toBeGreaterThan(expected * 0.85);
      expect(n).toBeLessThan(expected * 1.15);
    }
  });

  it('reads the true count off the nearest half deck', () => {
    const { g } = setup();
    const w = g.world;
    const t = w.table;
    t.shoe = new Array(312).fill(card(5));
    // 312 - 100 = 212 cards left: 8.15 half decks, read as 4 decks.
    t.shoePos = 100;
    t.runningCount = 11;
    expect(decksLeft(212)).toBe(4);
    openPrompt(w, { kind: 'true' });
    expect(w.prompt.answer).toBe(trueCount(11, 212));
    expect(w.prompt.answer).toBe(2);

    // 150 left: 5.77 half decks, read as 3 decks. Negative counts round toward zero.
    w.prompt.open = false;
    t.shoePos = 162;
    t.runningCount = -8;
    openPrompt(w, { kind: 'true' });
    expect(w.prompt.answer).toBe(trueCount(-8, 150));
    expect(w.prompt.answer).toBe(-2);

    // Never under half a deck.
    w.prompt.open = false;
    t.shoePos = 310;
    t.runningCount = 3;
    openPrompt(w, { kind: 'true' });
    expect(w.prompt.answer).toBe(6);
  });

  it('fills a tag from the card', () => {
    const { g } = setup();
    const w = g.world;
    for (let rank = 1; rank <= 13; rank++) {
      w.prompt.open = false;
      const c = card(rank);
      expect(openPrompt(w, { kind: 'tag', card: c, limit: 3 })).toBe(true);
      expect(w.prompt.kind).toBe('tag');
      expect(w.prompt.options).toEqual([-1, 0, 1]);
      expect(w.prompt.answer).toBe(hiLo(rank));
      expect(w.prompt.card).toBe(c);
      expect(w.prompt.limit).toBe(3);
    }
  });

  it('draws nothing from the rng for a tag', () => {
    const a = setup('same');
    const b = setup('same');
    openPrompt(a.g.world, { kind: 'tag', card: card(5) });
    expect(a.g.world.rng.next()).toBe(b.g.world.rng.next());
  });

  it('refuses a tag without a card', () => {
    const { g, log } = setup();
    expect(openPrompt(g.world, { kind: 'tag' })).toBe(false);
    expect(g.world.prompt.open).toBe(false);
    expect(log).toHaveLength(0);
  });

  it('refuses a second prompt while one is open, and leaves the first alone', () => {
    const { g, log } = setup();
    const w = g.world;
    w.table.runningCount = 4;
    expect(openPrompt(w, { kind: 'running' })).toBe(true);
    const options = [...w.prompt.options];
    run(g, 0.2);
    const t = w.prompt.t;
    expect(openPrompt(w, { kind: 'tag', card: card(2) })).toBe(false);
    expect(w.prompt.kind).toBe('running');
    expect(w.prompt.options).toEqual(options);
    expect(w.prompt.t).toBe(t);
    // Still refused while the feedback is showing.
    press(g, 'opt0');
    expect(openPrompt(w, { kind: 'running' })).toBe(false);
    expect(log.filter((e) => e.type === 'promptOpened')).toHaveLength(1);
    untilClosed(g);
    expect(openPrompt(w, { kind: 'running' })).toBe(true);
  });

  it('refuses when the lesson is over', () => {
    const { g, log } = setup();
    g.world.phase = 'over';
    expect(openPrompt(g.world, { kind: 'running' })).toBe(false);
    expect(log).toHaveLength(0);
  });
});

describe('answering', () => {
  it('grades a right answer', () => {
    const { g, log, sfx } = setup();
    const w = g.world;
    w.table.runningCount = -3;
    openPrompt(w, { kind: 'running' });
    run(g, 0.5);
    expect(w.prompt.t).toBeCloseTo(0.5, 5);
    const i = indexOfAnswer(g);
    press(g, OPTS[i] as Choice);
    expect(w.prompt.chosen).toBe(i);
    expect(w.prompt.open).toBe(true);
    expect(promptRight(w)).toBe(true);
    expect(log[1]).toEqual({
      type: 'promptAnswered',
      p: { kind: 'running', right: true, answer: -3, chosen: -3 },
    });
    expect(sfx()).toEqual(['correct']);
  });

  it('grades a wrong answer and reports the value picked', () => {
    const { g, log, sfx } = setup();
    const w = g.world;
    w.table.runningCount = 5;
    openPrompt(w, { kind: 'running' });
    const i = wrongIndex(g);
    press(g, OPTS[i] as Choice);
    expect(w.prompt.chosen).toBe(i);
    expect(promptRight(w)).toBe(false);
    expect(log[1]).toEqual({
      type: 'promptAnswered',
      p: { kind: 'running', right: false, answer: 5, chosen: w.prompt.options[i] },
    });
    expect(sfx()).toEqual(['wrong']);
  });

  it('grades tags: opt0 is -1, opt1 is 0, opt2 is +1', () => {
    for (const rank of [1, 4, 8, 12]) {
      for (let i = 0; i < 3; i++) {
        const { g, log } = setup();
        const w = g.world;
        openPrompt(w, { kind: 'tag', card: card(rank) });
        press(g, OPTS[i] as Choice);
        const right = i - 1 === hiLo(rank);
        expect(promptRight(w)).toBe(right);
        expect(log[1]).toEqual({
          type: 'promptAnswered',
          p: { kind: 'tag', right, answer: hiLo(rank), chosen: i - 1 },
        });
      }
    }
  });

  it('ignores presses that are not one of its options', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'tag', card: card(9) });
    const others: Choice[] = ['opt3', 'opt4', 'hit', 'stand', 'book', 'next', 'insure'];
    for (const c of others) press(g, c);
    expect(w.prompt.chosen).toBe(-1);
    expect(promptRight(w)).toBeNull();
    expect(log).toHaveLength(1);
  });

  it('takes one answer only', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'running' });
    const i = indexOfAnswer(g);
    press(g, OPTS[i] as Choice);
    press(g, OPTS[wrongIndex(g)] as Choice);
    expect(w.prompt.chosen).toBe(i);
    expect(log.filter((e) => e.type === 'promptAnswered')).toHaveLength(1);
  });

  it('does not run a clock without a limit', () => {
    const { g, log } = setup();
    openPrompt(g.world, { kind: 'running' });
    run(g, 30);
    expect(g.world.prompt.chosen).toBe(-1);
    expect(g.world.prompt.t).toBeCloseTo(30, 3);
    expect(log).toHaveLength(1);
  });
});

describe('the time limit', () => {
  it('times out as a wrong answer with no value', () => {
    const { g, log, sfx } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'tag', card: card(3), limit: 2 });
    run(g, 2 - 3 * DT);
    expect(w.prompt.chosen).toBe(-1);
    run(g, 6 * DT);
    expect(w.prompt.chosen).toBe(-2);
    expect(w.prompt.open).toBe(true);
    expect(promptRight(w)).toBe(false);
    expect(log.filter((e) => e.type === 'promptAnswered')).toEqual([
      { type: 'promptAnswered', p: { kind: 'tag', right: false, answer: 1, chosen: null } },
    ]);
    expect(sfx()).toEqual(['tick', 'wrong']);
    // A late press changes nothing.
    press(g, 'opt2');
    expect(w.prompt.chosen).toBe(-2);
    expect(untilClosed(g)).toBeCloseTo(TIMING.promptWrong - DT, 1);
    expect(log[log.length - 1]).toEqual({
      type: 'promptClosed',
      p: { kind: 'tag', right: false },
    });
  });

  it('ticks once, a second before the limit', () => {
    const { g, sfx } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'tag', card: card(3), limit: 4 });
    run(g, 4 - PROMPT_TICK_AT - 3 * DT);
    expect(sfx()).toEqual([]);
    run(g, 6 * DT);
    expect(sfx()).toEqual(['tick']);
    run(g, PROMPT_TICK_AT - 6 * DT);
    expect(sfx()).toEqual(['tick']);
    expect(w.prompt.chosen).toBe(-1);
  });

  it('does not tick when answered before the last second', () => {
    const { g, sfx } = setup();
    openPrompt(g.world, { kind: 'tag', card: card(3), limit: 4 });
    run(g, 1);
    press(g, 'opt2');
    untilClosed(g);
    expect(sfx()).toEqual(['correct']);
  });

  it('a limit of a second or less ticks half-way through', () => {
    const { g, sfx } = setup();
    openPrompt(g.world, { kind: 'tag', card: card(3), limit: 1 });
    run(g, 0.5 - 3 * DT);
    expect(sfx()).toEqual([]);
    run(g, 6 * DT);
    expect(sfx()).toEqual(['tick']);
    run(g, 0.6);
    expect(sfx()).toEqual(['tick', 'wrong']);
  });
});

describe('closing', () => {
  it('closes a right answer after promptRight', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'running' });
    press(g, OPTS[indexOfAnswer(g)] as Choice);
    run(g, TIMING.promptRight - 3 * DT);
    expect(w.prompt.open).toBe(true);
    run(g, 6 * DT);
    expect(w.prompt.open).toBe(false);
    expect(log[log.length - 1]).toEqual({
      type: 'promptClosed',
      p: { kind: 'running', right: true },
    });
    expect(promptRight(w)).toBe(true);
    // Nothing more once shut.
    const n = log.length;
    run(g, 3);
    press(g, 'opt0');
    expect(log).toHaveLength(n);
  });

  it('closes a wrong answer after promptWrong', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'true' });
    press(g, OPTS[wrongIndex(g)] as Choice);
    run(g, TIMING.promptWrong - 3 * DT);
    expect(w.prompt.open).toBe(true);
    run(g, 6 * DT);
    expect(w.prompt.open).toBe(false);
    expect(log[log.length - 1]).toEqual({
      type: 'promptClosed',
      p: { kind: 'true', right: false },
    });
  });

  it('lets `next` skip a wrong answer, but not before half a second', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'running' });
    press(g, OPTS[wrongIndex(g)] as Choice);
    while (w.prompt.answeredT < PROMPT_SKIP_MIN - 2 * DT) press(g, 'next');
    expect(w.prompt.open).toBe(true);
    expect(w.prompt.answeredT).toBeLessThan(PROMPT_SKIP_MIN);
    run(g, 4 * DT);
    expect(w.prompt.open).toBe(true);
    press(g, 'next');
    expect(w.prompt.open).toBe(false);
    expect(w.prompt.answeredT).toBeLessThan(TIMING.promptWrong);
    expect(log[log.length - 1]).toEqual({
      type: 'promptClosed',
      p: { kind: 'running', right: false },
    });
  });

  it('does not let `next` skip a right answer', () => {
    const { g } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'running' });
    press(g, OPTS[indexOfAnswer(g)] as Choice);
    while (w.prompt.answeredT < TIMING.promptRight - 3 * DT) press(g, 'next');
    expect(w.prompt.open).toBe(true);
    expect(w.prompt.answeredT).toBeGreaterThan(PROMPT_SKIP_MIN);
  });

  it('emits opened, answered, closed in that order, once each', () => {
    const kinds: PromptKind[] = ['running', 'true', 'tag'];
    for (const kind of kinds) {
      const { g, log } = setup();
      openPrompt(g.world, { kind, card: card(6) });
      press(g, 'opt1');
      untilClosed(g);
      expect(log.filter((e) => e.type !== 'sfx').map((e) => e.type)).toEqual([
        'promptOpened',
        'promptAnswered',
        'promptClosed',
      ]);
      for (const e of log) if (e.type !== 'sfx') expect(e.p.kind).toBe(kind);
    }
  });
});

describe('when the lesson ends', () => {
  it('stops a waiting prompt where it is', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'tag', card: card(3), limit: 2 });
    run(g, 0.5);
    const t = w.prompt.t;
    w.phase = 'over';
    run(g, 5);
    press(g, 'opt2');
    expect(w.prompt.t).toBe(t);
    expect(w.prompt.chosen).toBe(-1);
    expect(w.prompt.open).toBe(true);
    expect(log).toHaveLength(1);
  });

  it('stops the feedback where it is', () => {
    const { g, log } = setup();
    const w = g.world;
    openPrompt(w, { kind: 'running' });
    press(g, OPTS[wrongIndex(g)] as Choice);
    run(g, 0.3);
    const n = log.length;
    const answeredT = w.prompt.answeredT;
    w.phase = 'over';
    run(g, 5);
    press(g, 'next');
    expect(w.prompt.answeredT).toBe(answeredT);
    expect(w.prompt.open).toBe(true);
    expect(log).toHaveLength(n);
  });
});

describe('determinism', () => {
  function play(seed: string): string {
    const { g, log } = setup(seed);
    const w = g.world;
    const kinds: PromptKind[] = ['running', 'true', 'tag'];
    w.table.shoe = new Array(312).fill(card(5));
    for (let i = 0; i < 60; i++) {
      w.table.runningCount = w.rng.int(-12, 12);
      w.table.shoePos = w.rng.int(0, 234);
      const kind = kinds[i % 3] as PromptKind;
      openPrompt(w, { kind, card: card(w.rng.int(1, 13)), limit: i % 4 === 0 ? 1.5 : 0 });
      run(g, w.rng.range(0.1, 2));
      if (w.prompt.chosen === -1)
        press(g, OPTS[w.rng.int(0, w.prompt.options.length - 1)] as Choice);
      untilClosed(g);
    }
    return JSON.stringify(log) + w.tick;
  }

  it('replays the same prompts from the same seed', () => {
    expect(play('a')).toBe(play('a'));
    expect(play('a')).not.toBe(play('b'));
  });
});
