// Count checks and the tag drill. Owns `world.prompt`: opens a prompt when the director
// asks, takes `opt0`..`opt4` from `world.input.choice`, grades it, holds the feedback on
// screen, closes it, and tells everyone through events. Draws nothing.
import { hiLo, trueCount } from '../../content/rules';
import { TIMING } from '../../content/timing';
import type { Card, Choice, PromptKind } from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';

export interface PromptRequest {
  kind: PromptKind;
  /** Seconds allowed; 0 or missing = no limit. */
  limit?: number;
  /** The card to show, for a tag. */
  card?: Card;
}

/** Buttons on a count check. */
export const CHECK_OPTIONS = 5;
/** `next` can't close a wrong prompt's feedback before this, so the right answer is seen. */
export const PROMPT_SKIP_MIN = 0.5;
/** The warning tick sounds this long before a time limit runs out. */
export const PROMPT_TICK_AT = 1;

/** `chosen` while waiting, and after a timeout. */
const WAITING = -1;
const TIMED_OUT = -2;

const TAG_OPTIONS = [-1, 0, 1] as const;
const OPT_CHOICES: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

/**
 * Opens a prompt. False (and nothing changes) if one is already open, the lesson is not
 * in play, or a tag is asked for without a card.
 */
export function openPrompt(w: World, req: PromptRequest): boolean {
  const p = w.prompt;
  if (p.open || w.phase !== 'play') return false;
  const o = p.options;
  if (req.kind === 'tag') {
    if (!req.card) return false;
    p.answer = hiLo(req.card.rank);
    p.card = req.card;
    o.length = TAG_OPTIONS.length;
    for (let i = 0; i < o.length; i++) o[i] = TAG_OPTIONS[i] as number;
  } else {
    const t = w.table;
    p.answer =
      req.kind === 'running'
        ? t.runningCount
        : trueCount(t.runningCount, t.shoe.length - t.shoePos);
    p.card = null;
    // The answer's slot is the only thing drawn, so a count check costs one rng call.
    const first = p.answer - w.rng.int(0, CHECK_OPTIONS - 1);
    o.length = CHECK_OPTIONS;
    for (let i = 0; i < CHECK_OPTIONS; i++) o[i] = first + i;
  }
  p.kind = req.kind;
  p.chosen = WAITING;
  p.t = 0;
  p.answeredT = 0;
  p.limit = req.limit ?? 0;
  p.open = true;
  w.events.emit('promptOpened', { kind: p.kind });
  return true;
}

/**
 * How the prompt was answered: null while it waits (or before any prompt), then true or
 * false. A timeout is false. It keeps its value after the prompt closes, until the next opens.
 */
export function promptRight(w: World): boolean | null {
  const p = w.prompt;
  if (p.chosen === WAITING) return null;
  return p.chosen >= 0 && p.options[p.chosen] === p.answer;
}

function answer(w: World, index: number): void {
  const p = w.prompt;
  p.chosen = index;
  p.answeredT = 0;
  const value = index >= 0 ? (p.options[index] as number) : null;
  const right = value === p.answer;
  w.events.emit('promptAnswered', { kind: p.kind, right, answer: p.answer, chosen: value });
  w.events.emit('sfx', { id: right ? 'correct' : 'wrong' });
}

function update(w: World, dt: number): void {
  const p = w.prompt;
  // When the lesson ends the prompt freezes where it is: the results screen takes over.
  if (!p.open || w.phase !== 'play') return;
  const choice = w.input.choice;

  if (p.chosen === WAITING) {
    const before = p.t;
    p.t += dt;
    const n = choice === null ? -1 : OPT_CHOICES.indexOf(choice);
    if (n >= 0 && n < p.options.length) {
      answer(w, n);
      return;
    }
    if (p.limit > 0) {
      if (p.t >= p.limit) {
        answer(w, TIMED_OUT);
        return;
      }
      const tickAt = p.limit - PROMPT_TICK_AT;
      // A crossing, so it sounds once; a limit of a second or less never crosses.
      if (before < tickAt && p.t >= tickAt) w.events.emit('sfx', { id: 'tick' });
    }
    return;
  }

  p.answeredT += dt;
  const right = promptRight(w) === true;
  const skip = !right && choice === 'next' && p.answeredT >= PROMPT_SKIP_MIN;
  if (skip || p.answeredT >= (right ? TIMING.promptRight : TIMING.promptWrong)) {
    p.open = false;
    w.events.emit('promptClosed', { kind: p.kind, right });
  }
}

const countSystem: System = { name: 'count', update };

export const countModule: GameModule = { name: 'count', systems: [countSystem] };
