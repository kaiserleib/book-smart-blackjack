// STUB (T11 fills this): count checks and the tag drill. Owns `world.prompt`: opens a
// prompt when asked, takes `opt0`..`opt4` from `world.input.choice`, grades it, shows
// the feedback, closes it, and tells everyone through events.
import type { Card, PromptKind } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';

export interface PromptRequest {
  kind: PromptKind;
  /** Seconds allowed; 0 or missing = no limit. */
  limit?: number;
  /** The card to show, for a tag. */
  card?: Card;
}

/** Opens a prompt. Only valid while none is open; returns false otherwise. */
export function openPrompt(_w: World, _req: PromptRequest): boolean {
  return false;
}

export const countModule: GameModule = { name: 'count' };
