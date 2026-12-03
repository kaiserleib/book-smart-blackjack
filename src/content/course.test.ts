import { describe, expect, it } from 'vitest';
import { ROW_COUNT } from './book';
import { LESSON_IDS, lessonById, LESSONS, unitIdOfLesson, UNITS } from './course';
import { rankIndex } from './xp';

describe('the course', () => {
  it('has twelve units and 35 lessons', () => {
    expect(UNITS).toHaveLength(12);
    expect(LESSON_IDS).toHaveLength(11 * 3 + 2);
    expect(UNITS[11]!.lessons).toEqual(['floor']);
  });

  it('units 1 to 7 cover every row exactly once', () => {
    const seen = UNITS.slice(0, 7).flatMap((u) => u.rows);
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: ROW_COUNT }, (_, i) => i));
    expect(seen.every((r) => r >= 0)).toBe(true);
  });

  it('gives lessons their targets, modes and flags', () => {
    expect(LESSONS['u1-open']).toMatchObject({ kind: 'open', target: 20, stacked: true });
    expect(LESSONS['u1-test']).toMatchObject({ kind: 'test', target: 25, insurance: false });
    expect(LESSONS['u4-open']!.insurance).toBe(true);
    expect(LESSONS['u8-test']!.target).toBe(40);
    expect(LESSONS['u9-test']).toMatchObject({ mode: 'tags', target: 50, insurance: false });
    expect(LESSONS['u10-open']).toMatchObject({ mode: 'running', target: 15, stacked: false });
    expect(LESSONS['u11-test']).toMatchObject({ mode: 'true', target: 20 });
    expect(LESSONS.floor).toMatchObject({ kind: 'floor', target: 0, unit: 12 });
    expect(LESSONS.review).toMatchObject({ kind: 'review', unit: 0 });
  });

  it('looks lessons up, falling back to the first', () => {
    expect(lessonById('u3-peek').id).toBe('u3-peek');
    expect(lessonById('nope').id).toBe('u1-open');
    expect(lessonById(null).id).toBe('u1-open');
    expect(unitIdOfLesson('u3-test')).toBe('u3');
    expect(unitIdOfLesson('review')).toBe('');
  });

  it('ranks by xp', () => {
    expect([0, 499, 500, 19999, 20000, 1e9].map(rankIndex)).toEqual([0, 0, 1, 4, 5, 5]);
  });
});
