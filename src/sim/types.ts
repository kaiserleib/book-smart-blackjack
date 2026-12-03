// Core contracts. Change only additively; note changes in your ticket's "Contract changes".

export type EntityId = number;

/** What a player can do with a hand. */
export const ACTIONS = ['hit', 'stand', 'double', 'split'] as const;
export type Action = (typeof ACTIONS)[number];

/**
 * One press. `book` opens the book (peek); `next` skips a wait; `opt0`..`opt4` answer the
 * open prompt by option index; `insure` / `noInsure` answer the insurance offer.
 */
export type Choice =
  Action | 'book' | 'next' | 'insure' | 'noInsure' | 'opt0' | 'opt1' | 'opt2' | 'opt3' | 'opt4';

/** Playfield, logical px. Origin top-left, +y down. Matches `engine/display.ts`. */
export const WORLD_W = 240;
export const WORLD_H = 400;

/** One tick of player intent. Written before any system runs (input module, bots, tests). */
export interface Intent {
  /** Stick/keys vector, each -1..1, length ≤ 1. Used when the target is null. */
  x: number;
  y: number;
  /** Mouse mode: the playfield point to move toward; null on stick/keys. */
  targetX: number | null;
  targetY: number | null;
  /** True on the tick the player taps, clicks or presses confirm. */
  action: boolean;
  /**
   * The button pressed this tick, or null. This game's only real input: GameScene, bots
   * and tests write it before the tick; `game.step` clears it afterwards.
   */
  choice: Choice | null;
}

/** Every pooled entity. `active=false` means the slot is free. */
export interface Body {
  active: boolean;
  id: EntityId;
  /** Center, logical px. */
  x: number;
  y: number;
  /** For render interpolation; set at the start of each tick by the owning system. */
  prevX: number;
  prevY: number;
  /** px / second */
  vx: number;
  vy: number;
  /** Collision radius. */
  r: number;
}

// --- Cards ---

export const SUITS = ['s', 'h', 'd', 'c'] as const;
export type Suit = (typeof SUITS)[number];

/** `rank` 1..13: 1 ace, 11 jack, 12 queen, 13 king. Cards are immutable and shared. */
export interface Card {
  readonly rank: number;
  readonly suit: Suit;
}

/** How a settled hand came out, from the player's side. */
export type HandResult = 'blackjack' | 'win' | 'push' | 'lose' | 'bust';

/** One player hand at the table (two after a split). */
export interface Hand {
  cards: Card[];
  doubled: boolean;
  /** Made by splitting: a two-card 21 here is not a blackjack. */
  fromSplit: boolean;
  /** No more decisions: stood, doubled, bust, 21, or split aces. */
  done: boolean;
  /** Set at settle; null while the round is live. */
  result: HandResult | null;
  /** Decisions graded on this hand so far, and how many were wrong. */
  graded: number;
  wrong: number;
}

/**
 * Where the round is.
 * idle: waiting for the director to ask for a hand. deal: cards going out.
 * insurance: waiting for insure / noInsure. player: waiting for an action on `active`.
 * feedback: a decision was just graded; `lastRight` says how. dealer: hole shown, drawing.
 * settle: results on show.
 */
export type TablePhase =
  'idle' | 'deal' | 'insurance' | 'player' | 'feedback' | 'dealer' | 'settle';

/** The last graded decision, kept for drawing (book ring, pulsing button, stamp). */
export interface LastGrade {
  /** Item id (cell 0..279, or 280 for insurance); -1 before the first decision. */
  item: number;
  chosen: Action | 'insure' | 'noInsure';
  correct: Action | 'insure' | 'noInsure';
  right: boolean;
  /** Index into `table.hands`. */
  hand: number;
}

/** Written only by the table module. */
export interface Table {
  phase: TablePhase;
  /** Seconds spent in `phase`. */
  phaseT: number;
  /** The whole shoe in deal order; `shoePos` is the next card out. */
  shoe: Card[];
  shoePos: number;
  /** Hi-Lo count of every card turned face up since the shuffle. */
  runningCount: number;
  /** Dealer's cards: index 0 is the upcard, index 1 the hole card. */
  dealer: Card[];
  /** The hole card is face down. */
  holeHidden: boolean;
  hands: Hand[];
  /** The hand being played, an index into `hands`. */
  active: number;
  /** Legal actions for the active hand in the `player` phase; all false otherwise. */
  legal: Record<Action, boolean>;
  /** The item the pending decision will be graded on (cell or 280); -1 when none is pending. */
  item: number;
  last: LastGrade;
  /** Rounds finished since the world was made. */
  rounds: number;
  /** A reshuffle is due before the next deal. */
  shuffleDue: boolean;
}

// --- Lessons ---

export type LessonKind = 'open' | 'peek' | 'test' | 'review' | 'floor';
/** hands: strategy from a stacked shoe. tags: the Hi-Lo flash drill. running / true: fair shoe with count checks. */
export type LessonMode = 'hands' | 'tags' | 'running' | 'true';

/** One lesson, from `src/content/course.ts`. */
export interface LessonSpec {
  id: string;
  /** 1..12; 0 for Daily Review. */
  unit: number;
  kind: LessonKind;
  mode: LessonMode;
  /** Counted hands (or cards, in tags) to finish; 0 = endless. */
  target: number;
  /** Chart rows this lesson draws its cells from. */
  rows: readonly number[];
  /** The insurance item is taught and offered. */
  insurance: boolean;
  /** Stack the shoe toward due cells; false = fair shoe. */
  stacked: boolean;
}

/** A decision the player got wrong, for the results screen. */
export interface Miss {
  item: number;
  chosen: Action | 'insure' | 'noInsure';
  correct: Action | 'insure' | 'noInsure';
}

/** Written only by the lesson module (the director). */
export interface Lesson {
  spec: LessonSpec;
  /** Hands with at least one graded decision (tags: cards answered). */
  counted: number;
  /** Graded decisions of every kind, and how many were right. */
  decisions: number;
  right: number;
  /** Count checks asked and answered right. */
  checks: number;
  checksRight: number;
  /** 3 in a test, 0 elsewhere. `world.run.lives` is what is left. */
  maxStrikes: number;
  /** The book (or the count, in counting lessons) is on screen right now. */
  bookOpen: boolean;
  /** The player peeked during the current hand: no credit until the next one. */
  peeked: boolean;
  /** Consecutive right answers, and the best in this lesson. */
  streak: number;
  bestStreak: number;
  /** Items whose strength went up this lesson. */
  promoted: number;
  /** Unique wrong decisions, oldest first, at most 12. */
  misses: Miss[];
  /** The run ended on the third strike. */
  walkedOut: boolean;
}

/** Why Vig is speaking; the keys of the line table in `src/content/vig.ts`. */
export type VigMood =
  | 'open'
  | 'scold'
  | 'scoldWon'
  | 'praise'
  | 'console'
  | 'count'
  | 'strike'
  | 'out'
  | 'pass'
  | 'guilt'
  | 'shuffle'
  | 'burn';

// --- Prompts (count checks and the tag drill) ---

export type PromptKind = 'running' | 'true' | 'tag';

/** Written only by the count module. */
export interface Prompt {
  /** A prompt is on screen and waiting (or showing its feedback). */
  open: boolean;
  kind: PromptKind;
  /** Button values, left to right: 5 for a count check, 3 (-1, 0, +1) for a tag. */
  options: number[];
  /** The right value. */
  answer: number;
  /** Index the player chose, or -1 while waiting; -2 = timed out. */
  chosen: number;
  /** Seconds since it opened, and since it was answered. */
  t: number;
  answeredT: number;
  /** Seconds allowed; 0 = no limit. */
  limit: number;
  /** The card on show, for a tag. */
  card: Card | null;
}

// --- Spaced repetition ---

/** The player's memory of the book: one entry per item, indexed by item id (length ITEM_COUNT). */
export interface Memory {
  /** 0 new .. 5 mastered. */
  strength: number[];
  /** Day number the item is next due. */
  due: number[];
  seen: number[];
  wrong: number[];
}
