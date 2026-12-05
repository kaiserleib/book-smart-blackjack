// The intro a new player sees before the course (docs/design.md → "The intro"): what the
// game is, what basic strategy and the book are, and how the course teaches it.
// Upper case, like everything Vig says. `says` fits his bubble (4 rows of 29); `body`
// paragraphs wrap to INTRO_BODY_WIDTH (intro.test.ts holds both to it).
// No chart answer is written here: the example's play is looked up in the book.
import type { Action, Card } from '../sim/types';
import {
  bookAction,
  BOOK_ROWS,
  cellOf,
  COL_LABELS,
  colOfCell,
  ROW_COUNT,
  rowOfCell,
  type BookRow,
} from './book';
import { LESSONS, UNITS } from './course';
import { handTotal } from './rules';
import { ACTION_VERB, fillLine } from './vig';

/** The picture a page shows above its text. */
export type IntroFigure = 'table' | 'plays' | 'example' | 'chart' | 'graded' | 'plan' | 'memory';

export interface IntroPage {
  id: string;
  title: string;
  /** Vig's line for the page. */
  says: string;
  figure: IntroFigure;
  /** Paragraphs under the figure. */
  body: readonly string[];
}

/** Characters of the `ui` font per row of body text. */
export const INTRO_BODY_WIDTH = 33;
/** Most rows a page's body may take, counting one blank row between paragraphs. */
export const INTRO_BODY_ROWS = 11;

/** The hand every page's example uses: a hard total from unit 1, against a strong card. */
export const INTRO_EXAMPLE: { readonly player: readonly Card[]; readonly dealerUp: Card } = {
  player: [
    { rank: 10, suit: 's' },
    { rank: 6, suit: 'h' },
  ],
  dealerUp: { rank: 10, suit: 'd' },
};

/** The example's cell and the book's play for it. */
export function introExample(): { cell: number; action: Action; total: number } {
  const cell = cellOf(INTRO_EXAMPLE.player, INTRO_EXAMPLE.dealerUp.rank, false);
  return {
    cell,
    action: bookAction(cell, true),
    total: handTotal(INTRO_EXAMPLE.player).total,
  };
}

/** Units that teach the chart itself: the ones before counting starts. */
export function bookUnitCount(): number {
  const first = UNITS.findIndex((u) => u.mode !== 'hands');
  return first < 0 ? UNITS.length : first;
}

/** What `{hand}`, `{up}`, `{play}`, `{units}`, `{rows}` and `{hands}` stand for. */
export function introVars(): Record<string, string | number> {
  const ex = introExample();
  const up = COL_LABELS[colOfCell(ex.cell)] as string;
  return {
    hand: (BOOK_ROWS[rowOfCell(ex.cell)] as BookRow).name,
    up: up === 'T' ? '10' : up,
    play: ACTION_VERB[ex.action],
    units: bookUnitCount(),
    rows: ROW_COUNT,
    hands: LESSONS[UNITS[0]?.lessons[0] ?? '']?.target ?? 0,
  };
}

/** What each of the four plays does, for the buttons page. */
export const INTRO_PLAYS: readonly { action: Action; label: string; text: string }[] = [
  { action: 'hit', label: 'HIT', text: 'TAKE ANOTHER CARD.' },
  { action: 'stand', label: 'STAND', text: 'KEEP WHAT YOU HAVE.' },
  { action: 'double', label: 'DOUBLE', text: 'DOUBLE THE BET FOR ONE LAST CARD.' },
  { action: 'split', label: 'SPLIT', text: 'TURN A PAIR INTO TWO HANDS.' },
];

/** The three lessons of a unit, for the plan page. `kind` is the lesson kind it describes. */
export const INTRO_LESSONS: readonly {
  kind: 'open' | 'peek' | 'test';
  label: string;
  text: string;
}[] = [
  { kind: 'open', label: 'OPEN', text: 'THE BOOK IS ON THE TABLE. READ IT, PLAY IT.' },
  { kind: 'peek', label: 'PEEK', text: 'THE BOOK IS SHUT. TAP IT IF YOU ARE STUCK.' },
  { kind: 'test', label: 'TEST', text: 'NO BOOK. THREE WRONG PLAYS AND YOU ARE OUT.' },
];

const PAGES: readonly IntroPage[] = [
  {
    id: 'game',
    title: 'THE GAME',
    says: "I'M VIG. I DEAL. SIT DOWN AND I'LL TELL YOU HOW THIS WORKS.",
    figure: 'table',
    body: [
      'BLACKJACK: GET CLOSER TO 21 THAN THE DEALER WITHOUT GOING OVER.',
      'YOU SEE ONE OF MY TWO CARDS. WHAT YOU DO NEXT DEPENDS ON THAT CARD AS MUCH AS ON YOURS.',
      'THIS IS A TRAINER. THE CHIPS ARE PLAY MONEY.',
    ],
  },
  {
    id: 'plays',
    title: 'FOUR PLAYS',
    says: 'EVERY HAND, YOU PICK ONE OF FOUR PLAYS. THAT IS ALL YOU EVER DECIDE.',
    figure: 'plays',
    body: ['A PLAY YOU CANNOT MAKE RIGHT NOW IS DIMMED.'],
  },
  {
    id: 'strategy',
    title: 'BASIC STRATEGY',
    says: 'FOR EVERY HAND THERE IS ONE BEST PLAY. IT IS MATH. IT IS NOT A HUNCH.',
    figure: 'example',
    body: [
      'BASIC STRATEGY IS THAT BEST PLAY FOR EVERY HAND YOU CAN HOLD AGAINST EVERY CARD I CAN SHOW.',
      'IT WAS WORKED OUT OVER MILLIONS OF HANDS. {hand} AGAINST A {up}: {play}. EVERY TIME, WHATEVER HAPPENED LAST TIME.',
    ],
  },
  {
    id: 'book',
    title: 'THE BOOK',
    says: 'PLAYERS CALL BASIC STRATEGY "THE BOOK". THIS CHART IS THE BOOK.',
    figure: 'chart',
    body: [
      'FIND YOUR HAND DOWN THE SIDE AND MY CARD ALONG THE TOP. WHERE THEY MEET IS THE PLAY.',
      'T IS ANY TEN: 10, J, Q OR K. THIS IS ONE CORNER OF THE BOOK. ALL OF IT IS {rows} ROWS.',
    ],
  },
  {
    id: 'graded',
    title: 'HOW I GRADE',
    says: "I GRADE THE PLAY, NOT THE RESULT. WIN WITH THE WRONG PLAY AND IT'S STILL WRONG.",
    figure: 'graded',
    body: [
      'MAKE A WRONG PLAY AND I STOP, SHOW YOU THE RIGHT ONE AND WHERE IT SITS IN THE BOOK.',
      'YOU WILL BE WRONG A LOT AT FIRST. THAT IS NOT YOU FAILING. THAT IS HOW THE BOOK GETS IN.',
    ],
  },
  {
    id: 'plan',
    title: 'THE PLAN',
    says: 'NOBODY LEARNS THE BOOK IN ONE SITTING. WE TAKE IT A FEW ROWS AT A TIME.',
    figure: 'plan',
    body: [
      '{units} UNITS COVER THE BOOK. EACH UNIT IS A FEW ROWS AND THREE LESSONS. PASS THE TEST TO OPEN THE NEXT UNIT.',
    ],
  },
  {
    id: 'memory',
    title: 'IT COMES BACK',
    says: 'MISS A HAND AND IT COMES BACK. TODAY. TOMORROW. NEXT WEEK. UNTIL YOU KNOW IT COLD.',
    figure: 'memory',
    body: [
      'EVERY SQUARE OF THE BOOK IS TRACKED. GET ONE RIGHT WITH THE BOOK SHUT AND IT WAITS LONGER BEFORE IT RETURNS.',
      'YOUR FIRST LESSON: {hands} HANDS, BOOK OPEN. I RING THE SQUARE. YOU PRESS WHAT IT SAYS.',
    ],
  },
];

/** The pages in order, with the example and the course numbers filled in. */
export function introPages(): IntroPage[] {
  const vars = introVars();
  return PAGES.map((p) => ({
    ...p,
    says: fillLine(p.says, vars),
    body: p.body.map((b) => fillLine(b, vars)),
  }));
}

export const INTRO_PAGE_COUNT = PAGES.length;
