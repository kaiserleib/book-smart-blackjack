import { fxModule } from '../gfx/fx';
import { bookviewModule } from './bookview';
import { controlsModule } from './controls';
import { countModule } from './count';
import { hudModule } from './hud';
import { juiceModule } from './juice';
import { lessonModule } from './lesson';
import type { GameModule } from './module';
import { tableModule } from './table';
import { tableviewModule } from './tableview';
import { vigModule } from './vig';

/**
 * The simulation, in system order: the director reads the press first (book, pacing),
 * the table plays it, the count module answers prompts. Headless runs (tests, bots)
 * use exactly these and write `world.input` themselves.
 */
export const SIM_MODULES: readonly GameModule[] = [lessonModule, tableModule, countModule];

/** The game as played: presentation after the sim. There is no stick: GameScene writes `input.choice`. */
export const MODULES: readonly GameModule[] = [
  ...SIM_MODULES,
  tableviewModule,
  bookviewModule,
  controlsModule,
  vigModule,
  fxModule,
  juiceModule,
  hudModule,
];
