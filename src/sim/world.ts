import { ITEM_COUNT } from '../content/book';
import { lessonById, STRIKES } from '../content/course';
import { EventBus, type GameEvents } from '../engine/events';
import { createRng, type Rng } from '../engine/rng';
import type { Renderer } from '../gfx/renderer';
import type { EntityId, Intent, Lesson, LessonSpec, Memory, Prompt, Table } from './types';

/** play: the lesson is live. over: it has ended and the scene is about to show results. */
export type Phase = 'play' | 'over';

export interface RunState {
  seed: string;
  /** XP earned so far in this lesson. */
  score: number;
  /** Strikes left: 3 at the start of a test, 0 in lessons that have none. */
  lives: number;
  /** Seconds of play in this lesson. Written by the director. */
  time: number;
}

export interface World {
  tick: number;
  /** Seconds since the world was created. */
  time: number;
  /** The ONLY randomness source in the sim. */
  rng: Rng;
  events: EventBus<GameEvents>;
  /** Written before systems run. */
  input: Intent;
  phase: Phase;
  /** Cheat: strikes don't count (`?god`, god bots, ad capture). */
  god: boolean;
  run: RunState;
  nextId(): EntityId;
  /** Today's day number (local days since the epoch). Injected, so the sim never reads a clock. */
  today: number;
  /** The round in progress. Written only by the table module. */
  table: Table;
  /** The lesson in progress. Written only by the lesson module. */
  lesson: Lesson;
  /** The count check or tag on screen. Written only by the count module. */
  prompt: Prompt;
  /** Working copy of the player's memory; the lesson module applies grades to it. */
  memory: Memory;
}

export interface System {
  name: string;
  update(w: World, dt: number): void;
}

export interface DrawLayer {
  name: string;
  /** table 0, tray and shoe 10, cards 40, vig 50, book 60, controls 65, fx 70, stamps 75, spotlight 90, fx overlay 95, hud 100 */
  z: number;
  draw(w: World, r: Renderer, alpha: number): void;
}

export interface WorldOptions {
  seed?: string;
  god?: boolean;
  /** Lesson id from `content/course.ts`; default the first lesson. */
  lessonId?: string;
  /** Overrides the lesson table's spec (Daily Review's pool and length come from the save). */
  spec?: LessonSpec;
  /** The saved memory; copied. Default: a new player's. */
  memory?: Memory;
  /** Default 0. */
  today?: number;
}

export const DEFAULT_SEED = 'seed';

/** A new player's memory: every item at strength 0. */
export function createMemory(): Memory {
  const zeros = (): number[] => new Array<number>(ITEM_COUNT).fill(0);
  return { strength: zeros(), due: zeros(), seen: zeros(), wrong: zeros() };
}

/** A deep copy, padded or cut to ITEM_COUNT. */
export function copyMemory(m: Memory): Memory {
  const out = createMemory();
  for (let i = 0; i < ITEM_COUNT; i++) {
    out.strength[i] = m.strength[i] ?? 0;
    out.due[i] = m.due[i] ?? 0;
    out.seen[i] = m.seen[i] ?? 0;
    out.wrong[i] = m.wrong[i] ?? 0;
  }
  return out;
}

function createTable(): Table {
  return {
    phase: 'idle',
    phaseT: 0,
    shoe: [],
    shoePos: 0,
    runningCount: 0,
    dealer: [],
    holeHidden: true,
    hands: [],
    active: 0,
    legal: { hit: false, stand: false, double: false, split: false },
    item: -1,
    last: { item: -1, chosen: 'stand', correct: 'stand', right: true, hand: 0 },
    rounds: 0,
    shuffleDue: false,
  };
}

function createLesson(spec: LessonSpec): Lesson {
  return {
    spec,
    counted: 0,
    decisions: 0,
    right: 0,
    checks: 0,
    checksRight: 0,
    maxStrikes: spec.kind === 'test' ? STRIKES : 0,
    bookOpen: spec.kind === 'open',
    peeked: false,
    streak: 0,
    bestStreak: 0,
    promoted: 0,
    misses: [],
    walkedOut: false,
  };
}

export function createWorld(opts: WorldOptions = {}): World {
  const seed = opts.seed ?? DEFAULT_SEED;
  const spec = opts.spec ?? lessonById(opts.lessonId);
  const lesson = createLesson(spec);
  let id = 0;
  return {
    tick: 0,
    time: 0,
    rng: createRng(seed),
    events: new EventBus<GameEvents>(),
    input: { x: 0, y: 0, targetX: null, targetY: null, action: false, choice: null },
    phase: 'play',
    god: opts.god ?? false,
    run: { seed, score: 0, lives: lesson.maxStrikes, time: 0 },
    nextId: () => ++id,
    today: opts.today ?? 0,
    table: createTable(),
    lesson,
    prompt: {
      open: false,
      kind: 'running',
      options: [],
      answer: 0,
      chosen: -1,
      t: 0,
      answeredT: 0,
      limit: 0,
      card: null,
    },
    memory: opts.memory ? copyMemory(opts.memory) : createMemory(),
  };
}
