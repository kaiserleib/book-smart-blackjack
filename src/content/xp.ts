// XP and ranks (docs/design.md → "Lesson kinds", "Meta progression").
import type { LessonKind } from '../sim/types';

export const XP = {
  /** Per right decision, by lesson kind. */
  decision: { open: 2, peek: 5, test: 10, review: 10, floor: 10 } satisfies Record<
    LessonKind,
    number
  >,
  /** A right decision after peeking. */
  peeked: 1,
  check: 15,
  tag: 3,
  lessonDone: 20,
  testPassed: 50,
  flawless: 30,
  firstOfDay: 10,
} as const;

export interface Rank {
  name: string;
  xp: number;
}

export const RANKS: readonly Rank[] = [
  { name: 'TOURIST', xp: 0 },
  { name: 'REGULAR', xp: 500 },
  { name: 'GRINDER', xp: 2000 },
  { name: 'SHARP', xp: 5000 },
  { name: 'COUNTER', xp: 10000 },
  { name: 'LEGEND', xp: 20000 },
];

/** Index into RANKS for an XP total. */
export function rankIndex(xp: number): number {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= (RANKS[i + 1] as Rank).xp) i++;
  return i;
}
