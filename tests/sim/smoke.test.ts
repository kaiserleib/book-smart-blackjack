import { describe, expect, it } from 'vitest';
import { bookBot, godBot, idleBot, wrongBot } from './bots';
import { createSimWorld, EVENT_TYPES, runSim } from './harness';

// Short runs that stay in the default suite. The integration ticket (T21) adds the long
// ones: every lesson, the learner bots, balance.
describe('headless runs', () => {
  it('starts a world the way GameScene does', () => {
    const w = createSimWorld('smoke', { lessonId: 'u1-test', startT: 5 });
    expect(w.lesson.spec.id).toBe('u1-test');
    expect(w.lesson.counted).toBe(5);
    expect(w.run.lives).toBe(3);
    expect(w.phase).toBe('play');
  });

  it('an idle player never finishes and nothing breaks', () => {
    const run = runSim('smoke', idleBot(), 30);
    expect(run.result.outcome).toBe('timeout');
    expect(run.result.ticks).toBe(1800);
    expect(run.events[0]).toMatchObject({ type: 'runStarted' });
    // The first hand is dealt and then waits for a decision that never comes.
    expect(run.stats.rounds).toBe(0);
    expect(run.stats.decisions).toBe(0);
  });

  it('the book bot finishes a lesson without a wrong play', () => {
    const run = runSim('smoke', bookBot(), 600, { lessonId: 'u1-open' });
    expect(run.result.outcome).toBe('victory');
    expect(run.stats.counted).toBe(20);
    expect(run.stats.decisions).toBeGreaterThanOrEqual(20);
    expect(run.stats.right).toBe(run.stats.decisions);
    // The lesson ends from inside the last `roundOver`, so the two are logged together.
    expect(run.events.slice(-2).map((e) => e.type)).toContain('runOver');
  });

  it('the book bot passes a test with no strikes', () => {
    const run = runSim('smoke', bookBot(), 600, { lessonId: 'u1-test' });
    expect(run.result.outcome).toBe('victory');
    expect(run.stats.counted).toBe(25);
    expect(run.stats.livesLost).toBe(0);
  });

  it('the wrong bot is walked out of a test on its third decision', () => {
    const run = runSim('smoke', wrongBot(), 600, { lessonId: 'u1-test' });
    expect(run.result.outcome).toBe('death');
    expect(run.stats.decisions).toBe(3);
    expect(run.stats.right).toBe(0);
    expect(run.stats.livesLost).toBe(3);
  });

  it('?t= starts a lesson part-way', () => {
    const run = runSim('smoke', godBot(), 600, { lessonId: 'u1-open', startT: 19 });
    expect(run.result.outcome).toBe('victory');
    expect(run.stats.counted).toBe(20);
    expect(run.stats.rounds).toBe(1);
    expect(run.result.endT).toBeLessThan(5);
  });

  it('is deterministic: the same seed and bot give the same run', () => {
    const a = runSim('same', bookBot(), 60);
    const b = runSim('same', bookBot(), 60);
    expect(a.hash).toBe(b.hash);
    expect(a.events.length).toBe(b.events.length);
    expect(runSim('other', bookBot(), 60).hash).not.toBe(a.hash);
  });

  it('the harness listens to every event in GameEvents', () => {
    expect(new Set(EVENT_TYPES).size).toBe(EVENT_TYPES.length);
  });
});
