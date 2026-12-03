import { itemName } from '../content/book';
import { ACTION_VERB, VIG_LINES } from '../content/vig';
import { RANKS, XP } from '../content/xp';
import type { LessonSummary } from '../game/lesson';
import type { LessonRecord } from '../meta';
import type { LessonKind, Miss } from '../sim/types';

/** The value a counter shows `t` seconds into a `dur`-second count-up (ease-out). */
export function countUp(target: number, t: number, dur: number): number {
  if (t >= dur || dur <= 0) return target;
  if (t <= 0) return 0;
  const k = 1 - (1 - t / dur) ** 3;
  return Math.floor(target * k);
}

/** 12345 → "12,345". */
export function formatScore(n: number): string {
  const s = String(Math.max(0, Math.floor(n)));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return out;
}

export type Outcome = 'done' | 'passed' | 'walkedOut' | 'cashedOut' | 'left';

/** What the results screen is told about the lesson that just ended. */
export interface ResultsInput {
  summary: Readonly<LessonSummary>;
  record: Readonly<LessonRecord>;
  misses: readonly Miss[];
  kind: LessonKind;
  /** 1..12; 0 for Daily Review. */
  unit: number;
}

export interface ResultsModel {
  outcome: Outcome;
  title: string;
  /** "86%", or null when no decision was graded (the tag drill). */
  accuracy: string | null;
  /** "23/25" */
  accuracyDetail: string;
  /** "4/5", or null when there were no count checks. */
  checks: string | null;
  /** XP from answers; the screen counts it up. */
  xp: number;
  /** "+20 DONE"…, one per bonus, in a fixed order. */
  bonuses: string[];
  /** "3 CELLS MOVED UP", or null. */
  movedUp: string | null;
  streak: number;
  streakGrew: boolean;
  /** The new rank's name when this lesson crossed into it. */
  rankUp: string | null;
  /** Sprite id of the chip this lesson earned. */
  chip: string | null;
  /** "HARD 16 VS 10: HIT", oldest first, at most `MAX_MISSES`. */
  misses: string[];
  /** Vig's closing line; empty when he has nothing to say. */
  vig: string;
}

export const MAX_MISSES = 6;

export function outcomeOf(summary: Readonly<LessonSummary>, kind: LessonKind): Outcome {
  if (summary.walkedOut) return 'walkedOut';
  if (!summary.completed) return 'left';
  if (kind === 'floor') return 'cashedOut';
  return kind === 'test' ? 'passed' : 'done';
}

const TITLES: Readonly<Record<Outcome, string>> = {
  done: 'LESSON DONE',
  passed: 'PASSED',
  walkedOut: 'WALKED OUT',
  cashedOut: 'CASHED OUT',
  left: 'LESSON OVER',
};

/**
 * The bonus the save added, split into its parts. The rules are the save's
 * (`applyLesson`); if the parts ever stop adding up to what it paid, one plain line
 * says the true amount instead.
 */
export function bonusLines(d: ResultsInput): string[] {
  const s = d.summary;
  const out: string[] = [];
  let sum = 0;
  const add = (xp: number, label: string): void => {
    out.push(`+${xp} ${label}`);
    sum += xp;
  };
  if (s.completed) add(XP.lessonDone, 'DONE');
  if (s.completed && d.kind === 'test') add(XP.testPassed, 'PASSED');
  if (s.completed && s.decisions > 0 && s.right === s.decisions && s.checksRight === s.checks)
    add(XP.flawless, 'FLAWLESS');
  if (d.record.streakGrew) add(XP.firstOfDay, 'FIRST TODAY');
  if (sum === d.record.bonus) return out;
  return d.record.bonus > 0 ? [`+${d.record.bonus} BONUS`] : [];
}

/** Lines Vig can close on: `pass` lines, and for a walk-out the scolds that need no hand. */
export function closingLines(outcome: Outcome): readonly string[] {
  if (outcome === 'walkedOut') return VIG_LINES.scold.filter((l) => !l.includes('{'));
  if (outcome === 'passed') return VIG_LINES.pass;
  // A lesson that was no test: he doesn't talk about passing or chips.
  if (outcome === 'done' || outcome === 'cashedOut')
    return VIG_LINES.pass.filter((l) => !/PASS|CHIP/.test(l));
  return [];
}

/** `pick(n)` returns an index 0..n-1 (the scene passes its own rng; tests pass a constant). */
export function resultsModel(d: ResultsInput, pick: (n: number) => number = () => 0): ResultsModel {
  const s = d.summary;
  const outcome = outcomeOf(s, d.kind);
  const lines = closingLines(outcome);
  const moved = Math.max(0, Math.floor(s.promoted));
  return {
    outcome,
    title: TITLES[outcome],
    accuracy: s.decisions > 0 ? `${Math.round((s.right / s.decisions) * 100)}%` : null,
    accuracyDetail: `${s.right}/${s.decisions}`,
    checks: s.checks > 0 ? `${s.checksRight}/${s.checks}` : null,
    xp: d.record.xp,
    bonuses: bonusLines(d),
    movedUp: moved > 0 ? `${moved} ${moved === 1 ? 'CELL' : 'CELLS'} MOVED UP` : null,
    streak: d.record.streak,
    streakGrew: d.record.streakGrew,
    rankUp:
      d.record.rankAfter > d.record.rankBefore ? (RANKS[d.record.rankAfter]?.name ?? null) : null,
    chip: d.record.chipEarned ? `chip_${d.record.chipEarned}` : null,
    misses: d.misses
      .slice(0, MAX_MISSES)
      .map((m) => `${itemName(m.item)}: ${ACTION_VERB[m.correct]}`),
    vig:
      lines.length > 0
        ? (lines[Math.min(lines.length - 1, Math.max(0, pick(lines.length)))] as string)
        : '',
  };
}

/** How many of `misses` rows fit: each costs `rowH`, and the list goes before anything else does. */
export function missesThatFit(misses: number, fixedH: number, rowH: number, avail: number): number {
  return Math.max(0, Math.min(misses, Math.floor((avail - fixedH) / rowH)));
}
