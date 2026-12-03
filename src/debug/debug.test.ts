import { describe, expect, it } from 'vitest';
import { DebugOverlay } from './overlay';

describe('DebugOverlay', () => {
  it('reports a window and the running total', () => {
    const o = new DebugOverlay();
    let now = 0;
    // 100 frames at 60 Hz, one 2 ms tick and a 3 ms render each; one catch-up frame of 3 ticks.
    for (let i = 0; i < 100; i++) {
      o.recordTick(2);
      if (i === 10) {
        o.recordTick(30);
        o.recordTick(30);
      }
      o.recordFrame(3, now);
      now += 1000 / 60;
    }
    const s = o.stats();
    expect(s.fps).toBeGreaterThan(59);
    expect(s.fps).toBeLessThan(62);
    expect(s.simMax).toBe(30);
    expect(s.render).toBeCloseTo(3);
    expect(s.frameMax).toBe(65);
    expect(s.run.frames).toBe(100);
    expect(s.run.ticks).toBe(102);
    expect(s.run.slowFrames).toBe(1);
    expect(s.run.frame).toBeCloseTo((100 * 5 + 60) / 100);
    expect(s.run.lateFrames).toBe(0);
    o.reset();
    expect(o.stats().run.frames).toBe(0);
  });

  it('counts frames that missed a refresh', () => {
    const o = new DebugOverlay();
    // Gaps of 16, 34 (late), 16, 50 (late) ms; the first frame has no gap.
    for (const now of [0, 16, 50, 66, 116]) o.recordFrame(1, now);
    const run = o.stats().run;
    expect(run.lateFrames).toBe(2);
    expect(run.intervalMax).toBe(50);
    o.reset();
    expect(o.stats().run.lateFrames).toBe(0);
  });
});
