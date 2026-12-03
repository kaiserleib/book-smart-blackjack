// The balance targets of docs/design.md → "Bots and balance", over 10 seeds each. Heavy
// by this suite's standards (a few thousand simulated lessons), so it only runs under
// `npm run test:sim` (which sets SIM=1); the default `npm run test` skips this file's suites.
// `BALANCE_TABLE=/some/file.md npm run test:sim` also writes the table the ticket asks for.
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import { INSURANCE_ITEM } from '../../src/content/book';
import { LESSON_IDS, LESSONS, UNITS } from '../../src/content/course';
import { silentHelpLeft } from '../../src/game/lesson';
import { lessonPool } from '../../src/game/srs';
import { createDefaultSave, useMemorySave } from '../../src/meta';
import type { LessonKind, LessonSpec } from '../../src/sim/types';
import { bookBot, learnerBot, pacedBot, SKILLS, wrongBot, type SkillId } from './bots';
import { playLesson, simulateCourse, type CourseResult, type LessonLog } from './course';
import { runSim, type SimRun } from './harness';

const SEEDS = Array.from({ length: 10 }, (_, i) => `balance${i}`);
const SKILL_IDS: readonly SkillId[] = ['novice', 'typical', 'expert'];
const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Units taught with a stacked shoe, and their 20-hand lessons. */
const HAND_UNITS = UNITS.filter((u) => u.mode === 'hands');
const TWENTY_HAND = HAND_UNITS.flatMap((u) => [`${u.id}-open`, `${u.id}-peek`]);

interface Round {
  /** The cell the deal was stacked for, or -1. */
  stackedFor: number;
  /** Items graded in the round, in order. */
  graded: number[];
}

function roundsOf(run: SimRun): Round[] {
  const rounds: Round[] = [];
  for (const e of run.events) {
    if (e.type === 'handStarted') {
      rounds.push({ stackedFor: (JSON.parse(e.data) as { item: number }).item, graded: [] });
    } else if (e.type === 'decisionGraded') {
      rounds.at(-1)?.graded.push((JSON.parse(e.data) as { item: number }).item);
    }
  }
  return rounds;
}

/**
 * Of the hands dealt in `run`, the share that started on a cell of the lesson's pool.
 * An insurance offer ahead of the first play is not the hand's cell unless the deal was
 * stacked for the insurance item itself; a hand that ends with no decision (a natural)
 * started on nothing. `stacked` counts the deals the director stacked at all.
 */
function stackedShare(run: SimRun, spec: LessonSpec): { hit: number; of: number; stacked: number } {
  const pool = new Set(lessonPool(spec));
  let hit = 0;
  let of = 0;
  let stacked = 0;
  for (const r of roundsOf(run)) {
    of++;
    if (r.stackedFor >= 0) stacked++;
    const first =
      r.stackedFor === INSURANCE_ITEM ? r.graded[0] : r.graded.find((i) => i !== INSURANCE_ITEM);
    if (first !== undefined && (pool.has(first) || first === r.stackedFor)) hit++;
  }
  return { hit, of, stacked };
}

/** A new student does `u1-open` and `u1-peek` once each, then takes the test up to `tries` times. */
function u1Attempts(skill: SkillId, seed: string, tries: number): number {
  useMemorySave(createDefaultSave());
  const bot = learnerBot(SKILLS[skill]);
  playLesson(bot, `${seed}/open`, 100, 'u1-open');
  playLesson(bot, `${seed}/peek`, 100, 'u1-peek');
  for (let n = 1; n <= tries; n++) {
    if (playLesson(bot, `${seed}/test${n}`, 100, 'u1-test').log.completed) return n;
  }
  return tries + 1;
}

// One course per skill and seed, shared by the tests below: three lessons a day for 30 days.
const courses = new Map<SkillId, CourseResult[]>();
function coursesOf(skill: SkillId): CourseResult[] {
  let list = courses.get(skill);
  if (!list) {
    list = SEEDS.map((seed) =>
      simulateCourse(SKILLS[skill], { seed, lessonsPerDay: 3, days: 30, hurry: false }),
    );
    courses.set(skill, list);
  }
  return list;
}

describe.skipIf(!process.env.SIM)('balance targets', () => {
  it('the book passes every test with no strike and every lesson ends at its target', () => {
    for (const id of LESSON_IDS) {
      const spec = LESSONS[id] as LessonSpec;
      if (spec.kind === 'floor') continue;
      for (const seed of SEEDS) {
        const run = runSim(seed, bookBot(), 3000, { lessonId: id });
        expect(run.result.outcome, `${id} ${seed}`).toBe('victory');
        expect(run.stats.counted, `${id} ${seed}`).toBe(spec.target);
        expect(run.stats.livesLost, `${id} ${seed}`).toBe(0);
        expect(run.stats.right, `${id} ${seed}`).toBe(run.stats.decisions);
        expect(run.stats.checksRight, `${id} ${seed}`).toBe(run.stats.checks);
      }
    }
  });

  it('a 20-hand lesson takes 110 to 190 s with a player who answers after 1.5 s', () => {
    for (const id of TWENTY_HAND) {
      const seconds = SEEDS.map((seed) => {
        const run = runSim(seed, pacedBot(90), 3000, { lessonId: id });
        expect(run.stats.counted).toBe(20);
        return run.result.endT;
      });
      expect(mean(seconds), id).toBeGreaterThanOrEqual(110);
      expect(mean(seconds), id).toBeLessThanOrEqual(190);
      // No single deal of it strays far either.
      expect(Math.min(...seconds), id).toBeGreaterThan(95);
      expect(Math.max(...seconds), id).toBeLessThan(205);
    }
  });

  it('typical passes u1-test within 3 attempts in at least 7 of 10 seeds', () => {
    const attempts = SEEDS.map((seed) => u1Attempts('typical', seed, 3));
    expect(attempts.filter((n) => n <= 3).length, attempts.join(' ')).toBeGreaterThanOrEqual(7);
  });

  it('novice fails the first attempt at u1-test in at least 5 of 10 seeds, but can pass', () => {
    const attempts = SEEDS.map((seed) => u1Attempts('novice', seed, 8));
    expect(attempts.filter((n) => n > 1).length, attempts.join(' ')).toBeGreaterThanOrEqual(5);
    // Hard, not hopeless: most novices are through within eight tries.
    expect(attempts.filter((n) => n <= 8).length, attempts.join(' ')).toBeGreaterThanOrEqual(7);
  });

  it('a typical student at three lessons a day passes unit 8 within 21 days', () => {
    const days = coursesOf('typical').map((c) => c.firstDone['u8-test'] ?? Infinity);
    for (const d of days) expect(d + 1, days.join(' ')).toBeLessThanOrEqual(21);
  });

  it('at least 85% of stacked hands start on a cell of the lesson’s pool', () => {
    for (const u of HAND_UNITS) {
      for (const kind of ['open', 'peek'] as const) {
        const spec = LESSONS[`${u.id}-${kind}`] as LessonSpec;
        let hit = 0;
        let of = 0;
        for (const seed of SEEDS) {
          const run = runSim(seed, bookBot(), 3000, { lessonId: spec.id });
          const s = stackedShare(run, spec);
          hit += s.hit;
          of += s.of;
          // Every hand of a unit lesson is stacked: the director reshuffles rather than
          // deal a fair hand when the shoe runs dry of the unit's cards.
          expect(s.stacked, spec.id).toBe(run.stats.rounds);
        }
        expect(hit / of, spec.id).toBeGreaterThanOrEqual(0.85);
      }
    }
  });

  it('silent help is silent, and does not carry a weak player through a test', () => {
    let helped = 0;
    let passedWithHelp = 0;
    for (const seed of SEEDS) {
      let sawHelp = false;
      const run = runSim(seed, learnerBot(SKILLS.novice), 3000, {
        lessonId: 'u8-test',
        onTick: (w) => {
          if (silentHelpLeft(w) > 0) sawHelp = true;
        },
      });
      if (sawHelp) {
        helped++;
        if (run.result.outcome === 'victory') passedWithHelp++;
        // Nothing announces it: the events of a helped run are the same kinds as any other.
        expect(run.events.some((e) => e.data.includes('help'))).toBe(false);
      }
    }
    expect(helped).toBeGreaterThanOrEqual(8);
    expect(passedWithHelp).toBe(0);
    // And someone who is always wrong is out on the third decision, help or no help.
    expect(runSim('help', wrongBot(), 3000, { lessonId: 'u1-test' }).stats.decisions).toBe(3);
  });

  it('every skill gets somewhere: experts finish the course, novices pass unit 1', () => {
    for (const c of coursesOf('expert')) expect(c.save.progress.tests).toHaveLength(11);
    for (const c of coursesOf('typical')) expect(c.save.progress.tests.length).toBeGreaterThan(7);
    for (const c of coursesOf('novice')) expect(c.save.progress.tests).toContain('u1');
    // Harder for the weaker student: more lessons to reach the same place.
    const lessonsToU3 = (skill: SkillId): number =>
      mean(
        coursesOf(skill).map((c) => {
          const at = c.lessons.findIndex((l) => l.lessonId === 'u3-test' && l.completed);
          return at < 0 ? c.lessons.length : at + 1;
        }),
      );
    expect(lessonsToU3('novice')).toBeGreaterThan(lessonsToU3('expert'));
  });

  it('writes the balance table when asked', () => {
    const table = balanceTable();
    expect(table).toContain('| open |');
    if (process.env.BALANCE_TABLE) writeFileSync(process.env.BALANCE_TABLE, table);
  });
});

// --- The table for the ticket's Notes ---

interface Cell {
  n: number;
  seconds: number;
  decisions: number;
  right: number;
  done: number;
}

function cellOf(logs: readonly LessonLog[]): Cell {
  return {
    n: logs.length,
    seconds: logs.length ? mean(logs.map((l) => l.seconds)) : 0,
    decisions: logs.reduce((n, l) => n + l.decisions + l.checks, 0),
    right: logs.reduce((n, l) => n + l.right + l.checksRight, 0),
    done: logs.filter((l) => l.completed).length,
  };
}

function fmt(c: Cell): string {
  if (c.n === 0) return '—';
  const acc = c.decisions ? Math.round((100 * c.right) / c.decisions) : 0;
  return `${Math.round(c.seconds)} s · ${acc}% · ${Math.round((100 * c.done) / c.n)}% (${c.n})`;
}

function balanceTable(): string {
  const logs = (skill: SkillId): LessonLog[] => coursesOf(skill).flatMap((c) => c.lessons);
  const row = (label: string, pick: (l: LessonLog) => boolean): string =>
    `| ${label} | ${SKILL_IDS.map((s) => fmt(cellOf(logs(s).filter(pick)))).join(' | ')} |`;
  const kindOf = (l: LessonLog): LessonKind | undefined => LESSONS[l.lessonId]?.kind;
  const out: string[] = ['| Lesson | novice | typical | expert |', '|---|---|---|---|'];
  for (const kind of ['open', 'peek', 'test', 'review', 'floor'] as const) {
    out.push(row(kind, (l) => kindOf(l) === kind));
  }
  for (const unit of ['u1', 'u4', 'u8', 'u10']) {
    for (const kind of ['open', 'peek', 'test']) {
      out.push(row(`${unit}-${kind}`, (l) => l.lessonId === `${unit}-${kind}`));
    }
  }
  out.push('');
  const days = (skill: SkillId, id: string): string => {
    const ds = coursesOf(skill).map((c) => c.firstDone[id]);
    const got = ds.filter((d): d is number => d !== undefined).map((d) => d + 1);
    if (got.length === 0) return 'never in 30 days';
    const range = `${Math.min(...got)}–${Math.max(...got)}`;
    return got.length === ds.length
      ? `day ${range}`
      : `day ${range} (${got.length} of ${ds.length})`;
  };
  const mastered = (skill: SkillId): string => {
    const m = coursesOf(skill).map((c) => c.masteredByDay.at(-1) ?? 0);
    return `${Math.round(mean(m))} (${Math.min(...m)}–${Math.max(...m)})`;
  };
  out.push('| Measure | novice | typical | expert |', '|---|---|---|---|');
  out.push(
    `| Unit 8 test passed, 3 lessons a day | ${SKILL_IDS.map((s) => days(s, 'u8-test')).join(' | ')} |`,
  );
  out.push(`| Unit 11 test passed | ${SKILL_IDS.map((s) => days(s, 'u11-test')).join(' | ')} |`);
  out.push(`| Cells mastered by day 30, of 280 | ${SKILL_IDS.map(mastered).join(' | ')} |`);
  out.push('');
  out.push(
    '| Hands that start on a cell of the lesson’s pool (book bot, 10 seeds) | open | peek |',
    '|---|---|---|',
  );
  for (const u of HAND_UNITS) {
    const share = (kind: string): string => {
      const spec = LESSONS[`${u.id}-${kind}`] as LessonSpec;
      let hit = 0;
      let of = 0;
      for (const seed of SEEDS) {
        const s = stackedShare(runSim(seed, bookBot(), 3000, { lessonId: spec.id }), spec);
        hit += s.hit;
        of += s.of;
      }
      return `${((100 * hit) / of).toFixed(1)}%`;
    };
    out.push(`| ${u.id} | ${share('open')} | ${share('peek')} |`);
  }
  out.push('');
  out.push(
    '| 20-hand lesson, book at 1.5 s per answer | mean s | min | max |',
    '|---|---|---|---|',
  );
  for (const id of TWENTY_HAND) {
    const t = SEEDS.map((seed) => runSim(seed, pacedBot(90), 3000, { lessonId: id }).result.endT);
    out.push(
      `| ${id} | ${mean(t).toFixed(0)} | ${Math.min(...t).toFixed(0)} | ${Math.max(...t).toFixed(0)} |`,
    );
  }
  return out.join('\n') + '\n';
}
