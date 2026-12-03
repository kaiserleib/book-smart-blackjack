// Bots for the headless harness. Each writes `world.input.choice` once per tick, the
// same Intent GameScene fills. This file also loads in the browser (the gallery's game
// section), so it must stay free of Node and Vitest imports. Keep the exported shape:
// `Bot`, `idleBot`, `bookBot`, `godBot`, `wrongBot`, `learnerBot`, `SKILLS`.
//
// What is right at any moment comes from `src/game/hint.ts`, the same function behind the
// `__game.hint()` dev hook: no bot restates the book.
import {
  CELL_COUNT,
  codeOf,
  COL_COUNT,
  colOfCell,
  INSURANCE_ITEM,
  ITEM_COUNT,
  ROW_COUNT,
  ROW_PAIR_FIRST,
  ROW_SOFT_FIRST,
  rowOfCell,
} from '../../src/content/book';
import { createRng, type Rng } from '../../src/engine/rng';
import { askedOf, canSkip, rightChoice, type Asked } from '../../src/game/hint';
import { ACTIONS, type Action, type Choice } from '../../src/sim/types';
import type { World } from '../../src/sim/world';

export interface Bot {
  readonly name: string;
  /** Strikes don't count (`world.god`) for the whole run. */
  readonly god: boolean;
  /** Called once per run, after the world is built. Bots seed their own rng from the run seed. */
  start(w: World): void;
  /** Called every tick before the systems run. */
  decide(w: World): void;
}

/** Never presses anything: proves nothing crashes with no input. */
export function idleBot(): Bot {
  return {
    name: 'idle',
    god: false,
    start() {},
    decide(w) {
      w.input.choice = null;
    },
  };
}

/** How a simulated student behaves (docs/design.md → "Bots and balance"). */
export interface BotSkill {
  name: string;
  /** Ticks between a prompt appearing and the answer. */
  reactTicks: number;
  /** Chance of knowing an item never seen before. */
  prior: number;
  /** How much one exposure closes the gap to certainty, 0..1. */
  learn: number;
  /** Fraction of that knowledge lost per day away. */
  forget: number;
}

export const SKILLS = {
  novice: { name: 'novice', reactTicks: 120, prior: 0.35, learn: 0.25, forget: 0.12 },
  typical: { name: 'typical', reactTicks: 90, prior: 0.55, learn: 0.4, forget: 0.06 },
  expert: { name: 'expert', reactTicks: 45, prior: 0.85, learn: 0.6, forget: 0.02 },
} as const satisfies Record<string, BotSkill>;

export type SkillId = keyof typeof SKILLS;

/** Ticks a bot looks at a decision before pressing, unless told otherwise. */
export const BOT_REACT_TICKS = 6;

const OPTS: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

/** A wrong answer to what is being asked: legal, and never the right one. `pick` 0..1 chooses among several. */
function wrongChoice(w: World, right: Choice, pick = 0): Choice {
  const asked = askedOf(w);
  if (asked === 'prompt') {
    const n = w.prompt.options.length;
    const at = OPTS.indexOf(right);
    return OPTS[(at + 1 + Math.floor(pick * (n - 1))) % n] ?? right;
  }
  if (asked === 'insurance') return 'insure';
  // Hit and stand are always legal, so there is always another action.
  const others: Action[] = [];
  for (const a of ACTIONS) if (a !== right && w.table.legal[a]) others.push(a);
  return others[Math.min(others.length - 1, Math.floor(pick * others.length))] ?? right;
}

/**
 * The shared player: waits `reactTicks` at each decision, then answers it by the book
 * (`right`) or against it, and presses `next` through every wait that can be skipped.
 */
function player(name: string, god: boolean, right: boolean, reactTicks: number): Bot {
  let looked = 0;
  return {
    name,
    god,
    start(w) {
      looked = 0;
      w.god = god;
    },
    decide(w) {
      w.input.choice = null;
      if (w.phase !== 'play') return;
      const answer = rightChoice(w);
      if (answer === null) {
        looked = 0;
        // Deal and right feedback ignore it; everything else moves on.
        w.input.choice = 'next';
        return;
      }
      if (++looked < reactTicks) return;
      looked = 0;
      w.input.choice = right ? answer : wrongChoice(w, answer);
    },
  };
}

/** Plays the book and always knows the count. */
export function bookBot(reactTicks = BOT_REACT_TICKS): Bot {
  return player('book', false, true, reactTicks);
}

/** The same player with strikes off: for filming, screenshots and "does the run hold up" tests. */
export function godBot(reactTicks = BOT_REACT_TICKS): Bot {
  return player('god-book', true, true, reactTicks);
}

/**
 * The book at a human pace: answers `reactTicks` after each question (90 = 1.5 s) and lets
 * every wait run its course. For measuring how long a lesson takes.
 */
export function pacedBot(reactTicks = 90): Bot {
  let looked = 0;
  return {
    name: 'paced',
    god: false,
    start() {
      looked = 0;
    },
    decide(w) {
      w.input.choice = null;
      const answer = rightChoice(w);
      if (answer === null) looked = 0;
      else if (++looked >= reactTicks) {
        looked = 0;
        w.input.choice = answer;
      }
    },
  };
}

/** Never plays the book: a legal action that is not the book's, a wrong count, insurance taken. */
export function wrongBot(reactTicks = BOT_REACT_TICKS): Bot {
  return player('wrong', false, false, reactTicks);
}

// --- The learner: a simulated student (docs/design.md → "Bots and balance") ---

/** How the student model turns exposures into knowledge. Bot-side numbers, not game tunables. */
export const LEARNER = {
  /** With the chart (or the count, or the tags legend) in front of it, it reads the answer. */
  readRight: 0.98,
  /** In a peek lesson it opens the book when it is less sure than this. */
  peekBelow: 0.6,
  /** Shown the book, or scolded with the right play: the exposure teaches this much more. */
  shownBoost: 1.5,
  /**
   * People learn rules, not cells: an exposure also teaches the cells of the same row with
   * the same answer, and the same upcard in the rows around it with the same answer.
   */
  rowShare: 0.5,
  colShare: 0.3,
  /** Each exposure of a cell makes it this much harder to forget (spacing). */
  spacing: 1,
  /** Count checks: the chance of a right count starts at `prior × countPrior`... */
  countPrior: 0.6,
  /** ...and each check seen closes this share of `learn` of the gap. */
  countLearn: 0.15,
  /** Tags are three groups: easier to start with, and each card teaches a little. */
  tagPriorBonus: 0.25,
  tagLearn: 0.12,
  /** A timed prompt is answered within this share of its limit. */
  limitShare: 0.6,
} as const;

/** What a student carries from one lesson to the next. Plain data: JSON-safe. */
export interface LearnerState {
  /** Chance of knowing each item, 0..1 (length ITEM_COUNT). */
  know: number[];
  /** Times each item was met at the table. */
  reps: number[];
  /** Count checks and tags seen so far. */
  checks: number;
  tags: number;
  /** The day of the last lesson; -1 before the first. */
  lastDay: number;
}

export interface LearnerOptions {
  /** Seed for the bot's own rng; default the run's seed. */
  seed?: string;
  /** Press `next` through the dealer and settle waits (multi-day simulations: the sim time is not being measured). */
  hurry?: boolean;
}

export interface LearnerBot extends Bot {
  readonly skill: BotSkill;
  exportState(): LearnerState;
  importState(state: LearnerState): void;
  /** The bot's present chance of answering `item` right with the book shut. */
  knows(item: number): number;
}

function freshState(skill: BotSkill): LearnerState {
  return {
    know: new Array<number>(ITEM_COUNT).fill(skill.prior),
    reps: new Array<number>(ITEM_COUNT).fill(0),
    checks: 0,
    tags: 0,
    lastDay: -1,
  };
}

const groupFirst = (row: number): number =>
  row >= ROW_PAIR_FIRST ? ROW_PAIR_FIRST : row >= ROW_SOFT_FIRST ? ROW_SOFT_FIRST : 0;
const groupEnd = (row: number): number =>
  row >= ROW_PAIR_FIRST ? ROW_COUNT : row >= ROW_SOFT_FIRST ? ROW_PAIR_FIRST : ROW_SOFT_FIRST;

/**
 * A simulated student. For each item it holds a chance of knowing it, starting at
 * `skill.prior`, moved toward 1 by `skill.learn` on each exposure (more when the book was
 * shown or it was scolded) and back toward the prior by `skill.forget` per day away. It
 * answers from that chance with its own rng, reads the chart in open lessons, peeks in
 * peek lessons when unsure, and gets better at the count with every check.
 */
export function learnerBot(skill: BotSkill, opts: LearnerOptions = {}): LearnerBot {
  let st = freshState(skill);
  let rng: Rng = createRng(`learner#${skill.name}`);
  let looked = 0;
  /** The decision being looked at, and what the bot has made up its mind to do about it. */
  let planned: Asked = null;
  let plannedItem = -2;
  let peekFirst = false;
  let answerRight = true;
  let pick = 0;

  const bump = (item: number, gain: number): void => {
    const k = st.know[item] ?? skill.prior;
    st.know[item] = k + (1 - k) * Math.min(1, gain);
  };

  const learn = (item: number, shown: boolean): void => {
    const gain = skill.learn * (shown ? LEARNER.shownBoost : 1);
    bump(item, gain);
    st.reps[item] = (st.reps[item] ?? 0) + 1;
    if (item >= CELL_COUNT) return;
    const row = rowOfCell(item);
    const col = colOfCell(item);
    const code = codeOf(item);
    for (let c = 0; c < COL_COUNT; c++) {
      const other = row * COL_COUNT + c;
      if (c !== col && codeOf(other) === code) bump(other, gain * LEARNER.rowShare);
    }
    for (let r = groupFirst(row); r < groupEnd(row); r++) {
      const other = r * COL_COUNT + col;
      if (r !== row && codeOf(other) === code) bump(other, gain * LEARNER.colShare);
    }
  };

  const forget = (days: number): void => {
    if (days <= 0) return;
    for (let i = 0; i < ITEM_COUNT; i++) {
      const keep = Math.pow(1 - skill.forget / (1 + LEARNER.spacing * (st.reps[i] ?? 0)), days);
      const k = st.know[i] ?? skill.prior;
      // Only what was learned fades; what it walked in with stays.
      if (k > skill.prior) st.know[i] = skill.prior + (k - skill.prior) * keep;
    }
  };

  const countSkill = (): number => {
    const p0 = skill.prior * LEARNER.countPrior;
    return 1 - (1 - p0) * Math.pow(1 - skill.learn * LEARNER.countLearn, st.checks);
  };
  const tagSkill = (): number => {
    const p0 = Math.min(0.95, skill.prior + LEARNER.tagPriorBonus);
    return 1 - (1 - p0) * Math.pow(1 - skill.learn * LEARNER.tagLearn, st.tags);
  };

  /** How sure the bot is of what is being asked, book shut. */
  const confidence = (w: World, asked: Asked): number => {
    if (asked === 'prompt') return w.prompt.kind === 'tag' ? tagSkill() : countSkill();
    return st.know[asked === 'insurance' ? INSURANCE_ITEM : w.table.item] ?? skill.prior;
  };

  const plan = (w: World, asked: Asked): void => {
    const l = w.lesson;
    const sure = confidence(w, asked);
    // The book (or the count readout, or the legend) answers the question when it is the
    // thing being asked about: the chart for a play, the readout or legend for a prompt.
    const hands = l.spec.mode === 'hands';
    const helps = asked === 'prompt' ? !hands : hands;
    const open = helps && l.bookOpen;
    peekFirst = helps && !open && l.spec.kind === 'peek' && sure < LEARNER.peekBelow;
    answerRight = rng.chance(open || peekFirst ? Math.max(sure, LEARNER.readRight) : sure);
    pick = rng.next();
  };

  const reactTicks = (w: World): number => {
    const limit = w.prompt.open ? w.prompt.limit : 0;
    if (limit <= 0) return skill.reactTicks;
    return Math.max(1, Math.min(skill.reactTicks, Math.floor(limit * 60 * LEARNER.limitShare)));
  };

  return {
    name: `learner-${skill.name}`,
    god: false,
    skill,
    start(w) {
      rng = createRng(`${opts.seed ?? w.run.seed}#learner#${skill.name}`);
      looked = 0;
      planned = null;
      plannedItem = -2;
      if (st.lastDay >= 0) forget(w.today - st.lastDay);
      st.lastDay = Math.max(st.lastDay, w.today);
      w.events.on('decisionGraded', (e) => {
        const l = w.lesson;
        const shown = !e.right || (l.spec.mode === 'hands' && (l.bookOpen || l.peeked));
        learn(e.item, shown);
      });
      w.events.on('promptAnswered', (e) => {
        if (e.kind === 'tag') st.tags++;
        else st.checks++;
      });
    },
    decide(w) {
      w.input.choice = null;
      if (w.phase !== 'play') return;
      const asked = askedOf(w);
      if (asked === null) {
        planned = null;
        if (!canSkip(w)) {
          looked = 0;
          return;
        }
        // A scolding is read before it is tapped away; the dealer's draw is watched.
        const feedback = w.table.phase === 'feedback' || w.prompt.open;
        if (opts.hurry || (feedback && ++looked >= skill.reactTicks)) {
          looked = 0;
          w.input.choice = 'next';
        }
        return;
      }
      const item = asked === 'prompt' ? -1 : w.table.item;
      if (planned !== asked || plannedItem !== item) {
        planned = asked;
        plannedItem = item;
        looked = 0;
        plan(w, asked);
      }
      if (++looked < reactTicks(w)) return;
      looked = 0;
      if (peekFirst) {
        // Looks it up, then takes another moment to find the cell.
        peekFirst = false;
        w.input.choice = 'book';
        return;
      }
      const answer = rightChoice(w);
      if (answer === null) return;
      w.input.choice = answerRight ? answer : wrongChoice(w, answer, pick);
      planned = null;
    },
    exportState() {
      return { ...st, know: st.know.slice(), reps: st.reps.slice() };
    },
    importState(state) {
      st = { ...state, know: state.know.slice(), reps: state.reps.slice() };
      for (let i = 0; i < ITEM_COUNT; i++) {
        st.know[i] ??= skill.prior;
        st.reps[i] ??= 0;
      }
    },
    knows(item) {
      return st.know[item] ?? skill.prior;
    },
  };
}
