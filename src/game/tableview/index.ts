// STUB (T12 fills this): draws the table: felt and rail, shoe and discard tray, the
// dealer's and the player's cards with their slides and flips, totals, result labels,
// the bet chip and the count readout. Presentation only: reads `world.table` and
// listens to events, never writes the world.
import { FELT } from '../../gfx/palette';
import { WORLD_H, WORLD_W } from '../../sim/types';
import type { GameModule } from '../module';

export const tableviewModule: GameModule = {
  name: 'tableview',
  layers: [
    {
      name: 'table',
      z: 0,
      draw(_w, r) {
        r.rect(0, 0, WORLD_W, WORLD_H, FELT.dark);
      },
    },
  ],
};
