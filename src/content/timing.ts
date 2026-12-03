// Every wait at the table, in seconds (docs/design.md → "Timings").

export const TIMING = {
  dealGap: 0.18,
  /** Drawing only: how long a card takes to slide from the shoe. */
  cardSlide: 0.15,
  feedbackRight: 0.25,
  /** After a wrong decision: nothing skips it before `Min`; it ends by itself at `Max`. */
  feedbackWrongMin: 0.8,
  feedbackWrongMax: 5,
  holeReveal: 0.35,
  dealerGap: 0.35,
  settle: 0.9,
  handGap: 0.3,
  promptRight: 0.6,
  promptWrong: 1.6,
  /** GameScene: run over → results overlay. */
  overVictory: 1.2,
  overWalkedOut: 2.4,
} as const;

/** Tag drill: seconds allowed per card, first → last, in a line. */
export const TAG_LIMITS = {
  lessonFirst: 4,
  lessonLast: 1.5,
  testFirst: 3,
  testLast: 1,
} as const;

/** Count-check cadence: a check after every N rounds, N drawn from [min, max]. */
export const CHECK_EVERY = {
  open: [1, 1],
  peek: [2, 2],
  test: [2, 4],
  floor: [3, 5],
} as const;

/** Unit 11 and the Floor: cards burned before the first hand, [min, max]. */
export const BURN_CARDS = [52, 156] as const;
