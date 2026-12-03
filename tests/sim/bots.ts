// Bots for the headless harness. Each writes `world.input.choice` once per tick, the
// same Intent GameScene fills. This file also loads in the browser (tools/ads/capture.mjs
// and tools/autopilot.mjs import it to play the game), so it must stay free of Node and
// Vitest imports. Keep the exported shape: `Bot`, `idleBot`, `bookBot`, `godBot`, `SKILLS`.
//
// The integration ticket (T21) adds `learnerBot` on top of `SKILLS`.
import { bookAction } from '../../src/content/book';
import { ACTIONS, type Action, type Choice } from '../../src/sim/types';
import type { World } from '../../src/sim/world';

export interface Bot {
  readonly name: string;
  /** Strikes don't count (`world.god`) for the whole run. */
  readonly god: boolean;
  /** Called once per run, after the world is built. Bots seed their own rng from the run seed. */
  start(w: World): void;
  /** Called every tick before the systems run. */
  decide(w: World): void;
}

/** Never presses anything: proves nothing crashes with no input. */
export function idleBot(): Bot {
  return {
    name: 'idle',
    god: false,
    start() {},
    decide(w) {
      w.input.choice = null;
    },
  };
}

/** How a simulated student behaves (docs/design.md → "Bots and balance"). */
export interface BotSkill {
  name: string;
  /** Ticks between a prompt appearing and the answer. */
  reactTicks: number;
  /** Chance of knowing an item never seen before. */
  prior: number;
  /** How much one exposure closes the gap to certainty, 0..1. */
  learn: number;
  /** Fraction of that knowledge lost per day away. */
  forget: number;
}

export const SKILLS = {
  novice: { name: 'novice', reactTicks: 120, prior: 0.35, learn: 0.25, forget: 0.12 },
  typical: { name: 'typical', reactTicks: 90, prior: 0.55, learn: 0.4, forget: 0.06 },
  expert: { name: 'expert', reactTicks: 45, prior: 0.85, learn: 0.6, forget: 0.02 },
} as const satisfies Record<string, BotSkill>;

export type SkillId = keyof typeof SKILLS;

/** Ticks a bot looks at a decision before pressing, unless told otherwise. */
export const BOT_REACT_TICKS = 6;

const OPTS: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

/** A legal action that is not `correct`. Hit and stand are always legal, so there is one. */
function otherAction(w: World, correct: Action): Action {
  for (const a of ACTIONS) if (a !== correct && w.table.legal[a]) return a;
  return correct;
}

/**
 * The shared player: waits `reactTicks` at each decision, then answers it by the book
 * (`right`) or against it, and presses `next` through every wait that can be skipped.
 */
function player(name: string, god: boolean, right: boolean, reactTicks: number): Bot {
  let looked = 0;
  return {
    name,
    god,
    start(w) {
      looked = 0;
      w.god = god;
    },
    decide(w) {
      w.input.choice = null;
      if (w.phase !== 'play') return;
      const t = w.table;
      const p = w.prompt;
      const asked = p.open && p.chosen === -1;
      if (!asked && t.phase !== 'player' && t.phase !== 'insurance') {
        looked = 0;
        // Deal and right feedback ignore it; everything else moves on.
        w.input.choice = 'next';
        return;
      }
      if (++looked < reactTicks) return;
      looked = 0;
      if (asked) {
        const at = p.options.indexOf(p.answer);
        w.input.choice = OPTS[right ? at : (at + 1) % p.options.length] ?? null;
      } else if (t.phase === 'insurance') {
        w.input.choice = right ? 'noInsure' : 'insure';
      } else {
        const correct = bookAction(t.item, t.legal.double);
        w.input.choice = right ? correct : otherAction(w, correct);
      }
    },
  };
}

/** Plays the book and always knows the count. */
export function bookBot(reactTicks = BOT_REACT_TICKS): Bot {
  return player('book', false, true, reactTicks);
}

/** The same player with strikes off: for filming, screenshots and "does the run hold up" tests. */
export function godBot(reactTicks = BOT_REACT_TICKS): Bot {
  return player('god-book', true, true, reactTicks);
}

/** Never plays the book: a legal action that is not the book's, a wrong count, insurance taken. */
export function wrongBot(reactTicks = BOT_REACT_TICKS): Bot {
  return player('wrong', false, false, reactTicks);
}
