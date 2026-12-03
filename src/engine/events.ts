import type { Action, HandResult, PromptKind, Suit, VigMood } from '../sim/types';

type Listener<P> = (payload: P) => void;
type ListenerMap<E> = { [K in keyof E]?: Listener<E[K]>[] };

/**
 * Synchronous typed event bus. Listener arrays are copy-on-write, so `emit`
 * doesn't allocate and listeners may subscribe or unsubscribe mid-dispatch
 * (the change takes effect on the next emit).
 */
export class EventBus<E extends object> {
  private listeners: ListenerMap<E> = {};

  on<K extends keyof E>(type: K, fn: Listener<E[K]>): () => void {
    this.listeners[type] = [...(this.listeners[type] ?? []), fn];
    return () => this.off(type, fn);
  }

  off<K extends keyof E>(type: K, fn: Listener<E[K]>): void {
    const list = this.listeners[type];
    if (!list) return;
    const i = list.indexOf(fn);
    if (i < 0) return;
    this.listeners[type] = list.length === 1 ? undefined : list.filter((_, j) => j !== i);
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const list = this.listeners[type];
    if (!list) return;
    for (let i = 0; i < list.length; i++) (list[i] as Listener<E[K]>)(payload);
  }

  /** Removes listeners for one event type, or all of them. */
  clear(type?: keyof E): void {
    if (type === undefined) this.listeners = {};
    else this.listeners[type] = undefined;
  }
}

/** Payload for events that carry no data; emit them with `{}`. */
export type NoPayload = Record<string, never>;

/**
 * Everything modules say to each other. Add events at the end; never change a payload.
 * Positions are playfield px.
 */
export interface GameEvents {
  // --- Run flow ---
  /** A lesson began. `time` is the number of hands it was started with already counted (`?t=`). */
  runStarted: { time: number };
  /** XP gained. `score` is the lesson's XP so far. */
  scoreChanged: { score: number; delta: number; x: number; y: number };
  /** A strike, in a test. */
  lifeLost: { livesLeft: number };
  /** The lesson ended: finished (true) or walked out on the third strike (false). */
  runOver: { victory: boolean };
  // --- The table (emitted by the table module) ---
  /** A fresh shoe. `burned` cards went straight to the tray, leaving `running` as the count. */
  shuffled: { burned: number; running: number };
  /** A round is starting. `item` is the cell the deal was stacked for, or -1 for a fair deal. */
  handStarted: { item: number };
  /** `hand` and `index` say where it lands (`hand` is 0 for the dealer). Face down: the hole card. */
  cardDealt: {
    to: 'player' | 'dealer';
    hand: number;
    index: number;
    rank: number;
    suit: Suit;
    faceUp: boolean;
  };
  holeRevealed: { rank: number; suit: Suit };
  insuranceOffered: NoPayload;
  /** A decision was chosen and graded against the book. `item` 280 is the insurance offer. */
  decisionGraded: {
    item: number;
    hand: number;
    chosen: Action | 'insure' | 'noInsure';
    correct: Action | 'insure' | 'noInsure';
    right: boolean;
  };
  /** The active hand was split into two. */
  handSplit: NoPayload;
  /** `net` in bet units: +1.5 blackjack, +1 win, 0 push, -1 lose; doubled hands ±2. */
  handSettled: { hand: number; result: HandResult; net: number };
  /** Every hand is settled and the table is idle. `graded` and `wrong` count this round's decisions. */
  roundOver: { net: number; graded: number; wrong: number; best: HandResult };
  // --- The lesson (emitted by the lesson module) ---
  /** Memory was updated for a graded item. `credit`: right with the book shut and no peek. */
  itemGraded: { item: number; right: boolean; credit: boolean; from: number; to: number };
  /** The book (or the count readout) opened or closed. `peek`: the player asked for it. */
  bookToggled: { open: boolean; peek: boolean };
  lessonProgress: { counted: number; target: number };
  /** Vig should speak. `item`, `chosen`, `correct` fill a scold; `n` fills a count line. */
  vigSays: {
    mood: VigMood;
    item?: number;
    chosen?: Action | 'insure' | 'noInsure';
    correct?: Action | 'insure' | 'noInsure';
    n?: number;
  };
  /** Third strike: the walk-out is starting. `runOver` follows. */
  walkedOut: NoPayload;
  // --- Prompts (emitted by the count module) ---
  promptOpened: { kind: PromptKind };
  /** `chosen` is the value picked, or null on a timeout. */
  promptAnswered: { kind: PromptKind; right: boolean; answer: number; chosen: number | null };
  /** The prompt's feedback has finished and it has left the screen. */
  promptClosed: { kind: PromptKind; right: boolean };
  // --- Presentation ---
  songRequested: { id: string };
  /** `pitch` multiplies the preset's frequencies (1 = as written). */
  sfx: { id: string; x?: number; pitch?: number };
  shake: { mag: number; dur: number };
  hitstop: { dur: number };
  haptic: { kind: 'light' | 'medium' | 'heavy' };
  toast: { text: string };
  pauseRequested: NoPayload;
}
