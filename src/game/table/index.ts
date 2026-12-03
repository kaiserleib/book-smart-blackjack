// The round. Owns `world.table`: deals what the director asks for, takes the player's
// actions from `world.input.choice`, grades each against the book, plays the dealer,
// settles, and tells everyone through events. The director drives it with `newShoe`,
// `requestDeal` and `abandonRound`.
import { bookAction, cellOf, INSURANCE_ANSWER, INSURANCE_ITEM } from '../../content/book';
import { RULES, handTotal, hiLo, isNatural, rankValue } from '../../content/rules';
import { TIMING } from '../../content/timing';
import type { Action, Card, Hand, HandResult, Table, TablePhase } from '../../sim/types';
import type { World } from '../../sim/world';
import {
  bestResult,
  buildShoe,
  countOf,
  dealerHasBlackjack,
  dealerShouldDraw,
  isBlackjack,
  isFinished,
  legalActions,
  newHand,
  pullNot,
  pullRank,
  pullValue,
  settleHand,
  shuffle,
} from '../cards';
import type { GameModule } from '../module';

/** What the director asks the table to deal. Ranks are 1..13; 0 means "whatever comes next". */
export interface DealPlan {
  /** The player's two cards. */
  p1: number;
  p2: number;
  /** The dealer's upcard. */
  up: number;
  /** The item this deal was stacked for (for `handStarted`), or -1. */
  item: number;
  /** Offer insurance if the upcard is an ace. */
  insurance: boolean;
  /** Swap the hole card if it would give the dealer a blackjack (stacked hands). */
  noDealerBlackjack: boolean;
}

/** A fair deal: nothing stacked. */
export const FAIR_DEAL: Readonly<DealPlan> = {
  p1: 0,
  p2: 0,
  up: 0,
  item: -1,
  insurance: false,
  noDealerBlackjack: false,
};

// A deal never starts with fewer cards than this left, so a round can't run the shoe dry
// (two hands drawn out to 21 and a long dealer hand stay well under it). Only reachable
// after a very deep burn: the cut card comes long before.
const MIN_ROUND_CARDS = 30;

/** The round's one result sound, by its best hand (a bust sounds like any loss). */
const RESULT_SFX: Readonly<Record<HandResult, string>> = {
  blackjack: 'blackjack',
  win: 'win',
  push: 'push',
  lose: 'lose',
  bust: 'lose',
};

/** The insurance bet, in units. */
const INSURANCE_STAKE = 0.5;

type AfterFeedback = 'peek' | 'hands';

interface TableState {
  /** From the plan: offer insurance against an ace. */
  insurance: boolean;
  /** Cards of the opening four already out. */
  dealt: number;
  /** Counts down to the next card (deal, dealer). */
  wait: number;
  insured: boolean;
  /** What the feedback phase leads to: the peek (after insurance) or the next decision. */
  afterFeedback: AfterFeedback;
  /** Dealer phase: every player hand is bust, so the dealer only turns the hole card. */
  allBust: boolean;
  /** Dealer phase: the hole card has been turned. */
  revealed: boolean;
  /** Settle phase: results have had their time; the gap before the next hand is running. */
  inGap: boolean;
  gapT: number;
  /** Units won or lost this round, insurance included. */
  net: number;
  results: HandResult[];
}

const states = new WeakMap<World, TableState>();

function stateOf(w: World): TableState {
  let s = states.get(w);
  if (!s) {
    s = {
      insurance: false,
      dealt: 0,
      wait: 0,
      insured: false,
      afterFeedback: 'hands',
      allBust: false,
      revealed: false,
      inGap: false,
      gapT: 0,
      net: 0,
      results: [],
    };
    states.set(w, s);
  }
  return s;
}

function setPhase(t: Table, phase: TablePhase): void {
  t.phase = phase;
  t.phaseT = 0;
}

function clearDecision(t: Table): void {
  t.legal.hit = false;
  t.legal.stand = false;
  t.legal.double = false;
  t.legal.split = false;
  t.item = -1;
}

/** Builds and shuffles a fresh shoe, burns `burn` cards into the tray, emits `shuffled`. */
export function newShoe(w: World, burn = 0): void {
  const t = w.table;
  t.shoe = buildShoe();
  shuffle(t.shoe, w.rng);
  const burned = Math.max(0, Math.min(Math.floor(burn), t.shoe.length));
  t.shoePos = burned;
  t.runningCount = countOf(t.shoe, 0, burned);
  t.shuffleDue = false;
  w.events.emit('shuffled', { burned, running: t.runningCount });
  w.events.emit('sfx', { id: 'shuffle' });
}

/** The exact rank if one is left, else any card of its value, else whatever is there. */
function stack(shoe: Card[], pos: number, rank: number): void {
  if (rank <= 0) return;
  if (!pullRank(shoe, pos, rank)) pullValue(shoe, pos, rankValue(rank));
}

// Scratch for the hole-card swap, set just before `pullNot`, so the predicate is not a
// closure made per deal.
const pairScratch: Card[] = [];
function makesNatural(hole: Card): boolean {
  pairScratch[1] = hole;
  return isNatural(pairScratch);
}

/** Starts a round. Only valid while `world.table.phase` is `idle`; returns false otherwise. */
export function requestDeal(w: World, plan: Readonly<DealPlan> = FAIR_DEAL): boolean {
  const t = w.table;
  if (t.phase !== 'idle' || w.phase !== 'play') return false;
  if (t.shoe.length === 0 || t.shuffleDue || t.shoe.length - t.shoePos < MIN_ROUND_CARDS) {
    newShoe(w, 0);
  }

  // Deal order: player, dealer up, player, dealer hole.
  const pos = t.shoePos;
  stack(t.shoe, pos, plan.p1);
  stack(t.shoe, pos + 1, plan.up);
  stack(t.shoe, pos + 2, plan.p2);
  if (plan.noDealerBlackjack) {
    pairScratch[0] = t.shoe[pos + 1] as Card;
    if (makesNatural(t.shoe[pos + 3] as Card)) pullNot(t.shoe, pos + 3, makesNatural);
  }

  const s = stateOf(w);
  s.insurance = plan.insurance;
  s.dealt = 0;
  s.wait = 0;
  s.insured = false;
  s.afterFeedback = 'hands';
  s.allBust = false;
  s.revealed = false;
  s.inGap = false;
  s.gapT = 0;
  s.net = 0;
  s.results.length = 0;

  t.dealer.length = 0;
  t.hands.length = 0;
  t.hands.push(newHand());
  t.holeHidden = true;
  t.active = 0;
  clearDecision(t);
  setPhase(t, 'deal');
  w.events.emit('handStarted', { item: plan.item });
  w.events.emit('sfx', { id: 'chip' });
  return true;
}

/**
 * Ends the round in progress without settling (third strike). The table goes idle; no
 * `roundOver`. The cards stay where they lie until the next deal, so the walk-out has
 * something to light.
 */
export function abandonRound(w: World): void {
  const t = w.table;
  if (t.phase === 'idle') return;
  clearDecision(t);
  setPhase(t, 'idle');
  t.shuffleDue = t.shoePos >= RULES.cutCard;
}

function dealToPlayer(w: World, handIndex: number): void {
  const t = w.table;
  const hand = t.hands[handIndex] as Hand;
  const c = t.shoe[t.shoePos++] as Card;
  hand.cards.push(c);
  hand.done = isFinished(hand);
  t.runningCount += hiLo(c.rank);
  w.events.emit('cardDealt', {
    to: 'player',
    hand: handIndex,
    index: hand.cards.length - 1,
    rank: c.rank,
    suit: c.suit,
    faceUp: true,
  });
  w.events.emit('sfx', { id: 'card' });
}

function dealToDealer(w: World, faceUp: boolean): void {
  const t = w.table;
  const c = t.shoe[t.shoePos++] as Card;
  t.dealer.push(c);
  // The hole card is counted when it is turned.
  if (faceUp) t.runningCount += hiLo(c.rank);
  w.events.emit('cardDealt', {
    to: 'dealer',
    hand: 0,
    index: t.dealer.length - 1,
    rank: c.rank,
    suit: c.suit,
    faceUp,
  });
  w.events.emit('sfx', { id: 'card' });
}

function revealHole(w: World): void {
  const t = w.table;
  if (!t.holeHidden) return;
  const hole = t.dealer[1] as Card;
  t.holeHidden = false;
  t.runningCount += hiLo(hole.rank);
  w.events.emit('holeRevealed', { rank: hole.rank, suit: hole.suit });
  w.events.emit('sfx', { id: 'flip' });
}

function enterFeedback(w: World, after: AfterFeedback): void {
  stateOf(w).afterFeedback = after;
  clearDecision(w.table);
  setPhase(w.table, 'feedback');
}

function grade(
  w: World,
  item: number,
  handIndex: number,
  chosen: Action | 'insure' | 'noInsure',
  correct: Action | 'insure' | 'noInsure',
): void {
  const t = w.table;
  const right = chosen === correct;
  const last = t.last;
  last.item = item;
  last.chosen = chosen;
  last.correct = correct;
  last.right = right;
  last.hand = handIndex;
  const hand = t.hands[handIndex] as Hand;
  hand.graded++;
  if (!right) hand.wrong++;
  w.events.emit('decisionGraded', { item, hand: handIndex, chosen, correct, right });
  w.events.emit('sfx', { id: right ? 'correct' : 'wrong' });
}

function settle(w: World): void {
  const t = w.table;
  const s = stateOf(w);
  revealHole(w);
  s.net = 0;
  if (s.insured) {
    s.net = dealerHasBlackjack(t.dealer) ? INSURANCE_STAKE * RULES.insurancePays : -INSURANCE_STAKE;
  }
  s.results.length = 0;
  for (let i = 0; i < t.hands.length; i++) {
    const hand = t.hands[i] as Hand;
    const out = settleHand(hand, t.dealer);
    hand.done = true;
    hand.result = out.result;
    s.net += out.net;
    s.results.push(out.result);
    w.events.emit('handSettled', { hand: i, result: out.result, net: out.net });
  }
  w.events.emit('sfx', { id: RESULT_SFX[bestResult(s.results)] });
  s.inGap = false;
  s.gapT = 0;
  clearDecision(t);
  setPhase(t, 'settle');
}

function finishRound(w: World): void {
  const t = w.table;
  const s = stateOf(w);
  let graded = 0;
  let wrong = 0;
  for (let i = 0; i < t.hands.length; i++) {
    const hand = t.hands[i] as Hand;
    graded += hand.graded;
    wrong += hand.wrong;
  }
  setPhase(t, 'idle');
  t.rounds++;
  t.shuffleDue = t.shoePos >= RULES.cutCard;
  // Last: a listener may ask for the next deal from inside this event.
  w.events.emit('roundOver', { net: s.net, graded, wrong, best: bestResult(s.results) });
}

/** The first hand at or after `active` that can still act goes to the player; none → the dealer. */
function nextDecision(w: World): void {
  const t = w.table;
  for (let i = t.active; i < t.hands.length; i++) {
    const hand = t.hands[i] as Hand;
    if (hand.done) continue;
    t.active = i;
    legalActions(hand, t.hands.length, t.legal);
    t.item = cellOf(hand.cards, (t.dealer[0] as Card).rank, t.legal.split);
    setPhase(t, 'player');
    return;
  }
  const s = stateOf(w);
  s.allBust = true;
  for (let i = 0; i < t.hands.length; i++) {
    if (handTotal((t.hands[i] as Hand).cards).total <= 21) s.allBust = false;
  }
  s.revealed = false;
  s.wait = TIMING.holeReveal;
  clearDecision(t);
  setPhase(t, 'dealer');
}

/** The peek, and naturals: either ends the round with no decision. */
function resolveOpening(w: World): void {
  const t = w.table;
  if (dealerHasBlackjack(t.dealer) || isBlackjack(t.hands[0] as Hand)) settle(w);
  else nextDecision(w);
}

function updateDeal(w: World, dt: number): void {
  const t = w.table;
  const s = stateOf(w);
  s.wait -= dt;
  if (s.wait > 0) return;
  // Carrying the remainder keeps the cards `dealGap` apart on average, whatever the tick.
  s.wait += TIMING.dealGap;
  if (s.dealt < 4) {
    if (s.dealt === 0 || s.dealt === 2) dealToPlayer(w, 0);
    else dealToDealer(w, s.dealt === 1);
    s.dealt++;
    return;
  }
  // One more gap has passed since the hole card, so it has landed before anything is
  // asked or settled.
  if (s.insurance && (t.dealer[0] as Card).rank === 1) {
    t.item = INSURANCE_ITEM;
    setPhase(t, 'insurance');
    w.events.emit('insuranceOffered', {});
    return;
  }
  resolveOpening(w);
}

function updateInsurance(w: World): void {
  const choice = w.input.choice;
  if (choice !== 'insure' && choice !== 'noInsure') return;
  stateOf(w).insured = choice === 'insure';
  grade(w, INSURANCE_ITEM, 0, choice, INSURANCE_ANSWER);
  // A listener may have ended the round (abandonRound) while it was being told.
  if (w.table.phase !== 'insurance') return;
  enterFeedback(w, 'peek');
}

function split(w: World): void {
  const t = w.table;
  const hand = t.hands[t.active] as Hand;
  // The original first card stays at index 0: that is what makes a split ace one.
  const second = newHand([hand.cards.pop() as Card], true);
  hand.fromSplit = true;
  t.hands.splice(t.active + 1, 0, second);
  w.events.emit('handSplit', {});
  dealToPlayer(w, t.active);
  dealToPlayer(w, t.active + 1);
}

function updatePlayer(w: World): void {
  const t = w.table;
  const choice = w.input.choice;
  if (choice !== 'hit' && choice !== 'stand' && choice !== 'double' && choice !== 'split') return;
  if (!t.legal[choice]) return;
  const handIndex = t.active;
  grade(w, t.item, handIndex, choice, bookAction(t.item, t.legal.double));
  if (t.phase !== 'player') return;
  const hand = t.hands[handIndex] as Hand;
  if (choice === 'stand') {
    hand.done = true;
  } else if (choice === 'hit') {
    dealToPlayer(w, handIndex);
  } else if (choice === 'double') {
    hand.doubled = true;
    dealToPlayer(w, handIndex);
  } else {
    split(w);
  }
  enterFeedback(w, 'hands');
}

function updateFeedback(w: World): void {
  const t = w.table;
  if (t.last.right) {
    if (t.phaseT < TIMING.feedbackRight) return;
  } else {
    if (t.phaseT < TIMING.feedbackWrongMin) return;
    if (t.phaseT < TIMING.feedbackWrongMax && w.input.choice !== 'next') return;
  }
  if (stateOf(w).afterFeedback === 'peek') resolveOpening(w);
  else nextDecision(w);
}

function updateDealer(w: World, dt: number): void {
  const t = w.table;
  const s = stateOf(w);
  if (s.allBust) {
    settle(w);
    return;
  }
  if (w.input.choice === 'next') {
    revealHole(w);
    while (dealerShouldDraw(t.dealer)) dealToDealer(w, true);
    settle(w);
    return;
  }
  s.wait -= dt;
  if (s.wait > 0) return;
  s.wait += TIMING.dealerGap;
  if (!s.revealed) {
    s.revealed = true;
    revealHole(w);
  } else if (dealerShouldDraw(t.dealer)) {
    dealToDealer(w, true);
  } else {
    settle(w);
  }
}

function updateSettle(w: World, dt: number): void {
  const s = stateOf(w);
  const skip = w.input.choice === 'next';
  if (!s.inGap) {
    if (w.table.phaseT < TIMING.settle && !skip) return;
    s.inGap = true;
    s.gapT = 0;
    return;
  }
  s.gapT += dt;
  if (s.gapT >= TIMING.handGap || skip) finishRound(w);
}

function update(w: World, dt: number): void {
  // Frozen under the walk-out and the results: the last position stays on show.
  if (w.phase !== 'play') return;
  const t = w.table;
  t.phaseT += dt;
  switch (t.phase) {
    case 'deal':
      updateDeal(w, dt);
      break;
    case 'insurance':
      updateInsurance(w);
      break;
    case 'player':
      updatePlayer(w);
      break;
    case 'feedback':
      updateFeedback(w);
      break;
    case 'dealer':
      updateDealer(w, dt);
      break;
    case 'settle':
      updateSettle(w, dt);
      break;
    case 'idle':
      break;
  }
}

export const tableModule: GameModule = {
  name: 'table',
  systems: [{ name: 'table', update }],
};
