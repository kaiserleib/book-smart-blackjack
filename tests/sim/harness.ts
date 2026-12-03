// Headless runs: the sim modules only, a bot on the controls, no DOM. Used by the
// smoke test here and by balance and playthrough tests the integration ticket adds.
import type { GameEvents } from '../../src/engine/events';
import { createHeadlessGame, type Game } from '../../src/game/game';
import { startRun } from '../../src/game/lesson';
import type { LessonSpec, Memory } from '../../src/sim/types';
import type { World, WorldOptions } from '../../src/sim/world';
import type { Bot } from './bots';

export const DT = 1 / 60;

/** Every event type, so a run's log and hash cover all of them. Append with GameEvents. */
export const EVENT_TYPES: readonly (keyof GameEvents)[] = [
  'runStarted',
  'scoreChanged',
  'lifeLost',
  'runOver',
  'shuffled',
  'handStarted',
  'cardDealt',
  'holeRevealed',
  'insuranceOffered',
  'decisionGraded',
  'handSplit',
  'handSettled',
  'roundOver',
  'itemGraded',
  'bookToggled',
  'lessonProgress',
  'vigSays',
  'walkedOut',
  'promptOpened',
  'promptAnswered',
  'promptClosed',
  'songRequested',
  'sfx',
  'shake',
  'hitstop',
  'haptic',
  'toast',
  'pauseRequested',
];

/** Too frequent to be worth reading in a log (still hashed). */
const NOISY = new Set<keyof GameEvents>(['sfx', 'shake', 'hitstop', 'haptic', 'cardDealt']);

export interface LoggedEvent {
  tick: number;
  type: keyof GameEvents;
  /** Payload snapshot, serialized at emit time. */
  data: string;
}

/** victory: the lesson was finished. death: walked out. timeout: still going when time ran out. */
export type Outcome = 'victory' | 'death' | 'timeout';

export interface SimResult {
  outcome: Outcome;
  /** Lesson time at the end, seconds. */
  endT: number;
  ticks: number;
}

export interface RunStats {
  seed: string;
  bot: string;
  /** XP earned. */
  score: number;
  /** Strikes taken. */
  livesLost: number;
  /** Hands counted toward the lesson's target. */
  counted: number;
  decisions: number;
  right: number;
  rounds: number;
  /** Count checks asked, and answered right. */
  checks: number;
  checksRight: number;
  /** Stacked deals, and how many of them started on the cell they were stacked for. */
  stacked: number;
  stackedHit: number;
}

export interface SimRun {
  /** The world as the run left it (for `summarize`, the lesson's misses, the table). */
  world: World;
  /** Readable log (noisy events left out). */
  events: LoggedEvent[];
  /** FNV-1a over every event plus the final world state: equal for equal seed and bot. */
  hash: string;
  /** The player's memory at the end of the lesson. */
  memory: Memory;
  result: SimResult;
  stats: RunStats;
}

export interface SimOptions {
  /** Start with this many hands already counted (the `?t=` hook). */
  startT?: number;
  /** Lesson id; default the first lesson. */
  lessonId?: string;
  /** Overrides the course table's spec (Daily Review: `reviewSpec(...)`). */
  spec?: LessonSpec;
  /** The player's memory going in; default a new player's. */
  memory?: Memory;
  today?: number;
  /** Called after every tick (for test probes). */
  onTick?: (w: World) => void;
}

/** Builds a game exactly as GameScene.enter does, minus input, fx, HUD and audio. */
export function createSimGame(seed: string, opts: SimOptions = {}): Game {
  const game = createHeadlessGame(worldOptions(seed, opts));
  startRun(game.world, opts.startT ?? 0);
  return game;
}

/** The world of a fresh sim game, for tests that only inspect the starting state. */
export function createSimWorld(seed: string, opts: SimOptions = {}): World {
  return createSimGame(seed, opts).world;
}

function worldOptions(seed: string, o: SimOptions): WorldOptions {
  return { seed, lessonId: o.lessonId, spec: o.spec, memory: o.memory, today: o.today };
}

const FNV_OFFSET = 0x811c9dc5;
function fnv(h: number, s: string): number {
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Plays one lesson until `runOver`, or for `seconds` of sim time, whichever is first.
 * `game.world.memory` afterwards is the player's memory coming out (returned as `memory`).
 */
export function runSim(seed: string, bot: Bot, seconds: number, opts: SimOptions = {}): SimRun {
  // Listeners go on before the run starts, so the log opens with `runStarted`.
  const game = createHeadlessGame(worldOptions(seed, opts));
  const w = game.world;
  const events: LoggedEvent[] = [];
  const stats: RunStats = {
    seed,
    bot: bot.name,
    score: 0,
    livesLost: 0,
    counted: 0,
    decisions: 0,
    right: 0,
    rounds: 0,
    checks: 0,
    checksRight: 0,
    stacked: 0,
    stackedHit: 0,
  };
  let hash = FNV_OFFSET;
  let over: boolean | null = null;
  for (const type of EVENT_TYPES) {
    w.events.on(type, (payload: unknown) => {
      const data = JSON.stringify(payload);
      hash = fnv(hash, `${w.tick}|${type}|${data}`);
      if (!NOISY.has(type)) events.push({ tick: w.tick, type, data });
    });
  }
  w.events.on('lifeLost', () => stats.livesLost++);
  // A stacked deal "hits" when the round's first graded decision is on the cell it was
  // stacked for (a natural, or a dealer blackjack on the insurance item, has no decision).
  let stackedFor = -1;
  w.events.on('handStarted', (e) => {
    stackedFor = e.item;
    if (e.item >= 0) stats.stacked++;
  });
  w.events.on('decisionGraded', (e) => {
    if (stackedFor >= 0 && e.item === stackedFor) stats.stackedHit++;
    stackedFor = -1;
  });
  w.events.on('runOver', (e) => {
    over = e.victory;
  });

  startRun(w, opts.startT ?? 0);
  w.god = bot.god;
  bot.start(w);
  const limit = Math.round(seconds / DT);
  let ticks = 0;
  while (ticks < limit && over === null) {
    bot.decide(w);
    game.step(DT);
    ticks++;
    opts.onTick?.(w);
  }
  stats.score = w.run.score;
  stats.counted = w.lesson.counted;
  stats.decisions = w.lesson.decisions;
  stats.right = w.lesson.right;
  stats.rounds = w.table.rounds;
  stats.checks = w.lesson.checks;
  stats.checksRight = w.lesson.checksRight;
  hash = fnv(
    hash,
    `${w.tick}|${w.run.score}|${w.run.lives}|${w.lesson.counted}|${w.table.shoePos}|${w.table.runningCount}`,
  );
  return {
    world: w,
    events,
    hash: hash.toString(16).padStart(8, '0'),
    memory: w.memory,
    result: {
      outcome: over === null ? 'timeout' : over ? 'victory' : 'death',
      endT: w.run.time,
      ticks,
    },
    stats,
  };
}
