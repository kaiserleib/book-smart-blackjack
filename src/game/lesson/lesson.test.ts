import { describe, expect, it } from 'vitest';
import { bookAction, cellsOfRows, INSURANCE_ITEM, rowIndex, rowOfCell } from '../../content/book';
import { LESSONS, lessonById, UNITS } from '../../content/course';
import { SRS } from '../../content/srs';
import { BURN_CARDS, TAG_LIMITS } from '../../content/timing';
import { XP } from '../../content/xp';
import type { GameEvents } from '../../engine/events';
import { ACTIONS, type Action, type Choice, type LessonSpec } from '../../sim/types';
import { createMemory, type World, type WorldOptions } from '../../sim/world';
import { createHeadlessGame, type Game } from '../game';
import {
  cashOut,
  CONSOLE_CHANCE,
  MAX_MISSES,
  PRAISE_EVERY,
  silentHelpLeft,
  startRun,
  summarize,
} from './index';

const DT = 1 / 60;
const OPTS: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

const LOGGED = [
  'runStarted',
  'scoreChanged',
  'lifeLost',
  'runOver',
  'shuffled',
  'handStarted',
  'insuranceOffered',
  'decisionGraded',
  'roundOver',
  'itemGraded',
  'bookToggled',
  'lessonProgress',
  'vigSays',
  'walkedOut',
  'promptOpened',
  'promptAnswered',
  'promptClosed',
  'songRequested',
  'sfx',
] as const satisfies readonly (keyof GameEvents)[];

interface Logged {
  type: keyof GameEvents;
  tick: number;
  p: unknown;
}

interface Run {
  g: Game;
  w: World;
  log: Logged[];
}

function setup(opts: WorldOptions = {}, startT = 0): Run {
  const g = createHeadlessGame({ seed: 'lesson', ...opts });
  const w = g.world;
  const log: Logged[] = [];
  for (const type of LOGGED) {
    w.events.on(type, (p) => log.push({ type, tick: w.tick, p: { ...p } }));
  }
  startRun(w, startT);
  return { g, w, log };
}

function of<K extends keyof GameEvents>(run: Run, type: K): GameEvents[K][] {
  return run.log.filter((e) => e.type === type).map((e) => e.p as GameEvents[K]);
}

function moods(run: Run): string[] {
  return of(run, 'vigSays').map((e) => e.mood);
}

function sfx(run: Run): string[] {
  return of(run, 'sfx').map((e) => e.id);
}

function step(run: Run, choice: Choice | null = null): void {
  run.w.input.choice = choice;
  run.g.step(DT);
}

/** What the game is waiting for the player to answer, if anything. */
function pending(w: World): 'prompt' | 'player' | 'insurance' | null {
  if (w.prompt.open && w.prompt.chosen === -1) return 'prompt';
  if (w.table.phase === 'player' || w.table.phase === 'insurance') return w.table.phase;
  return null;
}

function otherAction(w: World, correct: Action): Action {
  for (const a of ACTIONS) if (a !== correct && w.table.legal[a]) return a;
  throw new Error('no other legal action');
}

/** The press that answers what is pending, by the book (`right`) or against it. */
function answerFor(w: World, right: boolean): Choice {
  const what = pending(w);
  if (what === 'prompt') {
    const at = w.prompt.options.indexOf(w.prompt.answer);
    return OPTS[right ? at : (at + 1) % w.prompt.options.length] as Choice;
  }
  if (what === 'insurance') return right ? 'noInsure' : 'insure';
  const correct = bookAction(w.table.item, w.table.legal.double);
  return right ? correct : otherAction(w, correct);
}

interface Play {
  /** Answer the pending decision right? Default: always. */
  right?: (w: World) => boolean;
  /** Press `book` before answering? Default: never. */
  peek?: (w: World) => boolean;
  /** Stop when this holds (checked before every tick). */
  until?: (run: Run) => boolean;
  maxSeconds?: number;
}

/** Plays: answers every decision, presses `next` through every wait. Stops when the lesson is over. */
function play(run: Run, how: Play = {}): void {
  const { w } = run;
  const limit = Math.round((how.maxSeconds ?? 900) / DT);
  let peeked = false;
  for (let i = 0; i < limit; i++) {
    if (w.phase !== 'play' || how.until?.(run)) return;
    if (!pending(w)) {
      peeked = false;
      step(run, 'next');
    } else if (!peeked && how.peek?.(w)) {
      peeked = true;
      step(run, 'book');
    } else {
      step(run, answerFor(w, how.right?.(w) ?? true));
    }
  }
  throw new Error('play: ran out of time');
}

const rounds = (run: Run): number => of(run, 'roundOver').length;
const afterRounds =
  (n: number) =>
  (run: Run): boolean =>
    rounds(run) >= n;
const afterDecisions =
  (n: number) =>
  (run: Run): boolean =>
    of(run, 'decisionGraded').length >= n;

function toDecision(run: Run): void {
  play(run, { until: (r) => pending(r.w) !== null });
}

const U1_CELLS = new Set(cellsOfRows(UNITS[0]!.rows));

describe('starting a lesson', () => {
  it('announces itself, shuffles and deals the first hand', () => {
    const run = setup({ lessonId: 'u1-open' });
    expect(run.log[0]).toMatchObject({ type: 'runStarted', p: { time: 0 } });
    expect(of(run, 'songRequested')).toEqual([{ id: 'lounge' }]);
    expect(of(run, 'shuffled')).toEqual([{ burned: 0, running: 0 }]);
    expect(of(run, 'lessonProgress')).toEqual([{ counted: 0, target: 20 }]);
    expect(moods(run)).toEqual(['open']);
    expect(run.w.table.phase).toBe('idle');
    step(run);
    expect(run.w.table.phase).toBe('deal');
    expect(of(run, 'handStarted')).toHaveLength(1);
  });

  it('plays the test song in a test', () => {
    expect(of(setup({ lessonId: 'u1-test' }), 'songRequested')).toEqual([{ id: 'pitboss' }]);
  });

  it('does nothing until startRun is called', () => {
    const g = createHeadlessGame({ lessonId: 'u1-open' });
    for (let i = 0; i < 120; i++) g.step(DT);
    expect(g.world.table.phase).toBe('idle');
    expect(g.world.table.shoe).toHaveLength(0);
  });

  it('?t= leaves the rest: startRun(w, 19) is one hand from the end', () => {
    const run = setup({ lessonId: 'u1-open' }, 19);
    expect(run.w.lesson.counted).toBe(19);
    expect(of(run, 'runStarted')).toEqual([{ time: 19 }]);
    play(run);
    expect(rounds(run)).toBe(1);
    expect(run.w.lesson.counted).toBe(20);
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
  });
});

describe('credit and XP', () => {
  it('open: right answers move a new cell to seen, without credit, for open XP', () => {
    const run = setup({ lessonId: 'u1-open' });
    play(run, { until: afterDecisions(1) });
    const g = of(run, 'itemGraded')[0]!;
    expect(g).toMatchObject({ right: true, credit: false, from: 0, to: 1 });
    expect(run.w.memory.strength[g.item]).toBe(1);
    expect(run.w.memory.seen[g.item]).toBe(1);
    expect(of(run, 'scoreChanged')[0]).toMatchObject({
      delta: XP.decision.open,
      score: XP.decision.open,
    });
    expect(run.w.run.score).toBe(XP.decision.open);
  });

  it('open: no credit however often a cell is answered', () => {
    const run = setup({ lessonId: 'u1-open' });
    play(run);
    expect(of(run, 'itemGraded').every((e) => !e.credit && e.to <= 1)).toBe(true);
    expect(moods(run)).not.toContain('praise');
  });

  it('peek, book shut: credit, and a seen cell moves up', () => {
    const memory = createMemory();
    for (const c of U1_CELLS) memory.strength[c] = 1;
    const run = setup({ lessonId: 'u1-peek', memory });
    play(run, { until: afterDecisions(1) });
    const g = of(run, 'itemGraded')[0]!;
    expect(g).toMatchObject({ right: true, credit: true, from: 1, to: 2 });
    expect(run.w.memory.due[g.item]).toBe(SRS.intervalDays[2]);
    expect(run.w.lesson.promoted).toBe(1);
    expect(of(run, 'scoreChanged')[0]!.delta).toBe(XP.decision.peek);
  });

  it('peek, after a peek: the book opens, no credit, peeked XP', () => {
    const memory = createMemory();
    for (const c of U1_CELLS) memory.strength[c] = 1;
    const run = setup({ lessonId: 'u1-peek', memory });
    toDecision(run);
    expect(run.w.lesson.bookOpen).toBe(false);
    step(run, 'book');
    expect(run.w.lesson.bookOpen).toBe(true);
    expect(run.w.lesson.peeked).toBe(true);
    expect(of(run, 'bookToggled')).toEqual([{ open: true, peek: true }]);
    step(run, answerFor(run.w, true));
    const g = of(run, 'itemGraded')[0]!;
    expect(g).toMatchObject({ right: true, credit: false, from: 1, to: 1 });
    expect(of(run, 'scoreChanged')[0]!.delta).toBe(XP.peeked);
  });

  it('test: credit and test XP', () => {
    const run = setup({ lessonId: 'u1-test' });
    play(run, { until: afterDecisions(1) });
    expect(of(run, 'itemGraded')[0]).toMatchObject({ right: true, credit: true });
    expect(of(run, 'scoreChanged')[0]!.delta).toBe(XP.decision.test);
  });

  it('a wrong answer drops the cell to seen, gives no XP and is remembered once', () => {
    const memory = createMemory();
    for (const c of U1_CELLS) memory.strength[c] = 4;
    const run = setup({ lessonId: 'u1-peek', memory });
    play(run, { right: () => false, until: afterDecisions(1) });
    const d = of(run, 'decisionGraded')[0]!;
    expect(of(run, 'itemGraded')[0]).toMatchObject({ item: d.item, right: false, from: 4, to: 1 });
    expect(run.w.memory.wrong[d.item]).toBe(1);
    expect(run.w.run.score).toBe(0);
    expect(run.w.lesson.misses).toEqual([{ item: d.item, chosen: d.chosen, correct: d.correct }]);
    expect(of(run, 'vigSays').at(-1)).toEqual({
      mood: 'scold',
      item: d.item,
      chosen: d.chosen,
      correct: d.correct,
    });
    expect(run.w.run.lives).toBe(0);
    expect(of(run, 'lifeLost')).toHaveLength(0);
  });

  it('misses are unique and capped', () => {
    const run = setup({ lessonId: 'u8-peek' });
    run.w.lesson.spec = { ...run.w.lesson.spec, target: 120 };
    play(run, { right: () => false });
    expect(of(run, 'decisionGraded').length).toBeGreaterThan(MAX_MISSES * 2);
    const items = run.w.lesson.misses.map((m) => m.item);
    expect(items.length).toBe(MAX_MISSES);
    expect(new Set(items).size).toBe(items.length);
  });

  it('Vig praises every fifth credit answer in a row', () => {
    const run = setup({ lessonId: 'u1-test' });
    play(run, { until: afterDecisions(PRAISE_EVERY * 2) });
    expect(moods(run).filter((m) => m === 'praise')).toHaveLength(2);
    const fifth = run.log.filter((e) => e.type === 'decisionGraded')[PRAISE_EVERY - 1]!;
    const praise = run.log.find(
      (e) => e.type === 'vigSays' && (e.p as GameEvents['vigSays']).mood === 'praise',
    )!;
    expect(praise.tick).toBe(fifth.tick);
  });

  it('streak counts right answers in a row and keeps the best', () => {
    const run = setup({ lessonId: 'u1-peek' });
    let n = 0;
    // Right, right, right, wrong, right…
    play(run, { right: () => ++n !== 4, until: afterDecisions(5) });
    expect(run.w.lesson.streak).toBe(1);
    expect(run.w.lesson.bestStreak).toBe(3);
    expect(run.w.lesson.decisions).toBe(5);
    expect(run.w.lesson.right).toBe(4);
  });
});

describe('choosing hands', () => {
  it('a 20-hand u1-open deals unit 1 cells, and each hand opens on its cell', () => {
    const run = setup({ lessonId: 'u1-open' });
    play(run);
    const started = of(run, 'handStarted');
    expect(started).toHaveLength(20);
    expect(run.w.lesson.counted).toBe(20);
    // The first decision of each round, by tick order.
    const firsts: number[] = [];
    let waiting = false;
    for (const e of run.log) {
      if (e.type === 'handStarted') waiting = true;
      else if (e.type === 'decisionGraded' && waiting) {
        waiting = false;
        firsts.push((e.p as GameEvents['decisionGraded']).item);
      }
    }
    const onPool = firsts.filter((item, i) => U1_CELLS.has(item) && item === started[i]!.item);
    expect(onPool.length).toBeGreaterThanOrEqual(17);
  });

  it('a wrong cell comes back 3 to 6 hands later', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const run = setup({ lessonId: 'u1-peek', seed });
      let first = true;
      play(run, {
        right: () => {
          const r = !first;
          first = false;
          return r;
        },
      });
      const missed = of(run, 'decisionGraded')[0]!.item;
      const items = of(run, 'handStarted').map((e) => e.item);
      expect(items[0]).toBe(missed);
      const back = items.slice(SRS.requeueMin, SRS.requeueMax + 1);
      expect(back, `seed ${seed}`).toContain(missed);
    }
  });

  it('unit 2 mixes in due unit 1 cells, and only when there are some', () => {
    const memory = createMemory();
    for (const c of U1_CELLS) {
      memory.strength[c] = 2;
      memory.due[c] = 10;
    }
    const fromU1 = (run: Run): number =>
      of(run, 'handStarted').filter((e) => U1_CELLS.has(e.item)).length;

    const due = setup({ lessonId: 'u2-peek', memory, today: 10 });
    play(due);
    expect(fromU1(due)).toBeGreaterThan(0);
    expect(fromU1(due)).toBeLessThan(12);

    const notDue = setup({ lessonId: 'u2-peek', memory, today: 9 });
    play(notDue);
    expect(fromU1(notDue)).toBe(0);

    const fresh = setup({ lessonId: 'u2-peek' });
    play(fresh);
    expect(fromU1(fresh)).toBe(0);
  });

  it('the insurance item is dealt as an offer, graded and counted', () => {
    const memory = createMemory();
    for (const c of cellsOfRows(UNITS[3]!.rows)) {
      memory.strength[c] = 5;
      memory.due[c] = 99;
    }
    const run = setup({ lessonId: 'u4-peek', memory });
    play(run, { until: (r) => of(r, 'handStarted').some((e) => e.item === INSURANCE_ITEM) });
    const offers = of(run, 'insuranceOffered').length;
    const counted = run.w.lesson.counted;
    play(run, { until: (r) => rounds(r) > of(r, 'handStarted').length - 1 });
    expect(of(run, 'insuranceOffered')).toHaveLength(offers + 1);
    expect(of(run, 'decisionGraded').some((e) => e.item === INSURANCE_ITEM)).toBe(true);
    expect(run.w.lesson.counted).toBe(counted + 1);
    expect(run.w.memory.strength[INSURANCE_ITEM]).toBeGreaterThanOrEqual(1);
  });

  it('review with a custom spec deals only cells of its rows that the player has met', () => {
    const row = rowIndex('H16');
    const cells = cellsOfRows([row]);
    const met = cells.slice(0, 5);
    const memory = createMemory();
    for (const c of met) memory.strength[c] = 1;
    const spec: LessonSpec = { ...LESSONS.review!, rows: [row], target: 12 };
    const run = setup({ spec, memory });
    expect(of(run, 'lessonProgress')[0]).toEqual({ counted: 0, target: 12 });
    play(run);
    const items = of(run, 'handStarted').map((e) => e.item);
    expect(items).toHaveLength(12);
    expect(items.every((i) => met.includes(i))).toBe(true);
    expect(of(run, 'itemGraded')[0]).toMatchObject({ credit: true });
    expect(of(run, 'scoreChanged')[0]!.delta).toBe(XP.decision.review);
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
  });

  it('review with nothing met falls back to the whole pool', () => {
    const row = rowIndex('H16');
    const spec: LessonSpec = { ...LESSONS.review!, rows: [row], target: 10 };
    const run = setup({ spec });
    play(run, { until: afterRounds(3) });
    expect(of(run, 'handStarted').every((e) => rowOfCell(e.item) === row)).toBe(true);
  });

  it('reshuffles at the cut card and Vig says so', () => {
    const run = setup({ lessonId: 'u10-open' }, 0);
    // Far more rounds than one shoe holds; the lesson target is out of the way.
    run.w.lesson.spec = { ...run.w.lesson.spec, target: 0 };
    play(run, { until: (r) => of(r, 'shuffled').length >= 2, maxSeconds: 3000 });
    expect(of(run, 'shuffled')[1]).toEqual({ burned: 0, running: 0 });
    expect(moods(run).filter((m) => m === 'shuffle')).toHaveLength(1);
  });
});

describe('strikes', () => {
  it('three wrong answers end a test and freeze the table', () => {
    const run = setup({ lessonId: 'u1-test' });
    play(run, { right: () => false });
    const { w } = run;
    expect(of(run, 'lifeLost')).toEqual([{ livesLeft: 2 }, { livesLeft: 1 }, { livesLeft: 0 }]);
    expect(w.run.lives).toBe(0);
    expect(w.lesson.walkedOut).toBe(true);
    expect(w.phase).toBe('over');
    expect(of(run, 'walkedOut')).toHaveLength(1);
    expect(of(run, 'runOver')).toEqual([{ victory: false }]);
    expect(moods(run).filter((m) => m !== 'open' && m !== 'scoldWon' && m !== 'console')).toEqual([
      'scold',
      'strike',
      'out',
    ]);
    expect(sfx(run).filter((id) => id === 'strike')).toHaveLength(3);
    expect(sfx(run)).toContain('walked_out');
    expect(sfx(run)).not.toContain('lesson_done');
    expect(w.lesson.decisions).toBe(3);

    const phase = w.table.phase;
    const phaseT = w.table.phaseT;
    const cards = w.table.hands[0]!.cards.length;
    const events = run.log.length;
    for (let i = 0; i < 600; i++) step(run, 'next');
    expect(w.table.phase).toBe(phase);
    expect(w.table.phase).not.toBe('idle');
    expect(w.table.phaseT).toBe(phaseT);
    expect(w.table.hands[0]!.cards.length).toBe(cards);
    expect(run.log.length).toBe(events);
    expect(summarize(w, false)).toMatchObject({ walkedOut: true, completed: false, decisions: 3 });
  });

  it('silent help switches on at the second strike and lasts four hands', () => {
    const run = setup({ lessonId: 'u1-test' });
    let wrong = 2;
    const how: Play = { right: () => wrong-- <= 0 };
    play(run, { ...how, until: (r) => of(r, 'lifeLost').length >= 1 });
    expect(silentHelpLeft(run.w)).toBe(0);
    play(run, { ...how, until: (r) => of(r, 'lifeLost').length >= 2 });
    expect(silentHelpLeft(run.w)).toBe(SRS.helpHands);
    const dealt = of(run, 'handStarted').length;
    for (let n = 1; n <= SRS.helpHands; n++) {
      play(run, { ...how, until: (r) => of(r, 'handStarted').length >= dealt + n });
      expect(silentHelpLeft(run.w)).toBe(SRS.helpHands - n);
    }
    play(run, { ...how, until: (r) => of(r, 'handStarted').length >= dealt + SRS.helpHands + 2 });
    expect(silentHelpLeft(run.w)).toBe(0);
    expect(run.w.phase).toBe('play');
  });

  it('god ignores strikes', () => {
    const run = setup({ lessonId: 'u1-test', god: true });
    play(run, { right: () => false, until: afterDecisions(6) });
    expect(run.w.run.lives).toBe(3);
    expect(of(run, 'lifeLost')).toHaveLength(0);
    expect(run.w.phase).toBe('play');
    expect(moods(run).filter((m) => m === 'scold')).toHaveLength(6);
  });

  it('a perfect test passes with both sounds and a word from Vig', () => {
    const run = setup({ lessonId: 'u1-test' }, 22);
    play(run);
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
    expect(sfx(run)).toContain('lesson_done');
    expect(sfx(run)).toContain('perfect');
    expect(moods(run).at(-1)).toBe('pass');
  });

  it('a test passed with a strike is not perfect', () => {
    const run = setup({ lessonId: 'u1-test' }, 22);
    let first = true;
    play(run, {
      right: () => {
        const r = !first;
        first = false;
        return r;
      },
    });
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
    expect(sfx(run)).toContain('lesson_done');
    expect(sfx(run)).not.toContain('perfect');
  });

  it('the director never emits the sounds others own', () => {
    const run = setup({ lessonId: 'u1-test' });
    play(run, { right: () => false });
    // One `wrong` per wrong decision, from the table alone; `caw` is Vig's (not in a headless run).
    expect(sfx(run).filter((id) => id === 'wrong')).toHaveLength(3);
    expect(sfx(run)).not.toContain('caw');
  });
});

describe('what Vig says after a round', () => {
  it('scoldWon after every wrong play that won; console only after right plays that lost', () => {
    const wrongs = setup({ lessonId: 'u1-peek', seed: 'vig' });
    wrongs.w.lesson.spec = { ...wrongs.w.lesson.spec, target: 60 };
    play(wrongs, { right: () => false });
    const won = of(wrongs, 'roundOver').filter((e) => e.wrong > 0 && e.net > 0).length;
    expect(won).toBeGreaterThan(0);
    expect(moods(wrongs).filter((m) => m === 'scoldWon')).toHaveLength(won);
    expect(moods(wrongs)).not.toContain('console');

    const rights = setup({ lessonId: 'u1-peek', seed: 'vig' });
    rights.w.lesson.spec = { ...rights.w.lesson.spec, target: 200 };
    play(rights, { maxSeconds: 3000 });
    const lost = of(rights, 'roundOver').filter((e) => e.net < 0).length;
    const consoled = moods(rights).filter((m) => m === 'console').length;
    expect(moods(rights)).not.toContain('scoldWon');
    expect(consoled).toBeGreaterThan(lost * (CONSOLE_CHANCE - 0.15));
    expect(consoled).toBeLessThan(lost * (CONSOLE_CHANCE + 0.15));
  });
});

describe('the book in a peek lesson', () => {
  it('ignores `book` when there is nothing to decide, and in other kinds', () => {
    const run = setup({ lessonId: 'u1-peek' });
    step(run, 'book');
    step(run, 'book');
    expect(run.w.table.phase).toBe('deal');
    expect(run.w.lesson.bookOpen).toBe(false);

    for (const lessonId of ['u1-open', 'u1-test']) {
      const other = setup({ lessonId });
      toDecision(other);
      const open = other.w.lesson.bookOpen;
      step(other, 'book');
      expect(other.w.lesson.bookOpen).toBe(open);
      expect(other.w.lesson.peeked).toBe(false);
      expect(of(other, 'bookToggled')).toHaveLength(0);
    }
  });

  it('closes the book each round, and the next hand earns credit again', () => {
    const run = setup({ lessonId: 'u1-peek' });
    play(run, { peek: () => true, until: afterRounds(1) });
    expect(run.w.lesson.bookOpen).toBe(false);
    expect(run.w.lesson.peeked).toBe(false);
    expect(of(run, 'bookToggled')).toEqual([
      { open: true, peek: true },
      { open: false, peek: false },
    ]);
    expect(of(run, 'itemGraded').every((e) => !e.credit)).toBe(true);
    const before = of(run, 'itemGraded').length;
    play(run, { until: afterRounds(2) });
    expect(of(run, 'itemGraded')[before]).toMatchObject({ credit: true });
    // No toggle for a round with no peek.
    expect(of(run, 'bookToggled')).toHaveLength(2);
  });

  it('peeks every round of a lesson: opens and closes pair up', () => {
    const run = setup({ lessonId: 'u1-peek' });
    play(run, { peek: () => true });
    const toggles = of(run, 'bookToggled');
    expect(toggles.length).toBeGreaterThanOrEqual(40);
    toggles.forEach((e, i) => expect(e.open).toBe(i % 2 === 0));
    expect(of(run, 'scoreChanged').every((e) => e.delta === XP.peeked)).toBe(true);
  });
});

describe('unit 9: the tags', () => {
  it('shows one card at a time against a clock that shrinks', () => {
    const run = setup({ lessonId: 'u9-open' });
    const limits: number[] = [];
    const cards = new Set<string>();
    play(run, {
      right: (w) => {
        limits.push(w.prompt.limit);
        cards.add(`${w.prompt.card!.rank}${w.prompt.card!.suit}`);
        return true;
      },
    });
    expect(of(run, 'handStarted')).toHaveLength(0);
    expect(limits).toHaveLength(40);
    expect(limits[0]).toBe(TAG_LIMITS.lessonFirst);
    for (let i = 1; i < limits.length; i++) expect(limits[i]).toBeLessThan(limits[i - 1]!);
    expect(limits.at(-1)).toBeCloseTo(TAG_LIMITS.lessonLast, 9);
    expect(cards.size).toBeGreaterThan(20);
    expect(of(run, 'promptOpened').every((e) => e.kind === 'tag')).toBe(true);
    expect(run.w.lesson.counted).toBe(40);
    expect(run.w.lesson.decisions).toBe(40);
    expect(run.w.lesson.right).toBe(40);
    expect(run.w.lesson.checks).toBe(0);
    expect(run.w.run.score).toBe(40 * XP.tag);
    expect(of(run, 'lessonProgress').at(-1)).toEqual({ counted: 40, target: 40 });
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
    // The last tag's feedback is seen out before the lesson ends.
    expect(of(run, 'promptClosed')).toHaveLength(40);
  });

  it('a card left alone times out as a wrong answer and the drill goes on', () => {
    const run = setup({ lessonId: 'u9-open' });
    for (let i = 0; i < 60 * 12; i++) step(run);
    const answered = of(run, 'promptAnswered');
    expect(answered.length).toBeGreaterThanOrEqual(2);
    expect(answered.every((e) => !e.right && e.chosen === null)).toBe(true);
    expect(run.w.lesson.counted).toBe(answered.length);
    expect(run.w.lesson.right).toBe(0);
    expect(run.w.phase).toBe('play');
  });

  it('peek: the legend opens for one card, which earns nothing', () => {
    const run = setup({ lessonId: 'u9-peek' });
    step(run);
    expect(pending(run.w)).toBe('prompt');
    step(run, 'book');
    expect(run.w.lesson.bookOpen).toBe(true);
    play(run, { until: (r) => of(r, 'promptClosed').length >= 1 });
    expect(run.w.run.score).toBe(0);
    expect(run.w.lesson.bookOpen).toBe(false);
    expect(run.w.lesson.peeked).toBe(false);
    play(run, { until: (r) => of(r, 'promptClosed').length >= 2 });
    expect(run.w.run.score).toBe(XP.tag);
  });

  it('test: a faster clock and three strikes', () => {
    const run = setup({ lessonId: 'u9-test' });
    step(run);
    expect(run.w.prompt.limit).toBe(TAG_LIMITS.testFirst);
    play(run, { right: () => false });
    expect(of(run, 'runOver')).toEqual([{ victory: false }]);
    expect(run.w.lesson.counted).toBe(3);
    expect(run.w.lesson.walkedOut).toBe(true);
  });

  it('an option pressed between cards does not answer the next one unseen', () => {
    const run = setup({ lessonId: 'u9-open' });
    step(run);
    step(run, answerFor(run.w, true));
    for (let i = 0; i < 120; i++) step(run, 'opt0');
    expect(run.w.prompt.open).toBe(false);
    expect(of(run, 'promptAnswered')).toHaveLength(1);
    step(run);
    expect(run.w.prompt.open).toBe(true);
  });
});

/** Rounds finished before each count check opened. */
function checkRounds(run: Run): number[] {
  const at: number[] = [];
  let n = 0;
  for (const e of run.log) {
    if (e.type === 'roundOver') n++;
    else if (e.type === 'promptOpened') at.push(n);
  }
  return at;
}

function gaps(at: number[]): number[] {
  return at.map((n, i) => n - (i === 0 ? 0 : at[i - 1]!));
}

describe('units 10 to 12: counting', () => {
  it('u10-open: a fair shoe, the count on show, a check after every round', () => {
    const run = setup({ lessonId: 'u10-open' });
    expect(run.w.lesson.bookOpen).toBe(true);
    play(run);
    expect(of(run, 'handStarted').every((e) => e.item === -1)).toBe(true);
    const n = rounds(run);
    expect(checkRounds(run)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    expect(of(run, 'promptOpened').every((e) => e.kind === 'running')).toBe(true);
    const l = run.w.lesson;
    expect(l.counted).toBe(15);
    expect(l.checks).toBe(n);
    expect(l.checksRight).toBe(n);
    // The plays are graded with credit: the readout is not the book.
    expect(of(run, 'itemGraded').every((e) => e.credit === e.right)).toBe(true);
    expect(run.w.run.score).toBe(l.right * XP.decision.open + n * XP.check);
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
    // The last check is answered and seen out before the lesson ends.
    expect(of(run, 'promptClosed')).toHaveLength(n);
  });

  it('a check asks for the count as it stands when the round is over', () => {
    const run = setup({ lessonId: 'u10-open' });
    play(run, { until: (r) => pending(r.w) === 'prompt' });
    expect(run.w.table.phase).toBe('idle');
    expect(run.w.prompt.answer).toBe(run.w.table.runningCount);
  });

  it('a wrong check: Vig states the count, no XP, the lesson goes on', () => {
    const run = setup({ lessonId: 'u10-open' });
    play(run, { until: (r) => pending(r.w) === 'prompt' });
    const score = run.w.run.score;
    const answer = run.w.prompt.answer;
    step(run, answerFor(run.w, false));
    expect(of(run, 'vigSays').at(-1)).toEqual({ mood: 'count', n: answer });
    expect(run.w.run.score).toBe(score);
    expect(run.w.lesson.checks).toBe(1);
    expect(run.w.lesson.checksRight).toBe(0);
    expect(run.w.lesson.streak).toBe(0);
    play(run, { until: afterRounds(2) });
    expect(run.w.phase).toBe('play');
  });

  it('u10-peek: a check every 2 rounds; a peek shows the count and costs the next check its XP', () => {
    const run = setup({ lessonId: 'u10-peek' });
    expect(run.w.lesson.bookOpen).toBe(false);
    toDecision(run);
    step(run, 'book');
    expect(run.w.lesson.bookOpen).toBe(true);
    play(run, { until: afterRounds(1) });
    expect(run.w.lesson.bookOpen).toBe(false);
    expect(run.w.lesson.peeked).toBe(true);
    play(run, { until: (r) => of(r, 'promptClosed').length >= 1 });
    expect(of(run, 'scoreChanged').some((e) => e.delta === XP.check)).toBe(false);
    expect(run.w.lesson.peeked).toBe(false);
    play(run, { until: (r) => of(r, 'promptClosed').length >= 2 });
    expect(of(run, 'scoreChanged').filter((e) => e.delta === XP.check)).toHaveLength(1);
    play(run);
    expect(gaps(checkRounds(run)).every((g) => g === 2)).toBe(true);
  });

  it('u10-test: a check every 2 to 4 rounds, and wrong checks are strikes', () => {
    const seen = new Set<number>();
    for (const seed of ['a', 'b', 'c']) {
      const run = setup({ lessonId: 'u10-test', seed });
      play(run);
      expect(of(run, 'runOver')).toEqual([{ victory: true }]);
      expect(run.w.lesson.counted).toBe(20);
      const g = gaps(checkRounds(run));
      expect(g.length).toBeGreaterThanOrEqual(4);
      for (const n of g) {
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(4);
        seen.add(n);
      }
    }
    expect([...seen].sort()).toEqual([2, 3, 4]);

    const run = setup({ lessonId: 'u10-test' });
    play(run, { right: (w) => pending(w) !== 'prompt' });
    expect(of(run, 'runOver')).toEqual([{ victory: false }]);
    expect(run.w.lesson.checks).toBe(3);
    expect(run.w.lesson.right).toBe(run.w.lesson.decisions);
    expect(moods(run).filter((m) => ['count', 'strike', 'out'].includes(m))).toEqual([
      'count',
      'count',
      'strike',
      'count',
      'out',
    ]);
  });

  it('u11: burns cards, Vig announces the count, and checks ask for the true count', () => {
    const burns = new Set<number>();
    for (const seed of ['a', 'b', 'c', 'd']) {
      const run = setup({ lessonId: 'u11-open', seed });
      const s = of(run, 'shuffled')[0]!;
      expect(s.burned).toBeGreaterThanOrEqual(BURN_CARDS[0]);
      expect(s.burned).toBeLessThanOrEqual(BURN_CARDS[1]);
      expect(run.w.table.shoePos).toBe(s.burned);
      expect(of(run, 'vigSays')).toEqual([{ mood: 'open' }, { mood: 'burn', n: s.running }]);
      burns.add(s.burned);
    }
    expect(burns.size).toBeGreaterThan(1);

    const run = setup({ lessonId: 'u11-open' });
    play(run);
    expect(of(run, 'promptOpened').length).toBeGreaterThan(0);
    expect(of(run, 'promptOpened').every((e) => e.kind === 'true')).toBe(true);
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
  });

  it('a true-count shoe is burned again at each reshuffle', () => {
    const run = setup({ lessonId: 'floor' });
    play(run, { until: (r) => of(r, 'shuffled').length >= 3, maxSeconds: 6000 });
    for (const s of of(run, 'shuffled')) {
      expect(s.burned).toBeGreaterThanOrEqual(BURN_CARDS[0]);
      expect(s.burned).toBeLessThanOrEqual(BURN_CARDS[1]);
    }
    const said = of(run, 'vigSays').filter((e) => e.mood === 'burn');
    expect(said.map((e) => e.n)).toEqual(of(run, 'shuffled').map((e) => e.running));
    expect(moods(run)).not.toContain('shuffle');
  });

  it('the Floor never ends until cashOut, and alternates running and true', () => {
    const run = setup({ lessonId: 'floor' });
    play(run, { until: afterRounds(60), maxSeconds: 3000 });
    const { w } = run;
    expect(w.phase).toBe('play');
    expect(of(run, 'runOver')).toHaveLength(0);
    expect(w.run.lives).toBe(0);
    const kinds = of(run, 'promptOpened').map((e) => e.kind);
    expect(kinds.length).toBeGreaterThanOrEqual(12);
    kinds.forEach((k, i) => expect(k).toBe(i % 2 === 0 ? 'running' : 'true'));
    for (const n of gaps(checkRounds(run))) {
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
    expect(w.lesson.streak).toBe(w.lesson.decisions + w.lesson.checks);
    expect(w.lesson.bestStreak).toBe(w.lesson.streak);

    cashOut(w);
    expect(w.phase).toBe('over');
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
    expect(sfx(run)).toContain('lesson_done');
    cashOut(w);
    expect(of(run, 'runOver')).toHaveLength(1);
  });
});

describe('integration fixes', () => {
  it('never consoles on the last round of a lesson', () => {
    // One-hand lessons that end on a right play that lost: Vig stays quiet under the results.
    let lostLast = 0;
    for (let i = 0; i < 60; i++) {
      const run = setup({ lessonId: 'u1-peek', seed: `last${i}` }, 19);
      play(run);
      const last = of(run, 'roundOver').at(-1)!;
      if (last.net < 0 && last.wrong === 0) lostLast++;
      expect(moods(run)).not.toContain('console');
    }
    expect(lostLast).toBeGreaterThan(10);
  });

  it('shuffles a fresh shoe rather than deal a fair hand when the unit has used up its cards', () => {
    // Unit 7 is two rows of pairs: 4s and 9s. Forty hands of them empty a shoe of both.
    const run = setup({ lessonId: 'u7-test', seed: 'dry' });
    run.w.lesson.spec = { ...run.w.lesson.spec, target: 40 };
    play(run);
    const starts = of(run, 'handStarted');
    expect(starts.length).toBeGreaterThanOrEqual(40);
    for (const e of starts) expect(e.item).toBeGreaterThanOrEqual(0);
    // Long before the cut card: these shuffles are the director's, and Vig calls each one.
    const shuffles = of(run, 'shuffled');
    expect(shuffles.length).toBeGreaterThan(1);
    expect(moods(run).filter((m) => m === 'shuffle')).toHaveLength(shuffles.length - 1);
  });

  it('cashOut does nothing before the first answer', () => {
    const run = setup({ lessonId: 'floor' });
    expect(cashOut(run.w)).toBe(false);
    expect(run.w.phase).toBe('play');
    expect(of(run, 'runOver')).toHaveLength(0);
    play(run, { until: afterDecisions(1) });
    expect(cashOut(run.w)).toBe(true);
    expect(of(run, 'runOver')).toEqual([{ victory: true }]);
    expect(cashOut(run.w)).toBe(false);
  });
});

describe('summarize', () => {
  it('matches the lesson', () => {
    const run = setup({ lessonId: 'u10-peek', seed: 'sum' });
    let n = 0;
    play(run, { right: () => ++n % 4 !== 0 });
    const { w } = run;
    const s = summarize(w, true);
    expect(s).toEqual({
      lessonId: 'u10-peek',
      completed: true,
      walkedOut: false,
      decisions: of(run, 'decisionGraded').length,
      right: of(run, 'decisionGraded').filter((e) => e.right).length,
      checks: of(run, 'promptAnswered').length,
      checksRight: of(run, 'promptAnswered').filter((e) => e.right).length,
      xp: of(run, 'scoreChanged').reduce((sum, e) => sum + e.delta, 0),
      promoted: of(run, 'itemGraded').filter((e) => e.to > e.from).length,
      bestStreak: w.lesson.bestStreak,
    });
    expect(s.checks).toBeGreaterThan(0);
    expect(s.right).toBeLessThan(s.decisions);
    expect(s.xp).toBe(w.run.score);
    expect(of(run, 'scoreChanged').at(-1)!.score).toBe(w.run.score);
    expect(w.run.time).toBeCloseTo(w.time, 6);
  });
});

describe('every lesson', () => {
  it('plays to the end by the book: the target is met and nothing is wrong', () => {
    for (const id of Object.keys(LESSONS)) {
      if (id === 'floor') continue;
      const run = setup({ lessonId: id, seed: `all-${id}` });
      play(run, { maxSeconds: 3000 });
      const l = run.w.lesson;
      expect(of(run, 'runOver'), id).toEqual([{ victory: true }]);
      expect(l.counted, id).toBe(lessonById(id).target);
      expect(l.right, id).toBe(l.decisions);
      expect(l.checksRight, id).toBe(l.checks);
      expect(l.misses, id).toHaveLength(0);
    }
  });
});

describe('determinism', () => {
  it('the same seed and the same presses give the same lesson', () => {
    const once = (seed: string): string => {
      const run = setup({ lessonId: 'u8-test', seed, god: true });
      let n = 0;
      play(run, { right: () => ++n % 5 !== 0 });
      return JSON.stringify([run.log, run.w.memory, run.w.lesson.misses, run.w.run]);
    };
    expect(once('same')).toBe(once('same'));
    expect(once('same')).not.toBe(once('other'));
  });
});
