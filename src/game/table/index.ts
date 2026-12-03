// STUB (T10 fills this): the round. Owns `world.table`: deals, takes the player's
// actions from `world.input.choice`, grades each against the book, plays the dealer,
// settles, and tells everyone through events. The director drives it with the two
// functions below.
import type { World } from '../../sim/world';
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

/** Builds and shuffles a fresh shoe, burns `burn` cards into the tray, emits `shuffled`. */
export function newShoe(_w: World, _burn = 0): void {}

/** Starts a round. Only valid while `world.table.phase` is `idle`; returns false otherwise. */
export function requestDeal(_w: World, _plan: Readonly<DealPlan> = FAIR_DEAL): boolean {
  return false;
}

/** Ends the round in progress without settling (third strike). The table goes idle; no `roundOver`. */
export function abandonRound(_w: World): void {}

export const tableModule: GameModule = { name: 'table' };
