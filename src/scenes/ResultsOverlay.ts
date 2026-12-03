import { wrapLine } from '../content/vig';
import { drawBubble, drawVig, lineLength, typedChars, type VigPose } from '../game/vig';
import { ALERT, BRASS } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import {
  BANDS_ALERT,
  BANDS_BRASS,
  BANDS_CREAM,
  countUp,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  GOLD,
  MenuScene,
  missesThatFit,
  resultsModel,
  sfx,
  TEXT,
  type MenuItem,
  type ResultsModel,
} from '../ui';
import { flow, type ResultsData } from './flow';

const LABELS: Readonly<Record<string, string>> = { continue: 'CONTINUE', retry: 'RETRY' };
const COUNT_TIME = 0.8;
/** Each bonus lands this long after the one before, once the XP has counted up. */
const BONUS_STEP = 0.2;
const BOX_X = 10;
const PAD = 12;
const ROW = 11;
const MISS_ROW = 9;
const HEAD_H = 28;
const VIG_H = 52;
const BUTTONS_H = 36;
/** Narrower than at the table: Vig stands inside the panel here. */
const VIG_WRAP = 26;

/**
 * The lesson is over and already saved: how it went, what it earned, what was missed,
 * and Vig's last word. CONTINUE goes back to the course; RETRY deals the lesson again.
 */
export class ResultsOverlay extends MenuScene {
  private data: ResultsData | null = null;
  private model: ResultsModel | null = null;
  private vigRows: string[] = [];
  private vigChars = 0;
  private misses = 0;
  private boxY = 0;
  private boxH = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    this.data = (data as ResultsData | undefined) ?? null;
    this.model = this.data ? resultsModel(this.data, (n) => Math.floor(Math.random() * n)) : null;
    this.vigRows = this.model?.vig ? wrapLine(this.model.vig, VIG_WRAP) : [];
    this.vigChars = lineLength(this.vigRows);
  }

  /** Height of everything except the list of misses. */
  private fixedHeight(m: ResultsModel): number {
    let h = HEAD_H + ROW;
    if (m.accuracy !== null) h += ROW;
    if (m.checks !== null) h += ROW;
    h += Math.ceil(m.bonuses.length / 2) * ROW;
    if (m.movedUp) h += ROW;
    h += ROW + 2;
    if (m.rankUp) h += ROW;
    if (m.chip) h += 20;
    if (this.vigRows.length > 0) h += VIG_H + 4;
    return h + BUTTONS_H;
  }

  protected layout(w: number, h: number): void {
    const m = this.model;
    if (!m) return;
    const fixed = this.fixedHeight(m);
    // The list of misses is the first thing to go when the screen is short.
    const listHead = ROW + 3;
    this.misses = missesThatFit(m.misses.length, fixed + listHead, MISS_ROW, h - 4);
    this.boxH = fixed + (this.misses > 0 ? listHead + this.misses * MISS_ROW : 0);
    this.boxY = Math.max(2, Math.floor((h - this.boxH) / 2));
    const by = this.boxY + this.boxH - BUTTONS_H + 6;
    this.menu.setItems([
      this.button('continue', BOX_X + 16, by, 96, 22),
      this.button('retry', BOX_X + 124, by, 82, 22),
    ]);
  }

  protected activate(it: MenuItem): void {
    const d = this.data;
    if (!d || this.closing) return;
    this.closing = true;
    sfx('ui_confirm');
    if (it.id === 'retry') this.later(() => flow.launch(d.launch));
    else this.later(() => flow.course());
  }

  protected override back(): void {
    const it = this.menu.items.find((i) => i.id === 'continue');
    if (it) this.activate(it);
  }

  protected draw(r: Renderer): void {
    const m = this.model;
    if (!m) return;
    // Fades in, so the last moment of the lesson isn't cut off.
    dim(r, Math.min(0.65, this.t * 2));
    const w = r.width;
    const bw = w - BOX_X * 2;
    const left = BOX_X + PAD;
    const right = BOX_X + bw - PAD;
    const walked = m.outcome === 'walkedOut';
    const passed = m.outcome === 'passed';
    drawPanel(r, BOX_X, this.boxY, bw, this.boxH, walked ? ALERT : BRASS);
    drawBigText(
      r,
      m.title,
      w / 2,
      this.boxY + 9,
      2,
      walked ? BANDS_ALERT : passed ? BANDS_BRASS : BANDS_CREAM,
    );
    let y = this.boxY + HEAD_H + 2;
    const row = (label: string, value: string, color: string = TEXT): void => {
      r.text(label, left, y, { color: DIM });
      r.text(value, right, y, { align: 'right', color });
      y += ROW;
    };
    if (m.accuracy !== null) row('ACCURACY', `${m.accuracyDetail}  ${m.accuracy}`);
    if (m.checks !== null) row('COUNT CHECKS', m.checks);
    row('XP', `+${countUp(m.xp, this.t, COUNT_TIME)}`, GOLD);
    for (let i = 0; i < m.bonuses.length; i++) {
      if (this.t >= COUNT_TIME + i * BONUS_STEP) {
        const x = i % 2 === 0 ? left + 8 : w / 2 + 6;
        r.text(m.bonuses[i] as string, x, y + Math.floor(i / 2) * ROW, { color: GOLD });
      }
    }
    y += Math.ceil(m.bonuses.length / 2) * ROW;
    if (m.movedUp) {
      r.text(m.movedUp, w / 2, y, { align: 'center', color: TEXT });
      y += ROW;
    }
    y += 2;
    const lit = m.streak > 0;
    r.sprite('icon_flame', left + 4, y + 3, {
      frame: lit ? Math.floor(this.t * 6) % 2 : 0,
      alpha: lit ? 1 : 0.35,
    });
    r.text(`${m.streak} DAY STREAK`, left + 13, y, { color: lit ? TEXT : DIM });
    if (m.streakGrew) r.text('+1', right, y, { align: 'right', color: GOLD });
    y += ROW;
    if (m.rankUp) {
      // Blinks: a rank is the rarest thing on this screen.
      const on = Math.floor(this.t * 3) % 2 === 0;
      r.text(`RANK UP: ${m.rankUp}`, w / 2, y, { align: 'center', color: on ? GOLD : TEXT });
      y += ROW;
    }
    if (m.chip) {
      r.sprite(m.chip, w / 2 - 44, y + 9);
      r.text('CHIP EARNED', w / 2 - 30, y + 5, { color: GOLD });
      y += 20;
    }
    if (this.misses > 0) {
      y += 3;
      r.rect(left, y - 2, bw - PAD * 2, 1, BRASS.dark);
      r.text('MISSED', left, y + 1, { color: DIM });
      y += ROW;
      for (let i = 0; i < this.misses; i++) {
        r.text(m.misses[i] as string, left + 8, y, { color: TEXT });
        y += MISS_ROW;
      }
    }
    if (this.vigRows.length > 0) {
      y += 4;
      const pose: VigPose = walked ? 'scold' : passed ? 'nod' : 'idle';
      const frame = walked ? 2 : passed ? Math.floor(this.t / 0.25) % 2 : 0;
      drawVig(r, pose, frame, BOX_X + 26, y + VIG_H - 2);
      r.rect(BOX_X + 4, y + VIG_H - 3, bw - 8, 1, BRASS.dark);
      const typed = typedChars(this.vigChars, this.t - COUNT_TIME);
      if (typed > 0) drawBubble(r, this.vigRows, BOX_X + 52, y + 2, bw - 60, VIG_H - 8, typed);
    }
    for (const it of this.menu.items) {
      drawButton(r, it, LABELS[it.id] ?? it.id, {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        tone: it.id === 'continue' ? 'split' : 'wood',
        t: this.t,
      });
    }
  }
}
