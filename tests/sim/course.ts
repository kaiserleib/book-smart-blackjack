// A student's whole course, day by day, with the real save rules: each lesson is a headless
// run, recorded with `recordLesson` into an in-memory save, and the next lesson is chosen
// the way the course screen offers it. No Vitest imports: balance tests and tools use it.
import { LESSONS, REVIEW_ID } from '../../src/content/course';
import { cashOut, summarize } from '../../src/game/lesson';
import { countDue, lessonPool, masteredCount, reviewSpec } from '../../src/game/srs';
import {
  createDefaultSave,
  getSave,
  lessonState,
  nextLesson,
  recordLesson,
  useMemorySave,
  type SaveData,
} from '../../src/meta';
import type { LessonSpec } from '../../src/sim/types';
import { learnerBot, type Bot, type BotSkill, type LearnerBot, type LearnerState } from './bots';
import { runSim, type Outcome, type SimRun } from './harness';

/** Longest a simulated lesson may run, in sim seconds: far beyond any real one. */
export const LESSON_TIME_CAP = 1800;
/** The Floor has no end: a simulated student cashes out after this many rounds. */
export const FLOOR_ROUNDS = 30;

export interface LessonLog {
  day: number;
  lessonId: string;
  outcome: Outcome;
  /** Finished: recorded as completed. */
  completed: boolean;
  decisions: number;
  right: number;
  checks: number;
  checksRight: number;
  strikes: number;
  /** Sim seconds the lesson took. */
  seconds: number;
}

export interface CourseOptions {
  seed: string;
  /** Lessons the student plays each day. */
  lessonsPerDay: number;
  /** Days to simulate at most. */
  days: number;
  /** The first day's number; default 100. */
  startDay?: number;
  /** Stop as soon as this holds (checked after every lesson). */
  until?: (save: Readonly<SaveData>) => boolean;
  /** Days on which the student does not play (0 = the first day). */
  skipDay?: (dayIndex: number) => boolean;
  /** Start from this save instead of a new player's. */
  save?: SaveData;
  /** Skip the dealer and settle waits: the outcome is the same, the run is shorter. Default true. */
  hurry?: boolean;
}

export interface CourseResult {
  save: Readonly<SaveData>;
  lessons: LessonLog[];
  /** Days simulated (the last one may be partial when `until` stopped it). */
  days: number;
  /** Day index (0-based) on which each lesson id was first completed. */
  firstDone: Record<string, number>;
  /** Mastered cells at the end of each day. */
  masteredByDay: number[];
}

/**
 * What the student plays next, as the course screen leads them: Daily Review first when it
 * is unlocked and a full review's worth of cells is due (once a day), otherwise the first
 * available lesson in course order, and the Floor when the course is done.
 */
export function chooseLesson(
  save: Readonly<SaveData>,
  today: number,
  reviewedToday: boolean,
): { lessonId: string; spec?: LessonSpec } {
  if (!reviewedToday && lessonState(save, REVIEW_ID) === 'available') {
    const spec = reviewSpec(save.memory, save.progress.lessons, today);
    // `target` is the due count clamped to the review's minimum: a short pile can wait.
    if (countDue(save.memory, lessonPool(spec), today) >= spec.target) {
      return { lessonId: REVIEW_ID, spec };
    }
  }
  return { lessonId: nextLesson(save) };
}

/** Plays one lesson against the app-wide save and records it, as GameScene does. */
export function playLesson(
  bot: Bot,
  seed: string,
  today: number,
  lessonId: string,
  spec?: LessonSpec,
): { run: SimRun; log: LessonLog } {
  const save = getSave();
  const floor = LESSONS[lessonId]?.kind === 'floor';
  const run = runSim(seed, bot, LESSON_TIME_CAP, {
    lessonId,
    spec,
    memory: save.memory,
    today,
    onTick: floor
      ? (w) => {
          // CASH OUT from the pause menu, between rounds.
          if (w.table.rounds >= FLOOR_ROUNDS && w.table.phase === 'idle') cashOut(w);
        }
      : undefined,
  });
  const w = run.world;
  const completed = run.result.outcome === 'victory';
  recordLesson(summarize(w, completed), w.memory, today);
  return {
    run,
    log: {
      day: today,
      lessonId,
      outcome: run.result.outcome,
      completed,
      decisions: w.lesson.decisions,
      right: w.lesson.right,
      checks: w.lesson.checks,
      checksRight: w.lesson.checksRight,
      strikes: run.stats.livesLost,
      seconds: run.result.endT,
    },
  };
}

/**
 * A student of `skill` playing `lessonsPerDay` lessons a day for up to `days` days.
 * Replaces the app-wide save with an in-memory one (`useMemorySave`).
 */
export function simulateCourse(
  skill: BotSkill,
  opts: CourseOptions,
  state?: LearnerState,
): CourseResult & { bot: LearnerBot } {
  useMemorySave(opts.save ?? createDefaultSave());
  const bot = learnerBot(skill, { hurry: opts.hurry ?? true });
  if (state) bot.importState(state);
  const start = opts.startDay ?? 100;
  const lessons: LessonLog[] = [];
  const firstDone: Record<string, number> = {};
  const masteredByDay: number[] = [];
  let days = 0;
  let stop = false;
  for (let d = 0; d < opts.days && !stop; d++) {
    days = d + 1;
    const today = start + d;
    if (!opts.skipDay?.(d)) {
      let reviewed = false;
      for (let n = 0; n < opts.lessonsPerDay && !stop; n++) {
        const next = chooseLesson(getSave(), today, reviewed);
        if (next.lessonId === REVIEW_ID) reviewed = true;
        const seed = `${opts.seed}/d${d}/l${n}`;
        const { log } = playLesson(bot, seed, today, next.lessonId, next.spec);
        lessons.push(log);
        if (log.completed && firstDone[log.lessonId] === undefined) firstDone[log.lessonId] = d;
        stop = opts.until?.(getSave()) ?? false;
      }
    }
    masteredByDay.push(masteredCount(getSave().memory));
  }
  return { save: getSave(), lessons, days, firstDone, masteredByDay, bot };
}
