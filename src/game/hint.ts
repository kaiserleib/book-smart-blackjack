// What the book would press right now. One place, so the dev hook (`__game.hint()`), the
// bots and the autopilot can't disagree about what "right" is. Pure: it reads the world.
import { bookAction, INSURANCE_ANSWER } from '../content/book';
import { PROMPT_SKIP_MIN, TIMING } from '../content/timing';
import type { Choice } from '../sim/types';
import type { World } from '../sim/world';

const OPTS: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];
/** `Prompt.chosen` while it waits for an answer. */
const WAITING = -1;

/** What is being asked of the player this tick, if anything. */
export type Asked = 'prompt' | 'insurance' | 'play' | null;

export function askedOf(w: World): Asked {
  if (w.phase !== 'play') return null;
  if (w.prompt.open) return w.prompt.chosen === WAITING ? 'prompt' : null;
  const phase = w.table.phase;
  if (phase === 'insurance') return 'insurance';
  return phase === 'player' && w.table.item >= 0 ? 'play' : null;
}

/** The right answer to what is being asked, or null when nothing is. */
export function rightChoice(w: World): Choice | null {
  const asked = askedOf(w);
  if (asked === 'prompt') return OPTS[w.prompt.options.indexOf(w.prompt.answer)] ?? null;
  if (asked === 'insurance') return INSURANCE_ANSWER;
  if (asked === 'play') return bookAction(w.table.item, w.table.legal.double);
  return null;
}

/** A wait is on screen that `next` would end now. */
export function canSkip(w: World): boolean {
  if (w.phase !== 'play') return false;
  const p = w.prompt;
  if (p.open) {
    const right = p.chosen >= 0 && p.options[p.chosen] === p.answer;
    return p.chosen !== WAITING && !right && p.answeredT >= PROMPT_SKIP_MIN;
  }
  const t = w.table;
  if (t.phase === 'dealer' || t.phase === 'settle') return true;
  return t.phase === 'feedback' && !t.last.right && t.phaseT >= TIMING.feedbackWrongMin;
}

/**
 * The right `Choice` at this moment: the book's action, `noInsure`, the right `optN`,
 * `next` when a wait can be skipped, or null when no press would do anything.
 */
export function hintChoice(w: World): Choice | null {
  return rightChoice(w) ?? (canSkip(w) ? 'next' : null);
}
