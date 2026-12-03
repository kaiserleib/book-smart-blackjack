import { resumeAudio, suspendAudio } from '../audio';
import type { Renderer } from '../gfx/renderer';
import {
  BANDS_CREAM,
  dim,
  drawBigText,
  drawButton,
  drawPanel,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { flow } from './flow';
import type { GameScene } from './GameScene';

const LABELS: Readonly<Record<string, string>> = {
  resume: 'RESUME',
  restart: 'RESTART',
  settings: 'SETTINGS',
  quit: 'QUIT',
};
const ROW = 28;

/** The label of a pause item; `endless` is the Floor. */
export function pauseLabel(id: string, endless: boolean): string {
  if (id === 'quit' && endless) return 'CASH OUT';
  return LABELS[id] ?? id;
}

/**
 * Over a frozen GameScene: resume, restart the lesson, settings, or quit to the course.
 * The Floor has no end of its own, so there QUIT is CASH OUT and the results follow.
 */
export class PauseOverlay extends MenuScene {
  private game: GameScene | null = null;
  private boxY = 0;
  private boxH = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    this.game = (data as GameScene | undefined) ?? null;
    // Holds the song in place and mutes it; menu sounds keep playing.
    suspendAudio();
  }

  override exit(): void {
    resumeAudio();
  }

  protected layout(w: number, h: number): void {
    const ids = Object.keys(LABELS);
    this.boxH = 34 + ids.length * ROW + 8;
    this.boxY = Math.floor((h - this.boxH) / 2);
    this.menu.setItems(
      ids.map((id, i) => this.button(id, 52, this.boxY + 34 + i * ROW, w - 104, 22)),
    );
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    if (it.id === 'resume') {
      this.back();
      return;
    }
    sfx('ui_confirm');
    if (it.id === 'settings') {
      this.later(() => flow.settings());
      return;
    }
    this.closing = true;
    const game = this.game;
    if (!game) this.later(() => flow.course());
    else if (it.id === 'restart') this.later(() => game.restart());
    else if (game.endless) {
      this.later(() => {
        // Nothing answered: nothing to cash out, so it leaves like any other lesson.
        if (game.cashOut()) flow.closeOverlay();
        else game.quit();
      });
    } else this.later(() => game.quit());
  }

  protected override back(): void {
    if (this.closing) return;
    this.closing = true;
    sfx('ui_back');
    this.later(() => flow.closeOverlay());
  }

  protected draw(r: Renderer): void {
    dim(r, 0.55);
    const w = r.width;
    drawPanel(r, 38, this.boxY, w - 76, this.boxH);
    drawBigText(r, 'PAUSED', w / 2, this.boxY + 11, 2, BANDS_CREAM);
    for (const it of this.menu.items) {
      drawButton(r, it, pauseLabel(it.id, this.game?.endless ?? false), {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        t: this.t,
      });
    }
  }
}
