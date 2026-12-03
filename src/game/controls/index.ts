// STUB (T13 fills this): the buttons. Draws the four action buttons, the prompt's
// option buttons and the insurance buttons, and says which `Choice` a tap or a key
// means. Presentation only: GameScene writes the choice into `world.input`.
import type { Choice } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';

/** Height of the HUD's top row: taps above this are the HUD's. */
const TOP_ROW = 16;

/**
 * The choice a press at playfield (x, y) means right now, or null. A press on nothing
 * in particular is `next`.
 */
export function choiceAt(_w: World, _x: number, y: number): Choice | null {
  return y < TOP_ROW ? null : 'next';
}

const KEYS: Readonly<Record<string, Choice>> = {
  KeyH: 'hit',
  KeyS: 'stand',
  KeyD: 'double',
  KeyP: 'split',
  KeyB: 'book',
  KeyY: 'insure',
  KeyN: 'noInsure',
  Space: 'next',
  Enter: 'next',
  NumpadEnter: 'next',
  Digit1: 'opt0',
  Digit2: 'opt1',
  Digit3: 'opt2',
  Digit4: 'opt3',
  Digit5: 'opt4',
};

/** The choice a `KeyboardEvent.code` means, or null. */
export function choiceForKey(code: string): Choice | null {
  return KEYS[code] ?? null;
}

export const controlsModule: GameModule = { name: 'controls' };
