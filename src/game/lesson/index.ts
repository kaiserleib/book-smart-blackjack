// STUB (T18 replaces this): the director. Owns `world.lesson`, `world.memory`,
// `world.run` and `world.phase`: picks each hand, applies every grade, counts strikes
// and XP, asks for count checks, and ends the lesson.
//
// Until then this is the empty run that keeps the app and its checks alive: every
// `next` counts as a hand, and the lesson ends when its target is reached.
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';

/** What a finished lesson hands to the save and the results screen. */
export interface LessonSummary {
  lessonId: string;
  /** Finished (not walked out, not quit). */
  completed: boolean;
  walkedOut: boolean;
  decisions: number;
  right: number;
  checks: number;
  checksRight: number;
  xp: number;
  promoted: number;
  bestStreak: number;
}

/**
 * Starts the lesson in `w.lesson.spec`, with `startCounted` hands already counted
 * (the "jump to moment" hook, `?t=`).
 */
export function startRun(w: World, startCounted = 0): void {
  w.lesson.counted = Math.max(0, Math.floor(startCounted));
  w.events.emit('runStarted', { time: w.lesson.counted });
  w.events.emit('songRequested', { id: 'theme' });
}

/** Ends the lesson now as finished (the Floor's CASH OUT). No effect once it is over. */
export function cashOut(w: World): void {
  if (w.phase !== 'play') return;
  w.phase = 'over';
  w.events.emit('runOver', { victory: true });
}

/** The lesson so far, for the save and the results screen. Valid at any time. */
export function summarize(w: World, completed: boolean): LessonSummary {
  const l = w.lesson;
  return {
    lessonId: l.spec.id,
    completed,
    walkedOut: l.walkedOut,
    decisions: l.decisions,
    right: l.right,
    checks: l.checks,
    checksRight: l.checksRight,
    xp: w.run.score,
    promoted: l.promoted,
    bestStreak: l.bestStreak,
  };
}

const stubDirector: System = {
  name: 'lesson',
  update(w, dt) {
    if (w.phase !== 'play') return;
    w.run.time += dt;
    if (w.input.choice !== 'next') return;
    const l = w.lesson;
    l.counted++;
    w.events.emit('lessonProgress', { counted: l.counted, target: l.spec.target });
    if (l.spec.target > 0 && l.counted >= l.spec.target) cashOut(w);
  },
};

export const lessonModule: GameModule = { name: 'lesson', systems: [stubDirector] };
