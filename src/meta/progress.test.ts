import { describe, expect, it } from 'vitest';
import { INSURANCE_ITEM } from '../content/book';
import { FLOOR_CHIP_STREAK, LESSON_IDS, UNITS } from '../content/course';
import { RANKS, XP } from '../content/xp';
import type { LessonSummary } from '../game/lesson';
import { createMemory } from '../sim/world';
import { debugSave } from '../ui/debugSaves';
import {
  accuracy,
  applyLesson,
  checkAccuracy,
  chipsEarned,
  currentStreak,
  daysMissed,
  lessonState,
  nextLesson,
  type LessonState,
} from './progress';
import { COURSE_LESSON_IDS, createDefaultSave, type SaveData } from './schema';

const DAY = 20500;

function summary(patch: Partial<LessonSummary> = {}): LessonSummary {
  return {
    lessonId: 'u1-open',
    completed: true,
    walkedOut: false,
    decisions: 20,
    right: 18,
    checks: 0,
    checksRight: 0,
    xp: 36,
    promoted: 4,
    bestStreak: 6,
    ...patch,
  };
}

/** Records lessons one after another on the given days. */
function play(save: SaveData, ...steps: [Partial<LessonSummary>, number][]): SaveData {
  let s = save;
  for (const [patch, day] of steps) s = applyLesson(s, summary(patch), s.memory, day).save;
  return s;
}

function states(save: SaveData): Record<string, LessonState> {
  return Object.fromEntries(LESSON_IDS.map((id) => [id, lessonState(save, id)]));
}

describe('lessonState', () => {
  it('fresh: only the first lesson is open', () => {
    const got = states(debugSave('fresh', DAY));
    for (const id of LESSON_IDS)
      expect(got[id], id).toBe(id === 'u1-open' ? 'available' : 'locked');
  });

  it('mid: units 1 to 3 and u4-open done, u4-peek and the review open, the rest locked', () => {
    const save = debugSave('mid', DAY);
    const got = states(save);
    for (const u of UNITS.slice(0, 3)) for (const id of u.lessons) expect(got[id], id).toBe('done');
    expect(got['u4-open']).toBe('done');
    expect(got['u4-peek']).toBe('available');
    expect(got['u4-test']).toBe('locked');
    for (const u of UNITS.slice(4)) for (const id of u.lessons) expect(got[id], id).toBe('locked');
    expect(got.review).toBe('available');
    expect(nextLesson(save)).toBe('u4-peek');
  });

  it('all: every lesson done, the review still only available', () => {
    const save = debugSave('all', DAY);
    const got = states(save);
    for (const id of COURSE_LESSON_IDS) expect(got[id], id).toBe('done');
    expect(got.review).toBe('available');
    expect(nextLesson(save)).toBe('floor');
  });

  it('opens lessons in order, the next unit on a passed test, the review after u1-test', () => {
    let s = createDefaultSave();
    expect(nextLesson(s)).toBe('u1-open');
    s = play(s, [{ lessonId: 'u1-open' }, DAY]);
    expect(lessonState(s, 'u1-open')).toBe('done');
    expect(lessonState(s, 'u1-peek')).toBe('available');
    expect(lessonState(s, 'u1-test')).toBe('locked');
    s = play(s, [{ lessonId: 'u1-peek' }, DAY]);
    expect(nextLesson(s)).toBe('u1-test');
    expect(lessonState(s, 'u2-open')).toBe('locked');
    expect(lessonState(s, 'review')).toBe('locked');
    s = play(s, [{ lessonId: 'u1-test' }, DAY]);
    expect(lessonState(s, 'u2-open')).toBe('available');
    expect(lessonState(s, 'u2-peek')).toBe('locked');
    expect(lessonState(s, 'review')).toBe('available');
    expect(nextLesson(s)).toBe('u2-open');
  });

  it('opens the Floor when u11 is passed, and walks the whole course in order', () => {
    let s = createDefaultSave();
    for (const id of COURSE_LESSON_IDS) {
      expect(nextLesson(s)).toBe(id);
      if (id === 'floor') expect(lessonState(s, 'floor')).toBe('available');
      else expect(lessonState(s, 'floor')).toBe('locked');
      s = play(s, [{ lessonId: id }, DAY]);
    }
    expect(lessonState(s, 'floor')).toBe('done');
    expect(nextLesson(s)).toBe('floor');
  });

  it('locks unknown ids', () => {
    expect(lessonState(debugSave('all', DAY), 'u99-open')).toBe('locked');
  });
});

describe('debug saves', () => {
  it('all: mastered, far from due, the numbers the brief asks for', () => {
    const s = debugSave('all', DAY);
    expect(s.memory.strength.every((v) => v === 5)).toBe(true);
    expect(s.memory.due.every((v) => v > DAY + 21)).toBe(true);
    expect(s.progress.xp).toBe(23000);
    expect(s.progress.floorBest).toBe(64);
    expect(s.streak).toEqual({ current: 12, best: 12, lastDay: DAY });
    expect(currentStreak(s, DAY)).toBe(12);
    expect(chipsEarned(s)).toEqual(UNITS.map((u) => u.id));
    expect(RANKS[applyLesson(s, summary(), s.memory, DAY).record.rankAfter]?.name).toBe('LEGEND');
  });

  it('mid: strengths 0 to 4 on the rows it has met, about 30 cells due, a live streak', () => {
    const s = debugSave('mid', DAY);
    const m = s.memory;
    const met = new Set(UNITS.slice(0, 4).flatMap((u) => u.rows));
    const seenStrengths = new Set<number>();
    let due = 0;
    m.strength.forEach((v, i) => {
      if (v === 0) {
        expect(m.seen[i]).toBe(0);
        return;
      }
      expect(met.has(Math.floor(i / 10)), `item ${i}`).toBe(true);
      expect(m.seen[i]).toBeGreaterThanOrEqual(m.wrong[i] as number);
      seenStrengths.add(v);
      if ((m.due[i] as number) <= DAY) due++;
    });
    expect(m.strength.includes(0)).toBe(true);
    expect([...seenStrengths].sort()).toEqual([1, 2, 3, 4]);
    expect(m.strength[INSURANCE_ITEM]).toBe(0);
    expect(due).toBeGreaterThanOrEqual(25);
    expect(due).toBeLessThanOrEqual(35);
    expect(s.progress.xp).toBe(1400);
    expect(s.streak.lastDay).toBe(DAY - 1);
    expect(currentStreak(s, DAY)).toBe(3);
    expect(daysMissed(s, DAY)).toBe(1);
    expect(chipsEarned(s)).toEqual(['u1', 'u2', 'u3']);
  });
});

describe('applyLesson', () => {
  it('first lesson: XP plus lesson-done and first-of-day, completion, streak 1, stats', () => {
    const { save, record } = applyLesson(createDefaultSave(), summary(), createMemory(), DAY);
    expect(record).toEqual({
      xp: 36,
      bonus: XP.lessonDone + XP.firstOfDay,
      bonusParts: { done: XP.lessonDone, passed: 0, flawless: 0, firstOfDay: XP.firstOfDay },
      totalXp: 36 + XP.lessonDone + XP.firstOfDay,
      rankBefore: 0,
      rankAfter: 0,
      streak: 1,
      streakGrew: true,
      firstTimeDone: true,
      chipEarned: null,
    });
    expect(save.progress.lessons).toEqual(['u1-open']);
    expect(save.progress.tests).toEqual([]);
    expect(save.streak).toEqual({ current: 1, best: 1, lastDay: DAY });
    expect(save.stats).toEqual({ lessons: 1, decisions: 20, right: 18, checks: 0, checksRight: 0 });
  });

  it('does not change the save it was given', () => {
    const before = createDefaultSave();
    applyLesson(before, summary(), createMemory(), DAY);
    expect(before).toEqual(createDefaultSave());
  });

  it('same day again: no first-of-day bonus, streak unchanged, replay is not a first', () => {
    const one = play(createDefaultSave(), [{}, DAY]);
    const { save, record } = applyLesson(one, summary(), one.memory, DAY);
    expect(record.bonus).toBe(XP.lessonDone);
    expect(record.streak).toBe(1);
    expect(record.streakGrew).toBe(false);
    expect(record.firstTimeDone).toBe(false);
    expect(save.progress.lessons).toEqual(['u1-open']);
    expect(save.stats.lessons).toBe(2);
  });

  it('the next day the streak continues; best follows', () => {
    const s = play(createDefaultSave(), [{}, DAY], [{}, DAY + 1]);
    const { save, record } = applyLesson(s, summary(), s.memory, DAY + 2);
    expect(record.streak).toBe(3);
    expect(record.streakGrew).toBe(true);
    expect(record.bonus).toBe(XP.lessonDone + XP.firstOfDay);
    expect(save.streak).toEqual({ current: 3, best: 3, lastDay: DAY + 2 });
  });

  it('a missed day breaks the streak back to 1 and keeps the best', () => {
    const s = play(createDefaultSave(), [{}, DAY], [{}, DAY + 1], [{}, DAY + 2]);
    expect(currentStreak(s, DAY + 3)).toBe(3);
    expect(currentStreak(s, DAY + 4)).toBe(0);
    const { save, record } = applyLesson(s, summary(), s.memory, DAY + 4);
    expect(record.streak).toBe(1);
    expect(record.streakGrew).toBe(true);
    expect(save.streak).toEqual({ current: 1, best: 3, lastDay: DAY + 4 });
  });

  it('failed test: memory, XP and answers kept; no completion, bonus, streak or chip', () => {
    const s = play(createDefaultSave(), [{}, DAY], [{ lessonId: 'u1-peek' }, DAY]);
    const memory = createMemory();
    memory.strength[2] = 1;
    memory.wrong[2] = 3;
    const failed = summary({
      lessonId: 'u1-test',
      completed: false,
      walkedOut: true,
      decisions: 9,
      right: 6,
      xp: 60,
    });
    const { save, record } = applyLesson(s, failed, memory, DAY + 1);
    expect(record).toMatchObject({
      xp: 60,
      bonus: 0,
      totalXp: s.progress.xp + 60,
      streak: 1,
      streakGrew: false,
      firstTimeDone: false,
      chipEarned: null,
    });
    expect(save.memory.strength[2]).toBe(1);
    expect(save.memory.wrong[2]).toBe(3);
    expect(save.progress.lessons).toEqual(['u1-open', 'u1-peek']);
    expect(save.progress.tests).toEqual([]);
    expect(save.streak).toEqual(s.streak);
    expect(save.stats).toMatchObject({ lessons: 2, decisions: 49, right: 42 });
    expect(lessonState(save, 'u1-test')).toBe('available');
  });

  it('passed test: the test bonus, the unit, and its chip once only', () => {
    const s = play(createDefaultSave(), [{}, DAY], [{ lessonId: 'u1-peek' }, DAY]);
    const test = summary({ lessonId: 'u1-test', decisions: 25, right: 24, xp: 240 });
    const first = applyLesson(s, test, s.memory, DAY);
    expect(first.record.bonus).toBe(XP.lessonDone + XP.testPassed);
    expect(first.record.chipEarned).toBe('u1');
    expect(first.record.firstTimeDone).toBe(true);
    expect(first.save.progress.tests).toEqual(['u1']);
    expect(chipsEarned(first.save)).toEqual(['u1']);

    const again = applyLesson(first.save, test, s.memory, DAY);
    expect(again.record.bonus).toBe(XP.lessonDone + XP.testPassed);
    expect(again.record.chipEarned).toBeNull();
    expect(again.record.firstTimeDone).toBe(false);
    expect(again.save.progress.tests).toEqual(['u1']);
  });

  it('flawless: every decision and every check right, and at least one decision', () => {
    const base = play(createDefaultSave(), [{}, DAY]);
    const bonus = (patch: Partial<LessonSummary>): number =>
      applyLesson(base, summary(patch), base.memory, DAY).record.bonus;
    expect(bonus({ decisions: 20, right: 20 })).toBe(XP.lessonDone + XP.flawless);
    expect(bonus({ decisions: 20, right: 20, checks: 5, checksRight: 5 })).toBe(
      XP.lessonDone + XP.flawless,
    );
    expect(bonus({ decisions: 20, right: 20, checks: 5, checksRight: 4 })).toBe(XP.lessonDone);
    expect(bonus({ decisions: 20, right: 19 })).toBe(XP.lessonDone);
    expect(bonus({ decisions: 0, right: 0 })).toBe(XP.lessonDone);
    expect(bonus({ decisions: 20, right: 20, completed: false })).toBe(0);
  });

  it('reports a rank change', () => {
    const s = createDefaultSave();
    s.progress.xp = 480;
    const { record } = applyLesson(s, summary(), s.memory, DAY);
    expect([record.rankBefore, record.rankAfter]).toEqual([0, 1]);
  });

  it('the Floor: floorBest follows the best streak, and 50 earns u12 once', () => {
    const base = debugSave('all', DAY);
    base.progress.floorBest = 10;
    const floor = (s: SaveData, bestStreak: number, completed = true) =>
      applyLesson(s, summary({ lessonId: 'floor', bestStreak, completed }), s.memory, DAY);
    const low = floor(base, 30);
    expect(low.save.progress.floorBest).toBe(30);
    expect(low.record.chipEarned).toBeNull();
    expect(floor(low.save, 12).save.progress.floorBest).toBe(30);
    const high = floor(low.save, FLOOR_CHIP_STREAK);
    expect(high.record.chipEarned).toBe('u12');
    expect(chipsEarned(high.save)).toContain('u12');
    expect(floor(high.save, 80).record.chipEarned).toBeNull();
    // A Floor run cut short still keeps its streak.
    expect(floor(low.save, 55, false).record.chipEarned).toBe('u12');
    // Other lessons never touch it.
    expect(
      applyLesson(base, summary({ bestStreak: 99 }), base.memory, DAY).save.progress.floorBest,
    ).toBe(10);
  });

  it('the review counts for the streak and stats but is never listed as done', () => {
    const s = play(createDefaultSave(), [{}, DAY]);
    const { save, record } = applyLesson(s, summary({ lessonId: 'review' }), s.memory, DAY + 1);
    expect(save.progress.lessons).toEqual(['u1-open']);
    expect(record.firstTimeDone).toBe(false);
    expect(record.streak).toBe(2);
    expect(save.stats.lessons).toBe(2);
  });

  it('repairs a nonsense summary', () => {
    const bad = summary({ xp: NaN, decisions: -4, right: 7.5, checks: 2, checksRight: 9 });
    const { save, record } = applyLesson(createDefaultSave(), bad, createMemory(), DAY);
    expect(record.xp).toBe(0);
    expect(save.stats).toEqual({ lessons: 1, decisions: 0, right: 0, checks: 2, checksRight: 2 });
  });
});

describe('readers', () => {
  it('daysMissed: null for a new player, then days since the last lesson', () => {
    expect(daysMissed(createDefaultSave(), DAY)).toBeNull();
    const s = play(createDefaultSave(), [{}, DAY]);
    expect(daysMissed(s, DAY)).toBe(0);
    expect(daysMissed(s, DAY + 5)).toBe(5);
    expect(daysMissed(s, DAY - 2)).toBe(0);
  });

  it('currentStreak: alive today and tomorrow, then 0', () => {
    expect(currentStreak(createDefaultSave(), DAY)).toBe(0);
    const s = play(createDefaultSave(), [{}, DAY]);
    expect([DAY, DAY + 1, DAY + 2].map((d) => currentStreak(s, d))).toEqual([1, 1, 0]);
  });

  it('accuracy', () => {
    const s = createDefaultSave();
    expect(accuracy(s)).toBe(0);
    expect(checkAccuracy(s)).toBe(0);
    s.stats = { lessons: 1, decisions: 40, right: 30, checks: 8, checksRight: 2 };
    expect(accuracy(s)).toBe(0.75);
    expect(checkAccuracy(s)).toBe(0.25);
  });
});
