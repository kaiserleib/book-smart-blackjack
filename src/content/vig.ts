// STUB (T04 fills this): everything Vig says, by mood (docs/design.md → "Vig").
// Lines are upper case and fit 4 lines of 29 characters once wrapped. Scold lines may
// use {hand}, {up}, {did} and {should}; count and burn lines use {n}.
import type { VigMood } from '../sim/types';

export const VIG_LINES: Readonly<Record<VigMood, readonly string[]>> = {
  open: ["BOOK'S OPEN. FOR NOW."],
  scold: ['{hand} AGAINST {up} AND YOU {did}. THE BOOK SAYS {should}.'],
  scoldWon: ['YOU WON. YOU WERE STILL WRONG.'],
  praise: ["FINE. THAT'S THE PLAY."],
  console: ["RIGHT PLAY, WRONG CARD. THAT'S THE GAME."],
  count: ["COUNT'S {n}. KEEP UP."],
  strike: ["ONE MORE AND YOU'RE OUT."],
  out: ['SECURITY. SHOW OUR GUEST THE DOOR.'],
  pass: ["DON'T LET IT GO TO YOUR HEAD."],
  guilt: ["TWO DAYS. THE CASINO DIDN'T TAKE TWO DAYS OFF."],
  shuffle: ["SHUFFLE. COUNT'S ZERO."],
  burn: ["WE'RE PART-WAY IN. COUNT'S {n}."],
};
