// Reading and advancing progress. Pure: a save in, a value or a new save out.
import {
  FLOOR_CHIP_STREAK,
  FLOOR_ID,
  FLOOR_UNIT,
  LESSONS,
  REVIEW_ID,
  UNITS,
  unitIdOfLesson,
} from '../content/course';
import { rankIndex, XP } from '../content/xp';
import type { LessonSummary } from '../game/lesson';
import type { Memory } from '../sim/types';
import {
  COURSE_LESSON_IDS,
  normalizeMemory,
  normalizeProgress,
  type SaveData,
  type Streak,
} from './schema';

export type LessonState = 'locked' | 'available' | 'done';

const FLOOR_CHIP = `u${FLOOR_UNIT}`;

/** Where a lesson stands (docs/design.md → "The course"). Unknown ids are locked. */
export function lessonState(save: Readonly<SaveData>, lessonId: string): LessonState {
  const p = save.progress;
  // Daily Review is never finished for good.
  if (lessonId === REVIEW_ID) return p.tests.includes('u1') ? 'available' : 'locked';
  const spec = LESSONS[lessonId];
  const unit = spec ? UNITS[spec.unit - 1] : undefined;
  if (!unit) return 'locked';
  if (p.lessons.includes(lessonId)) return 'done';
  if (unit.n > 1 && !p.tests.includes(`u${unit.n - 1}`)) return 'locked';
  const i = unit.lessons.indexOf(lessonId);
  return i === 0 || p.lessons.includes(unit.lessons[i - 1] as string) ? 'available' : 'locked';
}

/** The first available lesson in course order; the Floor once everything is done. */
export function nextLesson(save: Readonly<SaveData>): string {
  return COURSE_LESSON_IDS.find((id) => lessonState(save, id) === 'available') ?? FLOOR_ID;
}

/** Unit ids whose chip is earned: a passed test, or a long enough Floor streak for the last. */
export function chipsEarned(save: Readonly<SaveData>): string[] {
  const out = [...save.progress.tests];
  if (save.progress.floorBest >= FLOOR_CHIP_STREAK) out.push(FLOOR_CHIP);
  return out;
}

/** Days since the last finished lesson; null for a player who has never finished one. */
export function daysMissed(save: Readonly<SaveData>, today: number): number | null {
  if (save.stats.lessons === 0) return null;
  // A clock set back must not read as a negative absence.
  return Math.max(0, today - save.streak.lastDay);
}

/** The streak as it stands today: 0 once a whole day has gone by without a lesson. */
export function currentStreak(save: Readonly<SaveData>, today: number): number {
  return save.streak.lastDay < today - 1 ? 0 : save.streak.current;
}

/** Share of decisions that were right, 0..1 (0 before the first). */
export function accuracy(save: Readonly<SaveData>): number {
  const s = save.stats;
  return s.decisions > 0 ? s.right / s.decisions : 0;
}

/** Share of count checks that were right, 0..1 (0 before the first). */
export function checkAccuracy(save: Readonly<SaveData>): number {
  const s = save.stats;
  return s.checks > 0 ? s.checksRight / s.checks : 0;
}

export interface BonusParts {
  done: number;
  passed: number;
  flawless: number;
  firstOfDay: number;
}

export interface LessonRecord {
  /** XP earned by answers during the lesson (`summary.xp`). */
  xp: number;
  /** XP added on top at record time: finished, test passed, flawless, first of the day. */
  bonus: number;
  /** `bonus` by what earned it; a part that was not earned is 0. */
  bonusParts: BonusParts;
  /** The save's XP after both. */
  totalXp: number;
  /** Indexes into `RANKS`. */
  rankBefore: number;
  rankAfter: number;
  /** The streak as it stands today, after this lesson. */
  streak: number;
  /** This was the first finished lesson of the day, so the streak moved. */
  streakGrew: boolean;
  /** The lesson was finished, and never had been. */
  firstTimeDone: boolean;
  /** The unit whose chip this lesson earned, or null. */
  chipEarned: string | null;
}

const whole = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

function advanceStreak(s: Readonly<Streak>, today: number): Streak {
  if (s.lastDay === today) return { ...s };
  const current = s.lastDay === today - 1 ? s.current + 1 : 1;
  return { current, best: Math.max(s.best, current), lastDay: today };
}

/**
 * The save after a lesson, and what the results screen says about it. A lesson that was
 * not completed (walked out, quit) keeps its memory changes, XP and answer counts, but
 * earns no bonus, no completion and no streak.
 */
export function applyLesson(
  save: Readonly<SaveData>,
  summary: Readonly<LessonSummary>,
  memory: Readonly<Memory>,
  today: number,
): { save: SaveData; record: LessonRecord } {
  const id = summary.lessonId;
  const spec = LESSONS[id];
  const done = summary.completed;
  const prev = save.progress;
  const decisions = whole(summary.decisions);
  const right = Math.min(decisions, whole(summary.right));
  const checks = whole(summary.checks);
  const checksRight = Math.min(checks, whole(summary.checksRight));
  const xp = whole(summary.xp);

  const passed = done && spec?.kind === 'test';
  const firstOfDay = done && save.streak.lastDay !== today;
  const flawless = done && decisions > 0 && right === decisions && checksRight === checks;
  const bonusParts: BonusParts = {
    done: done ? XP.lessonDone : 0,
    passed: passed ? XP.testPassed : 0,
    flawless: flawless ? XP.flawless : 0,
    firstOfDay: firstOfDay ? XP.firstOfDay : 0,
  };
  const bonus = bonusParts.done + bonusParts.passed + bonusParts.flawless + bonusParts.firstOfDay;

  const unitId = unitIdOfLesson(id);
  const lessons = done ? [...prev.lessons, id] : prev.lessons;
  const tests = passed ? [...prev.tests, unitId] : prev.tests;
  const floorBest =
    spec?.kind === 'floor' ? Math.max(prev.floorBest, whole(summary.bestStreak)) : prev.floorBest;
  // Normalizing drops `review`, unknown ids and repeats, and keeps course order.
  const progress = normalizeProgress({ lessons, tests, floorBest, xp: prev.xp + xp + bonus });

  let chipEarned: string | null = null;
  if (passed && !prev.tests.includes(unitId)) chipEarned = unitId;
  else if (prev.floorBest < FLOOR_CHIP_STREAK && floorBest >= FLOOR_CHIP_STREAK)
    chipEarned = FLOOR_CHIP;

  const next: SaveData = {
    ...save,
    memory: normalizeMemory(memory),
    progress,
    streak: done ? advanceStreak(save.streak, today) : save.streak,
    stats: {
      lessons: save.stats.lessons + (done ? 1 : 0),
      decisions: save.stats.decisions + decisions,
      right: save.stats.right + right,
      checks: save.stats.checks + checks,
      checksRight: save.stats.checksRight + checksRight,
    },
  };
  return {
    save: next,
    record: {
      xp,
      bonus,
      bonusParts,
      totalXp: progress.xp,
      rankBefore: rankIndex(prev.xp),
      rankAfter: rankIndex(progress.xp),
      streak: currentStreak(next, today),
      streakGrew: firstOfDay,
      firstTimeDone: progress.lessons.length > prev.lessons.length,
      chipEarned,
    },
  };
}
