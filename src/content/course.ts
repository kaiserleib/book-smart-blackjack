// The course: twelve units and their lessons (docs/design.md → "The course").
import type { LessonKind, LessonMode, LessonSpec } from '../sim/types';
import { ROW_COUNT, rowIndex } from './book';

export interface UnitDef {
  /** 1..12 */
  n: number;
  id: string;
  title: string;
  mode: LessonMode;
  /** Chart rows this unit teaches (empty for counting units). */
  rows: readonly number[];
  /** Teaches the insurance item. */
  insurance: boolean;
  lessons: readonly string[];
}

const rows = (...ids: string[]): number[] => ids.map(rowIndex);
const ALL_ROWS: readonly number[] = Array.from({ length: ROW_COUNT }, (_, i) => i);

export const LESSON_TARGETS = {
  open: 20,
  peek: 20,
  test: 25,
  /** Unit 8's test. */
  wholeBookTest: 40,
  /** Unit 9 counts cards, not hands. */
  tags: 40,
  tagsTest: 50,
  /** Units 10 and 11. */
  counting: 15,
  countingTest: 20,
  reviewMin: 10,
  reviewMax: 30,
} as const;

/** From this unit on, insurance is offered at the table. */
export const INSURANCE_FROM_UNIT = 4;
/** A Floor streak this long earns unit 12's chip. */
export const FLOOR_CHIP_STREAK = 50;
export const STRIKES = 3;
/** `Lesson.misses` keeps this many unique wrong decisions. */
export const MISSES_KEPT = 12;

type UnitSeed = Omit<UnitDef, 'n' | 'id' | 'lessons'>;
const hands = (title: string, r: number[], insurance = false): UnitSeed => ({
  title,
  mode: 'hands',
  rows: r,
  insurance,
});

const SEEDS: readonly UnitSeed[] = [
  hands('STAND OR HIT', rows('H12', 'H13', 'H14', 'H15', 'H16', 'H17')),
  hands('DOUBLING DOWN', rows('H8', 'H9', 'H10', 'H11')),
  hands('SOFT HANDS I', rows('S13', 'S14', 'S15', 'S16', 'S17')),
  hands('SOFT HANDS II', rows('S18', 'S19', 'S20'), true),
  hands('PAIRS I', rows('PA', 'P8', 'P10', 'P5')),
  hands('PAIRS II', rows('P2', 'P3', 'P6', 'P7')),
  hands('PAIRS III', rows('P4', 'P9')),
  hands('THE WHOLE BOOK', [...ALL_ROWS], true),
  { title: 'COUNTING: THE TAGS', mode: 'tags', rows: [], insurance: false },
  { title: 'COUNTING: RUNNING COUNT', mode: 'running', rows: ALL_ROWS, insurance: true },
  { title: 'COUNTING: TRUE COUNT', mode: 'true', rows: ALL_ROWS, insurance: true },
  { title: 'THE FLOOR', mode: 'true', rows: ALL_ROWS, insurance: true },
];

export const FLOOR_UNIT = 12;
export const REVIEW_ID = 'review';
export const FLOOR_ID = 'floor';
const KINDS: readonly LessonKind[] = ['open', 'peek', 'test'];

export const UNITS: readonly UnitDef[] = SEEDS.map((s, i) => {
  const n = i + 1;
  return {
    ...s,
    n,
    id: `u${n}`,
    lessons: n === FLOOR_UNIT ? [FLOOR_ID] : KINDS.map((k) => `u${n}-${k}`),
  };
});

function targetOf(u: UnitDef, kind: LessonKind): number {
  const t = LESSON_TARGETS;
  if (kind === 'floor') return 0;
  if (u.mode === 'tags') return kind === 'test' ? t.tagsTest : t.tags;
  if (u.mode !== 'hands') return kind === 'test' ? t.countingTest : t.counting;
  if (kind === 'test') return u.n === 8 ? t.wholeBookTest : t.test;
  return kind === 'peek' ? t.peek : t.open;
}

function specOf(u: UnitDef, id: string, kind: LessonKind): LessonSpec {
  return {
    id,
    unit: u.n,
    kind,
    mode: u.mode,
    target: targetOf(u, kind),
    rows: u.rows,
    insurance: u.n >= INSURANCE_FROM_UNIT && u.mode !== 'tags',
    stacked: u.mode === 'hands',
  };
}

/**
 * Daily Review as shipped in the table. Its real pool and length depend on the save,
 * so the director narrows `rows` and sets `target` when the lesson starts.
 */
const REVIEW: LessonSpec = {
  id: REVIEW_ID,
  unit: 0,
  kind: 'review',
  mode: 'hands',
  target: LESSON_TARGETS.reviewMin,
  rows: ALL_ROWS,
  insurance: false,
  stacked: true,
};

export const LESSONS: Readonly<Record<string, LessonSpec>> = Object.fromEntries([
  ...UNITS.flatMap((u) =>
    u.lessons.map((id) => {
      const kind = id === FLOOR_ID ? 'floor' : (id.slice(id.indexOf('-') + 1) as LessonKind);
      return [id, specOf(u, id, kind)] as const;
    }),
  ),
  [REVIEW_ID, REVIEW] as const,
]);

export const LESSON_IDS: readonly string[] = Object.keys(LESSONS);
export const FIRST_LESSON = 'u1-open';

/** The lesson for an id; the first lesson for an unknown one. */
export function lessonById(id: string | null | undefined): LessonSpec {
  return (id ? LESSONS[id] : undefined) ?? (LESSONS[FIRST_LESSON] as LessonSpec);
}

export function unitOf(n: number): UnitDef | undefined {
  return UNITS[n - 1];
}

/** "u3-test" → "u3"; ids with no unit (review) → "". */
export function unitIdOfLesson(id: string): string {
  const spec = LESSONS[id];
  return spec && spec.unit > 0 ? `u${spec.unit}` : '';
}
