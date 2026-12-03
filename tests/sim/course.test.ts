import { describe, expect, it } from 'vitest';
import { ITEM_COUNT } from '../../src/content/book';
import { LESSONS, REVIEW_ID } from '../../src/content/course';
import { COURSE_LESSON_IDS, createDefaultSave, getSave, useMemorySave } from '../../src/meta';
import { debugSave } from '../../src/ui/debugSaves';
import { learnerBot, SKILLS } from './bots';
import { chooseLesson, playLesson, simulateCourse } from './course';
import { runSim } from './harness';

const order = (id: string): number => COURSE_LESSON_IDS.indexOf(id);

describe('the course simulator', () => {
  it('unlocks in course order: nothing is played before the lesson ahead of it is done', () => {
    const r = simulateCourse(SKILLS.expert, { seed: 'order', lessonsPerDay: 3, days: 12 });
    expect(r.lessons).toHaveLength(36);
    expect(r.lessons[0]!.lessonId).toBe('u1-open');
    const done = new Set<string>();
    let u1Passed = false;
    for (const l of r.lessons) {
      if (l.lessonId === REVIEW_ID) {
        expect(u1Passed, 'review before the first test').toBe(true);
      } else {
        // Everything before it in the course is finished, and it is not finished itself
        // (the simulator plays the next lesson, never a replay), until only the Floor is left.
        const at = order(l.lessonId);
        for (let i = 0; i < at; i++) expect(done.has(COURSE_LESSON_IDS[i]!), l.lessonId).toBe(true);
        if (LESSONS[l.lessonId]!.kind !== 'floor') expect(done.has(l.lessonId)).toBe(false);
      }
      if (l.completed) done.add(l.lessonId);
      if (l.lessonId === 'u1-test' && l.completed) u1Passed = true;
    }
    expect(r.save.progress.lessons).toEqual(COURSE_LESSON_IDS.filter((id) => done.has(id)));
    expect(done.size).toBeGreaterThan(9);
    // A failed test is retried before anything else is offered.
    const failed = r.lessons.findIndex((l) => LESSONS[l.lessonId]?.kind === 'test' && !l.completed);
    if (failed >= 0 && failed + 1 < r.lessons.length) {
      const next = r.lessons[failed + 1]!.lessonId;
      expect([r.lessons[failed]!.lessonId, REVIEW_ID]).toContain(next);
    }
  });

  it('records with the real save: XP, stats and memory add up to the lessons played', () => {
    const r = simulateCourse(SKILLS.typical, { seed: 'sums', lessonsPerDay: 2, days: 4 });
    const s = r.save;
    expect(s.stats.decisions).toBe(r.lessons.reduce((n, l) => n + l.decisions, 0));
    expect(s.stats.right).toBe(r.lessons.reduce((n, l) => n + l.right, 0));
    expect(s.stats.lessons).toBe(r.lessons.filter((l) => l.completed).length);
    expect(s.progress.xp).toBeGreaterThan(0);
    expect(s.memory.seen.reduce((a, b) => a + b, 0)).toBe(s.stats.decisions);
    expect(getSave()).toBe(s);
  });

  it('the streak grows a day at a time and breaks on a day off', () => {
    const daily = simulateCourse(SKILLS.expert, { seed: 'streak', lessonsPerDay: 1, days: 5 });
    expect(daily.save.streak).toEqual({ current: 5, best: 5, lastDay: 104 });

    // Plays days 0, 1, 2, misses day 3, plays 4 and 5.
    const gap = simulateCourse(SKILLS.expert, {
      seed: 'streak',
      lessonsPerDay: 1,
      days: 6,
      skipDay: (d) => d === 3,
    });
    expect(gap.save.streak).toEqual({ current: 2, best: 3, lastDay: 105 });
    expect(gap.lessons.map((l) => l.day)).toEqual([100, 101, 102, 104, 105]);
  });

  it('stops when asked, and reports the day each lesson was first finished', () => {
    const r = simulateCourse(SKILLS.expert, {
      seed: 'until',
      lessonsPerDay: 3,
      days: 30,
      until: (save) => save.progress.tests.includes('u1'),
    });
    expect(r.save.progress.tests).toEqual(['u1']);
    expect(r.lessons.at(-1)).toMatchObject({ lessonId: 'u1-test', completed: true });
    expect(r.firstDone['u1-open']).toBe(0);
    expect(r.firstDone['u1-test']).toBe(r.days - 1);
    expect(r.masteredByDay).toHaveLength(r.days);
  });

  it('chooses Daily Review once a day when a full pile is due, else the next lesson', () => {
    const fresh = createDefaultSave();
    expect(chooseLesson(fresh, 100, false)).toEqual({ lessonId: 'u1-open' });
    const mid = debugSave('mid', 100);
    const first = chooseLesson(mid, 100, false);
    expect(first.lessonId).toBe(REVIEW_ID);
    expect(first.spec?.target).toBeGreaterThanOrEqual(10);
    expect(chooseLesson(mid, 100, true)).toEqual({ lessonId: 'u4-peek' });
    expect(chooseLesson(debugSave('all', 100), 100, false)).toEqual({ lessonId: 'floor' });
  });

  it('a simulated Floor is cashed out after 30 rounds and counts as finished', () => {
    useMemorySave(debugSave('all', 100));
    const { log } = playLesson(learnerBot(SKILLS.expert), 'floor', 100, 'floor');
    expect(log.completed).toBe(true);
    expect(log.checks).toBeGreaterThan(4);
    expect(getSave().stats.lessons).toBe(59);
  });
});

describe('the learner', () => {
  it('starts at its prior, learns from exposure, and learns the rule, not just the cell', () => {
    const bot = learnerBot(SKILLS.typical);
    expect(bot.knows(0)).toBe(SKILLS.typical.prior);
    runSim('learn', bot, 3000, { lessonId: 'u1-open' });
    const st = bot.exportState();
    expect(st.know).toHaveLength(ITEM_COUNT);
    const met = st.reps.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0);
    expect(met.length).toBeGreaterThan(10);
    for (const i of met) expect(st.know[i]).toBeGreaterThan(SKILLS.typical.prior);
    // Unit 1's rows were taught; the pairs were not.
    const unmetU1 = [40, 41, 42, 43, 44, 45, 46, 47, 48, 49].filter((i) => st.reps[i] === 0);
    for (const i of unmetU1) expect(st.know[i]).toBeGreaterThan(SKILLS.typical.prior);
    expect(st.know[270]).toBe(SKILLS.typical.prior);
  });

  it('carries its state between lessons and forgets with days away', () => {
    const a = learnerBot(SKILLS.novice);
    runSim('carry', a, 3000, { lessonId: 'u1-open', today: 10 });
    const state = a.exportState();
    expect(state.lastDay).toBe(10);

    const b = learnerBot(SKILLS.novice);
    b.importState(state);
    expect(b.exportState()).toEqual(state);
    // Mutating the export does not reach the bot.
    state.know[0] = 0;
    expect(b.knows(0)).not.toBe(0);

    const sameDay = learnerBot(SKILLS.novice);
    sameDay.importState(a.exportState());
    const later = learnerBot(SKILLS.novice);
    later.importState(a.exportState());
    const item = a.exportState().reps.findIndex((n) => n > 0);
    const before = a.knows(item);
    // `start` applies the days away; an idle second of a lesson is enough to see it.
    runSim('x', sameDay, 1, { lessonId: 'u9-open', today: 10 });
    runSim('x', later, 1, { lessonId: 'u9-open', today: 24 });
    expect(sameDay.knows(item)).toBe(before);
    expect(later.knows(item)).toBeLessThan(before);
    expect(later.knows(item)).toBeGreaterThan(SKILLS.novice.prior);
    expect(later.exportState().lastDay).toBe(24);
  });

  it('reads the open book, peeks when unsure, and does not peek when sure', () => {
    const open = runSim('books', learnerBot(SKILLS.novice), 3000, { lessonId: 'u1-open' });
    expect(open.stats.right / open.stats.decisions).toBeGreaterThan(0.9);

    const peeks = (skill: (typeof SKILLS)[keyof typeof SKILLS]): number =>
      runSim('books', learnerBot(skill), 3000, { lessonId: 'u1-peek' }).events.filter(
        (e) => e.type === 'bookToggled' && e.data.includes('"peek":true'),
      ).length;
    expect(peeks(SKILLS.novice)).toBeGreaterThan(5);
    expect(peeks(SKILLS.expert)).toBe(0);
  });

  it('gets better at the count with every check', () => {
    const bot = learnerBot(SKILLS.typical);
    const accuracy = (seed: string): number => {
      const r = runSim(seed, bot, 3000, { lessonId: 'u10-test' });
      return r.stats.checks > 0 ? r.stats.checksRight / r.stats.checks : 0;
    };
    let early = 0;
    for (let i = 0; i < 5; i++) early += accuracy(`early${i}`);
    for (let i = 0; i < 40; i++) runSim(`drill${i}`, bot, 3000, { lessonId: 'u10-open' });
    let late = 0;
    for (let i = 0; i < 5; i++) late += accuracy(`late${i}`);
    expect(bot.exportState().checks).toBeGreaterThan(500);
    expect(late).toBeGreaterThan(early);
    expect(late / 5).toBeGreaterThan(0.9);
  });
});
