// The director. Owns `world.lesson`, `world.memory`, `world.run` and `world.phase`: picks
// each hand through the scheduler, applies every grade to memory, hands out XP and
// strikes, opens the book on a peek, asks for count checks and tags, tells Vig when to
// speak, and ends the lesson. It never touches the cards: the table and the count module
// do, and the director listens.
import { INSURANCE_ITEM, ITEM_COUNT } from '../../content/book';
import { MISSES_KEPT } from '../../content/course';
import { SRS } from '../../content/srs';
import { BURN_CARDS, CHECK_EVERY, TAG_LIMITS } from '../../content/timing';
import { CONSOLE_CHANCE, PRAISE_EVERY } from '../../content/vig';
import { XP } from '../../content/xp';
import type { GameEvents } from '../../engine/events';
import { SUITS, type Card, type LessonSpec, type PromptKind } from '../../sim/types';
import type { System, World } from '../../sim/world';
import { ranksLeft } from '../cards';
import { openPrompt } from '../count';
import type { GameModule } from '../module';
import { applyGrade, drawItem, lessonPool, ranksForItem, Requeue, reviewPool } from '../srs';
import { FAIR_DEAL, newShoe, requestDeal, type DealPlan } from '../table';

/** What a finished lesson hands to the save and the results screen. */
export interface LessonSummary {
  lessonId: string;
  /** Finished (not walked out, not quit). */
  completed: boolean;
  walkedOut: boolean;
  decisions: number;
  right: number;
  checks: number;
  checksRight: number;
  xp: number;
  promoted: number;
  bestStreak: number;
}

// The numbers live in `src/content/`; these names are kept for the tests that read them here.
export { CONSOLE_CHANCE, PRAISE_EVERY };
export const MAX_MISSES = MISSES_KEPT;

// Where XP pops up (playfield px): just above the hand (on the cards it can't be read),
// above the tag drill's big card, or over the prompt's buttons.
const HAND_X = 120;
const SPLIT_X = [66, 174] as const;
const HAND_Y = 148;
const TAG_Y = 128;
const CHECK_Y = 300;

/** `Prompt.chosen` while it waits for an answer. */
const WAITING = -1;

// One shared card per rank and suit: a tag shows a card without making one.
const TAG_CARDS: readonly Card[] = SUITS.flatMap((suit) =>
  Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit })),
);

interface Director {
  /** `startRun` has been called: until then the director leaves the table alone. */
  started: boolean;
  /** Cells the lesson draws from, and due cells of earlier units mixed in (may be empty). */
  pool: number[];
  review: number[];
  /** `dealt[item] > 0`: already dealt in this lesson. */
  dealt: Uint8Array;
  requeue: Requeue;
  /** Hands asked for so far: the requeue's clock. */
  hands: number;
  /** Hands of silent help still to come. */
  helpLeft: number;
  /** Credit answers in a row, for praise. */
  creditRun: number;
  /** Shoes shuffled so far; the first is the lesson's own. */
  shuffles: number;
  /** Rounds since the last count check, and how many make the next one due. */
  sinceCheck: number;
  checkAfter: number;
  /** A count check is waiting to open (it opens from the system, not mid-tick). */
  checkDue: boolean;
  /** The Floor alternates running and true. */
  nextCheck: PromptKind;
  /** The target was reached with a check still to answer: finish when it closes. */
  finishDue: boolean;
  left: number[];
  plan: DealPlan;
}

const directors = new WeakMap<World, Director>();

function newDirector(): Director {
  return {
    started: false,
    pool: [],
    review: [],
    dealt: new Uint8Array(ITEM_COUNT),
    requeue: new Requeue(),
    hands: 0,
    helpLeft: 0,
    creditRun: 0,
    shuffles: 0,
    sinceCheck: 0,
    checkAfter: 1,
    checkDue: false,
    nextCheck: 'running',
    finishDue: false,
    left: new Array<number>(14).fill(0),
    plan: { ...FAIR_DEAL },
  };
}

function directorOf(w: World): Director {
  let d = directors.get(w);
  if (!d) {
    d = newDirector();
    directors.set(w, d);
  }
  return d;
}

const isCounting = (spec: LessonSpec): boolean => spec.mode === 'running' || spec.mode === 'true';

/** Cards to burn off a fresh shoe: only true-count lessons burn any. */
function drawBurn(w: World): number {
  return w.lesson.spec.mode === 'true' ? w.rng.int(BURN_CARDS[0], BURN_CARDS[1]) : 0;
}

function drawCadence(w: World, d: Director): void {
  const kind = w.lesson.spec.kind;
  const [min, max] = CHECK_EVERY[kind === 'review' ? 'test' : kind];
  d.sinceCheck = 0;
  d.checkAfter = min === max ? min : w.rng.int(min, max);
}

function emitProgress(w: World): void {
  w.events.emit('lessonProgress', { counted: w.lesson.counted, target: w.lesson.spec.target });
}

/**
 * Starts the lesson in `w.lesson.spec`, with `startCounted` hands already counted
 * (the "jump to moment" hook, `?t=`).
 */
export function startRun(w: World, startCounted = 0): void {
  const l = w.lesson;
  const spec = l.spec;
  const d = newDirector();
  directors.set(w, d);
  d.started = true;
  l.counted = Math.max(0, Math.floor(startCounted));

  d.pool = lessonPool(spec);
  if (spec.kind === 'review') {
    // The review never teaches: only cells the player has met. A memory with none (a dev
    // jump straight into the review) falls back to the whole pool.
    const met = d.pool.filter((item) => (w.memory.strength[item] ?? 0) >= 1);
    if (met.length > 0) d.pool = met;
  } else if (spec.stacked && spec.unit >= 2) {
    d.review = reviewPool(spec.unit, w.memory, w.today);
  }
  if (isCounting(spec)) drawCadence(w, d);

  // First, so views reset before the shoe's own events reach them.
  w.events.emit('runStarted', { time: l.counted });
  w.events.emit('songRequested', { id: spec.kind === 'test' ? 'pitboss' : 'lounge' });
  newShoe(w, drawBurn(w));
  emitProgress(w);
  w.events.emit('vigSays', { mood: 'open' });
  if (w.table.shoePos > 0) w.events.emit('vigSays', { mood: 'burn', n: w.table.runningCount });
}

function finish(w: World): void {
  if (w.phase !== 'play') return;
  const l = w.lesson;
  w.phase = 'over';
  w.events.emit('sfx', { id: 'lesson_done' });
  if (l.spec.kind === 'test') {
    if (l.right === l.decisions && l.checksRight === l.checks) {
      w.events.emit('sfx', { id: 'perfect' });
    }
    w.events.emit('vigSays', { mood: 'pass' });
  }
  w.events.emit('runOver', { victory: true });
}

/**
 * Ends the lesson now as finished (the Floor's CASH OUT). False, and nothing happens, once
 * it is over or before anything has been answered: sitting down and leaving is not a lesson
 * (no XP, no streak), so the caller should treat that as a quit.
 */
export function cashOut(w: World): boolean {
  const l = w.lesson;
  if (w.phase !== 'play' || l.decisions + l.checks === 0) return false;
  finish(w);
  return true;
}

/** Hands of silent help still to come (0 when it is off). For bots and tests: nothing shows it. */
export function silentHelpLeft(w: World): number {
  return directorOf(w).helpLeft;
}

/** The lesson so far, for the save and the results screen. Valid at any time. */
export function summarize(w: World, completed: boolean): LessonSummary {
  const l = w.lesson;
  return {
    lessonId: l.spec.id,
    completed,
    walkedOut: l.walkedOut,
    decisions: l.decisions,
    right: l.right,
    checks: l.checks,
    checksRight: l.checksRight,
    xp: w.run.score,
    promoted: l.promoted,
    bestStreak: l.bestStreak,
  };
}

function addXp(w: World, delta: number, x: number, y: number): void {
  if (delta <= 0) return;
  w.run.score += delta;
  w.events.emit('scoreChanged', { score: w.run.score, delta, x, y });
}

function rightAnswer(w: World): void {
  const l = w.lesson;
  l.streak++;
  if (l.streak > l.bestStreak) l.bestStreak = l.streak;
}

function setBook(w: World, open: boolean, peek: boolean): void {
  const l = w.lesson;
  if (l.bookOpen === open) return;
  l.bookOpen = open;
  w.events.emit('bookToggled', { open, peek });
}

/**
 * A wrong answer where strikes count. True if Vig has spoken for it (the second strike's
 * warning, the walk-out), so the caller keeps its own line to itself. After the third the
 * lesson is over when this returns.
 */
function strike(w: World, d: Director): boolean {
  const l = w.lesson;
  if (l.maxStrikes <= 0 || w.god || w.run.lives <= 0) return false;
  w.run.lives--;
  w.events.emit('lifeLost', { livesLeft: w.run.lives });
  w.events.emit('sfx', { id: 'strike' });
  if (w.run.lives === 0) {
    l.walkedOut = true;
    // The table and the prompt freeze by themselves: the last position stays on show.
    w.phase = 'over';
    w.events.emit('walkedOut', {});
    w.events.emit('vigSays', { mood: 'out' });
    w.events.emit('sfx', { id: 'walked_out' });
    w.events.emit('runOver', { victory: false });
    return true;
  }
  if (l.maxStrikes - w.run.lives < SRS.helpAfterStrikes) return false;
  d.helpLeft = SRS.helpHands;
  w.events.emit('vigSays', { mood: 'strike' });
  return true;
}

function onDecisionGraded(w: World, e: GameEvents['decisionGraded']): void {
  const d = directorOf(w);
  if (!d.started || w.phase !== 'play') return;
  const l = w.lesson;
  const hands = l.spec.mode === 'hands';
  l.decisions++;
  // In counting lessons the "book" is the count readout: it says nothing about the play.
  const credit = e.right && (!hands || (!l.bookOpen && !l.peeked));
  const { from, to } = applyGrade(w.memory, e.item, e.right, credit, w.today);
  if (to > from) l.promoted++;
  w.events.emit('itemGraded', { item: e.item, right: e.right, credit, from, to });

  if (e.right) {
    l.right++;
    rightAnswer(w);
    const xp = hands && l.peeked ? XP.peeked : XP.decision[l.spec.kind];
    const x = w.table.hands.length > 1 ? (SPLIT_X[e.hand] ?? HAND_X) : HAND_X;
    addXp(w, xp, x, HAND_Y);
    d.creditRun = credit ? d.creditRun + 1 : 0;
    if (credit && d.creditRun % PRAISE_EVERY === 0) w.events.emit('vigSays', { mood: 'praise' });
    return;
  }

  l.streak = 0;
  d.creditRun = 0;
  if (l.misses.length < MAX_MISSES && !l.misses.some((m) => m.item === e.item)) {
    l.misses.push({ item: e.item, chosen: e.chosen, correct: e.correct });
  }
  if (l.spec.stacked) d.requeue.add(e.item, d.hands, w.rng);
  if (!strike(w, d)) {
    w.events.emit('vigSays', {
      mood: 'scold',
      item: e.item,
      chosen: e.chosen,
      correct: e.correct,
    });
  }
}

function onRoundOver(w: World, e: GameEvents['roundOver']): void {
  const d = directorOf(w);
  if (!d.started || w.phase !== 'play') return;
  const l = w.lesson;
  const spec = l.spec;
  if (e.graded > 0) {
    l.counted++;
    emitProgress(w);
  }
  const done = spec.target > 0 && l.counted >= spec.target;
  if (e.wrong > 0 && e.net > 0) {
    w.events.emit('vigSays', { mood: 'scoldWon' });
  } else if (e.wrong === 0 && e.graded > 0 && e.net < 0 && w.rng.chance(CONSOLE_CHANCE) && !done) {
    // Not on the lesson's last round: the line would sit half-read under the results.
    w.events.emit('vigSays', { mood: 'console' });
  }
  if (spec.kind === 'peek') {
    setBook(w, false, false);
    // A peek at the count costs the next check its XP, however many rounds away it is.
    if (!isCounting(spec)) l.peeked = false;
  }

  if (isCounting(spec) && ++d.sinceCheck >= d.checkAfter) {
    d.checkDue = true;
    d.finishDue = done;
    drawCadence(w, d);
  }
  if (done && !d.checkDue) finish(w);
}

function onShuffled(w: World, e: GameEvents['shuffled']): void {
  const d = directorOf(w);
  // The first shoe is the lesson's own: `startRun` speaks for it.
  if (!d.started || d.shuffles++ === 0 || w.phase !== 'play') return;
  if (e.burned > 0) w.events.emit('vigSays', { mood: 'burn', n: e.running });
  else w.events.emit('vigSays', { mood: 'shuffle' });
}

function onPromptAnswered(w: World, e: GameEvents['promptAnswered']): void {
  const d = directorOf(w);
  if (!d.started || w.phase !== 'play') return;
  const l = w.lesson;
  const tag = e.kind === 'tag';
  if (tag) {
    l.decisions++;
    l.counted++;
    emitProgress(w);
    if (e.right) l.right++;
  } else {
    l.checks++;
    if (e.right) l.checksRight++;
  }
  if (e.right) {
    rightAnswer(w);
    if (!l.peeked) addXp(w, tag ? XP.tag : XP.check, HAND_X, tag ? TAG_Y : CHECK_Y);
    return;
  }
  l.streak = 0;
  d.creditRun = 0;
  if (!tag) w.events.emit('vigSays', { mood: 'count', n: e.answer });
  strike(w, d);
}

function onPromptClosed(w: World): void {
  const d = directorOf(w);
  if (!d.started || w.phase !== 'play') return;
  const l = w.lesson;
  if (l.spec.kind === 'peek') {
    setBook(w, false, false);
    l.peeked = false;
  }
  const tagsDone = l.spec.mode === 'tags' && l.spec.target > 0 && l.counted >= l.spec.target;
  if (d.finishDue || tagsDone) finish(w);
}

/** `book`: a peek, where the lesson allows one and there is something to peek at. */
function peek(w: World): void {
  const l = w.lesson;
  if (l.spec.kind !== 'peek' || l.bookOpen) return;
  const t = w.table;
  const p = w.prompt;
  const asking = p.open && p.chosen === WAITING;
  let allowed: boolean;
  if (l.spec.mode === 'hands') allowed = t.phase === 'player' || t.phase === 'insurance';
  else if (l.spec.mode === 'tags') allowed = asking;
  else allowed = t.phase !== 'idle' || asking;
  if (!allowed) return;
  l.peeked = true;
  setBook(w, true, true);
}

function nextTag(w: World): void {
  const l = w.lesson;
  const test = l.spec.kind === 'test';
  const first = test ? TAG_LIMITS.testFirst : TAG_LIMITS.lessonFirst;
  const last = test ? TAG_LIMITS.testLast : TAG_LIMITS.lessonLast;
  // The last card of the lesson gets exactly `last`.
  const f = l.spec.target > 1 ? Math.min(1, l.counted / (l.spec.target - 1)) : 0;
  const card = TAG_CARDS[w.rng.int(0, TAG_CARDS.length - 1)] as Card;
  openPrompt(w, { kind: 'tag', card, limit: first + (last - first) * f });
}

function nextCheck(w: World, d: Director): void {
  const spec = w.lesson.spec;
  let kind: PromptKind = spec.mode === 'true' ? 'true' : 'running';
  if (spec.kind === 'floor') {
    kind = d.nextCheck;
    d.nextCheck = kind === 'running' ? 'true' : 'running';
  }
  d.checkDue = false;
  openPrompt(w, { kind });
}

/** The next cell to deal in a stacked lesson, or −1 for an empty pool. */
function pickItem(w: World, d: Director, queued: boolean): number {
  if (queued) {
    const again = d.requeue.take(d.hands);
    if (again >= 0) return again;
  }
  if (d.review.length > 0 && w.rng.chance(SRS.reviewChance)) {
    return drawItem(d.review, w.memory, w.today, w.rng, d.dealt, false);
  }
  return drawItem(d.pool, w.memory, w.today, w.rng, d.dealt, d.helpLeft > 0);
}

function nextHand(w: World, d: Director): void {
  const spec = w.lesson.spec;
  const t = w.table;
  const plan = d.plan;
  plan.p1 = plan.p2 = plan.up = 0;
  plan.item = -1;
  plan.insurance = spec.insurance;
  plan.noDealerBlackjack = false;
  d.hands++;
  // Shuffled here, not left to the table: stacking has to look at the shoe that will be
  // dealt from, and a true-count shoe is burned like the first (the table's burns nothing).
  if (t.shuffleDue) newShoe(w, drawBurn(w));

  if (spec.stacked) {
    ranksLeft(t.shoe, t.shoePos, d.left);
    let item = pickItem(w, d, true);
    let ranks = item >= 0 ? ranksForItem(item, d.left, w.rng) : null;
    if (!ranks && item >= 0) {
      // The shoe can't make that cell: one more draw, then a fresh shoe (a unit of two
      // pair rows uses up its ranks long before the cut card). Only if even a fresh
      // shoe can't make the cell is the hand dealt fair.
      item = pickItem(w, d, false);
      ranks = item >= 0 ? ranksForItem(item, d.left, w.rng) : null;
      if (!ranks && item >= 0) {
        newShoe(w, drawBurn(w));
        ranksLeft(t.shoe, t.shoePos, d.left);
        ranks = ranksForItem(item, d.left, w.rng);
      }
    }
    if (ranks && item >= 0) {
      plan.p1 = ranks.p1;
      plan.p2 = ranks.p2;
      plan.up = ranks.up;
      plan.item = item;
      // The insurance item is the offer itself: the hole card stays whatever it is.
      plan.noDealerBlackjack = item !== INSURANCE_ITEM;
      if (item === INSURANCE_ITEM) plan.insurance = true;
      d.dealt[item] = 1;
    }
    if (d.helpLeft > 0) d.helpLeft--;
  }
  requestDeal(w, plan);
}

function update(w: World, dt: number): void {
  if (w.phase !== 'play') return;
  w.run.time += dt;
  const d = directorOf(w);
  if (!d.started) return;
  const choice = w.input.choice;
  if (choice === 'book') peek(w);
  if (w.table.phase !== 'idle' || w.prompt.open) return;
  const tags = w.lesson.spec.mode === 'tags';
  if (tags || d.checkDue) {
    // The count module runs later this tick: an option already pressed would answer a
    // prompt the player has not seen.
    if (choice !== null && choice.startsWith('opt')) return;
    if (tags) nextTag(w);
    else nextCheck(w, d);
    return;
  }
  nextHand(w, d);
}

const director: System = { name: 'lesson', update };

export const lessonModule: GameModule = {
  name: 'lesson',
  init(w) {
    w.events.on('decisionGraded', (e) => onDecisionGraded(w, e));
    w.events.on('roundOver', (e) => onRoundOver(w, e));
    w.events.on('shuffled', (e) => onShuffled(w, e));
    w.events.on('promptAnswered', (e) => onPromptAnswered(w, e));
    w.events.on('promptClosed', () => onPromptClosed(w));
  },
  systems: [director],
};
