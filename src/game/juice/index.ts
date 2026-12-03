// The game's own effects on top of the generic fx: the WRONG PLAY stamp, ticks, payout chips,
// the walk-out spotlight, the chip cascade, mastered rings. Presentation only: it listens to
// events, never writes the world, and emits nothing but `shake`, `haptic` and `toast`.
import type { GameModule } from '../module';
import { initJuice, juiceLayers, juiceSystem } from './juice';

export { DEALER_X, DEALER_Y, HAND_Y, handX } from '../../gfx/fx/fxSystem';
export {
  BAR_END_X,
  BAR_END_Y,
  BET_Y,
  CASCADE_CHIPS,
  CASCADE_TIME,
  CHIP_SLIDE,
  FLASH_TIME,
  OUT_X,
  OUT_Y,
  RING_TIME,
  SPOTLIGHT_Z,
  SPOT_R,
  SPOT_TIME,
  STAMPS_Z,
  STAMP_POP,
  TICK_POP,
  TICK_TIME,
  flawlessTest,
  juiceFor,
  popScale,
  showing,
  type Juice,
} from './juice';

export const juiceModule: GameModule = {
  name: 'juice',
  init: initJuice,
  systems: [juiceSystem],
  layers: juiceLayers,
};
