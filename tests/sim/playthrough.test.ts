import { describe, expect, it } from 'vitest';
import { FLOOR_ID, LESSON_IDS, LESSONS, REVIEW_ID } from '../../src/content/course';
import { cashOut } from '../../src/game/lesson';
import { reviewSpec } from '../../src/game/srs';
import type { LessonSpec, Memory } from '../../src/sim/types';
import { debugSave } from '../../src/ui/debugSaves';
import { bookBot, idleBot, learnerBot, pacedBot, SKILLS, wrongBot } from './bots';
import { FLOOR_ROUNDS } from './course';
import { runSim, type SimOptions, type SimRun } from './harness';

/** One lesson played to its end by the book; the Floor is cashed out after 30 rounds. */
function playByBook(seed: string, lessonId: string, opts: SimOptions = {}): SimRun {
  return runSim(seed, bookBot(), 3000, {
    lessonId,
    ...opts,
    onTick:
      lessonId === FLOOR_ID
        ? (w) => {
            if (w.table.rounds >= FLOOR_ROUNDS && w.table.phase === 'idle') cashOut(w);
          }
        : undefined,
  });
}

/** Items graded in a run, from its log. */
function gradedItems(run: SimRun): number[] {
  return run.events
    .filter((e) => e.type === 'decisionGraded')
    .map((e) => (JSON.parse(e.data) as { item: number }).item);
}

function expectCleanFinish(run: SimRun, spec: LessonSpec, memory: Memory): void {
  expect(run.result.outcome, spec.id).toBe('victory');
  expect(run.stats.right, `${spec.id} right`).toBe(run.stats.decisions);
  expect(run.stats.checksRight, `${spec.id} checks`).toBe(run.stats.checks);
  expect(run.stats.livesLost, `${spec.id} strikes`).toBe(0);
  if (spec.target > 0) expect(run.stats.counted, `${spec.id} counted`).toBe(spec.target);
  else expect(run.stats.rounds).toBe(FLOOR_ROUNDS);
  const graded = gradedItems(run);
  if (spec.mode !== 'tags') expect(graded.length, `${spec.id} graded`).toBeGreaterThan(0);
  for (const item of graded) {
    expect(memory.strength[item], `${spec.id} item ${item}`).toBeGreaterThanOrEqual(1);
  }
}

describe('every lesson, played by the book', () => {
  for (const id of LESSON_IDS) {
    it(`${id}: ends at its target with nothing wrong, and every graded item is in memory`, () => {
      const run = playByBook('through', id);
      expectCleanFinish(run, LESSONS[id] as LessonSpec, run.memory);
    });
  }

  it('Daily Review as the course launches it: the spec and memory of a player part-way in', () => {
    const save = debugSave('mid', 500);
    const spec = reviewSpec(save.memory, save.progress.lessons, 500);
    expect(spec.target).toBeGreaterThan(10);
    const run = playByBook('through', REVIEW_ID, { spec, memory: save.memory, today: 500 });
    expectCleanFinish(run, spec, run.memory);
    // The review never teaches: every hand is stacked for a cell the player has met.
    const stacked = run.events
      .filter((e) => e.type === 'handStarted')
      .map((e) => (JSON.parse(e.data) as { item: number }).item)
      .filter((item) => item >= 0);
    expect(stacked.length).toBeGreaterThanOrEqual(spec.target - 2);
    for (const item of stacked) expect(save.memory.strength[item]).toBeGreaterThanOrEqual(1);
  });
});

describe('determinism', () => {
  it('a whole lesson hashes the same for the same seed, and differently for another', () => {
    for (const id of ['u3-peek', 'u8-test', 'u9-test', 'u11-test']) {
      const a = playByBook('det', id);
      const b = playByBook('det', id);
      expect(a.result.outcome).toBe('victory');
      expect(b.hash, id).toBe(a.hash);
      expect(b.result.ticks).toBe(a.result.ticks);
      expect(playByBook('det2', id).hash, id).not.toBe(a.hash);
    }
  });

  it('a learner is as repeatable as the book', () => {
    const play = (seed: string): SimRun =>
      runSim(seed, learnerBot(SKILLS.typical), 3000, { lessonId: 'u2-peek' });
    const a = play('learn');
    expect(play('learn').hash).toBe(a.hash);
    expect(play('learn2').hash).not.toBe(a.hash);
  });

  it('how long a bot thinks does not change the cards', () => {
    const fast = runSim('pace', bookBot(), 3000, { lessonId: 'u5-open' });
    const slow = runSim('pace', pacedBot(), 3000, { lessonId: 'u5-open' });
    expect(gradedItems(slow)).toEqual(gradedItems(fast));
    expect(slow.result.endT).toBeGreaterThan(fast.result.endT * 2);
  });
});

describe('bots that do not play well', () => {
  it('an idle player never finishes a hands or counting lesson, in any kind', () => {
    for (const id of [
      'u1-open',
      'u4-peek',
      'u8-test',
      'u10-open',
      'u11-test',
      FLOOR_ID,
      REVIEW_ID,
    ]) {
      const run = runSim('idle', idleBot(), 60, { lessonId: id });
      expect(run.result.outcome, id).toBe('timeout');
      expect(run.stats.decisions, id).toBe(0);
    }
  });

  it('an idle player times out of the tag drill: every card unanswered is wrong', () => {
    const open = runSim('idle', idleBot(), 600, { lessonId: 'u9-open' });
    expect(open.result.outcome).toBe('victory');
    expect(open.stats.right).toBe(0);
    expect(open.stats.counted).toBe(40);
    const test = runSim('idle', idleBot(), 600, { lessonId: 'u9-test' });
    expect(test.result.outcome).toBe('death');
    expect(test.stats.counted).toBe(3);
  });

  it('the wrong bot is walked out of every test and finishes every lesson without strikes', () => {
    for (const id of LESSON_IDS) {
      if (id === FLOOR_ID) continue;
      const run = runSim('wrong', wrongBot(), 3000, { lessonId: id });
      const test = LESSONS[id]?.kind === 'test';
      expect(run.result.outcome, id).toBe(test ? 'death' : 'victory');
      expect(run.stats.livesLost, id).toBe(test ? 3 : 0);
      expect(run.stats.right, id).toBe(0);
    }
  });
});
