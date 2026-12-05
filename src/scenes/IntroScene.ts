// The intro: Vig explains the game, basic strategy, the book and the course, a page at a
// time. A new player gets it from PLAY; anyone can reread it from the title.
import { playSong } from '../audio';
import { itemName } from '../content/book';
import { UNITS } from '../content/course';
import {
  INTRO_BODY_WIDTH,
  INTRO_EXAMPLE,
  INTRO_LESSONS,
  INTRO_PLAYS,
  introExample,
  introPages,
  type IntroPage,
} from '../content/intro';
import { SRS, STRENGTH_NAMES } from '../content/srs';
import { ACTION_PAST, ACTION_VERB, wrapLine } from '../content/vig';
import { drawBubble, drawVig, lineLength, typedChars, type VigPose } from '../game/vig';
import { drawCard, drawCardBack } from '../gfx/cards';
import { chartSize, drawChart, type ChartOpts } from '../gfx/chart';
import { ACTION_RAMPS, ALERT, BRASS, FELT, INK, SHADE, STRENGTH_TINTS, WOOD } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { markIntroSeen } from '../meta';
import type { Action } from '../sim/types';
import {
  BANDS_BRASS,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  GOLD,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { flow } from './flow';

export interface IntroData {
  /** Where the last page (and SKIP) leads. Default: the course. */
  then?: 'course' | 'title';
  /** Open on this page (the gallery). */
  page?: number;
}

const VIG_X = 28;
const BUBBLE_X = 54;
const BUBBLE_W = 180;
const BUBBLE_H = 46;
const PANEL_X = 6;
const PANEL_W = 228;
const PAD = 10;
/** Inner width of the panel: what a figure has to draw in. */
const FIG_W = PANEL_W - PAD * 2;
const FIG_H = 106;
const ROW_H = 9;
const BUTTON_W = 84;
const BUTTON_H = 26;
/** Vig starts each page's line a beat after it turns. */
const SPEAK_AT = 0.15;
const BLINK_EVERY = 3.7;
const BLINK_TIME = 0.12;

const POSES: Readonly<Partial<Record<IntroPage['figure'], VigPose>>> = {
  chart: 'point',
  graded: 'scold',
};

/** Body paragraphs as rows, with one empty row between paragraphs. */
export function bodyRows(body: readonly string[]): string[] {
  const rows: string[] = [];
  body.forEach((p, i) => {
    if (i > 0) rows.push('');
    rows.push(...wrapLine(p, INTRO_BODY_WIDTH));
  });
  return rows;
}

/** A legal play that is not the book's, for the "wrong play" picture. */
function wrongPlay(right: Action): Action {
  return right === 'stand' ? 'hit' : 'stand';
}

function daysLabel(days: number): string {
  if (days <= 0) return 'TODAY';
  return days === 1 ? '1 DAY' : `${days} DAYS`;
}

export class IntroScene extends MenuScene {
  private readonly pages = introPages();
  private readonly example = introExample();
  private readonly says = this.pages.map((p) => wrapLine(p.says));
  private readonly bodies = this.pages.map((p) => bodyRows(p.body));
  private readonly playRows = INTRO_PLAYS.map((p) => wrapLine(p.text, 22));
  private readonly lessonRows = INTRO_LESSONS.map((l) => wrapLine(l.text, 24));
  private readonly chart: ChartOpts = {
    rows: UNITS[0]?.rows ?? [],
    mode: 'answers',
    ring: this.example.cell,
    cellW: 16,
    t: 0,
  };
  private readonly box: MenuItem = { id: '', x: 0, y: 0, w: 0, h: 0 };
  private then: 'course' | 'title' = 'course';
  private page = 0;
  /** When the current page was turned to, on the scene clock. */
  private turnedAt = 0;
  private leaving = false;
  private counterY = 0;
  private panelY = 0;
  private panelH = 0;

  override enter(data?: unknown): void {
    const d = (data as IntroData | undefined) ?? {};
    this.then = d.then ?? 'course';
    this.page = Math.min(this.pages.length - 1, Math.max(0, Math.floor(d.page ?? 0)));
    playSong('theme');
  }

  /** The page on screen, 0-based (dev hooks, e2e). */
  pageIndex(): number {
    return this.page;
  }

  protected layout(w: number, h: number): void {
    const extra = h - 400;
    this.counterY = 88 + Math.round(extra * 0.15);
    this.panelY = this.counterY + 10;
    const by = h - 10 - BUTTON_H;
    this.panelH = by - 8 - this.panelY;
    this.menu.setItems(
      [
        this.button('back', 8, by, BUTTON_W, BUTTON_H),
        this.button('next', w - 8 - BUTTON_W, by, BUTTON_W, BUTTON_H),
      ],
      this.menu.focused?.id ?? 'next',
    );
  }

  private turn(to: number): void {
    this.page = to;
    this.turnedAt = this.t;
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    markIntroSeen();
    this.later(() => (this.then === 'title' ? flow.title() : flow.course()));
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'next') {
      sfx('ui_confirm');
      if (this.page >= this.pages.length - 1) this.leave();
      else this.turn(this.page + 1);
      return;
    }
    this.back();
  }

  /** BACK a page; on the first page it is SKIP. */
  protected override back(): void {
    if (this.leaving) return;
    sfx('ui_back');
    if (this.page > 0) this.turn(this.page - 1);
    else this.leave();
  }

  private felt(r: Renderer, x: number, y: number): void {
    r.rect(x, y, FIG_W, FIG_H, SHADE);
    r.rect(x + 1, y + 1, FIG_W - 2, FIG_H - 2, FELT.base);
    r.rect(x + 1, y + 1, FIG_W - 2, 1, FELT.light);
  }

  private playButton(r: Renderer, x: number, y: number, w: number, h: number, a: Action): void {
    const b = this.box;
    b.x = x;
    b.y = y;
    b.w = w;
    b.h = h;
    drawButton(r, b, ACTION_VERB[a], { focused: false, t: this.t, tone: a });
  }

  private playerCards(r: Renderer, x: number, y: number): void {
    INTRO_EXAMPLE.player.forEach((c, i) => drawCard(r, c, x + i * 16, y + i * 3));
  }

  private figTable(r: Renderer, x: number, y: number): void {
    this.felt(r, x, y);
    const cx = x + FIG_W / 2;
    r.text('DEALER', x + 10, y + 20, { color: DIM });
    drawCard(r, INTRO_EXAMPLE.dealerUp, cx - 13, y + 24);
    drawCardBack(r, cx + 13, y + 24);
    r.text('YOU', x + 10, y + 72, { color: DIM });
    this.playerCards(r, cx - 8, y + 76);
    r.text(String(this.example.total), cx + 46, y + 72, { align: 'center', color: GOLD });
  }

  private figPlays(r: Renderer, x: number, y: number): void {
    INTRO_PLAYS.forEach((p, i) => {
      const by = y + 1 + i * 26;
      this.playButton(r, x, by, 64, 22, p.action);
      const rows = this.playRows[i] ?? [];
      const ty = by + 11 - Math.floor((rows.length * ROW_H) / 2);
      rows.forEach((row, j) => r.text(row, x + 72, ty + j * ROW_H, { color: TEXT }));
    });
  }

  private figExample(r: Renderer, x: number, y: number): void {
    this.felt(r, x, y);
    r.text('YOU', x + 34, y + 16, { align: 'center', color: DIM });
    this.playerCards(r, x + 26, y + 50);
    r.text('VS', x + 72, y + 46, { align: 'center', color: TEXT });
    r.text('DEALER', x + 104, y + 16, { align: 'center', color: DIM });
    drawCard(r, INTRO_EXAMPLE.dealerUp, x + 104, y + 50);
    r.text('THE PLAY', x + 166, y + 16, { align: 'center', color: DIM });
    this.playButton(r, x + 133, y + 37, 66, 26, this.example.action);
    r.text(itemName(this.example.cell), x + FIG_W / 2, y + 84, { align: 'center', color: GOLD });
  }

  private figChart(r: Renderer, x: number, y: number): void {
    this.chart.t = this.t;
    const size = chartSize(this.chart);
    drawChart(r, x + Math.floor((FIG_W - size.w) / 2), y + 1, this.chart);
    // The key: the same four colours as the buttons.
    INTRO_PLAYS.forEach((p, i) => {
      const kx = x + i * 52;
      const ramp = ACTION_RAMPS[p.action as keyof typeof ACTION_RAMPS];
      r.rect(kx, y + 90, 9, 9, INK);
      r.rect(kx + 1, y + 91, 7, 7, ramp.base);
      r.text(p.label, kx + 12, y + 91, { color: TEXT });
    });
  }

  private figGraded(r: Renderer, x: number, y: number): void {
    this.felt(r, x, y);
    const right = this.example.action;
    this.playerCards(r, x + 44, y + 38);
    r.sprite('stamp_wrong', x + 52, y + 50);
    r.text(`YOU ${ACTION_PAST[wrongPlay(right)]}`, x + 52, y + 76, {
      align: 'center',
      color: ALERT.light,
    });
    r.text('THE BOOK SAYS', x + 156, y + 20, { align: 'center', color: DIM });
    this.playButton(r, x + 123, y + 33, 66, 26, right);
    r.text(itemName(this.example.cell), x + 156, y + 76, {
      align: 'center',
      font: 'small',
      color: GOLD,
    });
  }

  private figPlan(r: Renderer, x: number, y: number): void {
    const b = this.box;
    INTRO_LESSONS.forEach((l, i) => {
      b.x = x;
      b.y = y + 4 + i * 34;
      b.w = 56;
      b.h = 24;
      drawButton(r, b, l.label, { focused: false, t: this.t, tone: 'hit' });
      const rows = this.lessonRows[i] ?? [];
      const ty = b.y + 12 - Math.floor((rows.length * ROW_H) / 2);
      rows.forEach((row, j) => r.text(row, x + 64, ty + j * ROW_H, { color: TEXT }));
    });
  }

  private figMemory(r: Renderer, x: number, y: number): void {
    r.text('HOW WELL YOU KNOW A SQUARE', x + FIG_W / 2, y + 2, { align: 'center', color: DIM });
    const pitch = 34;
    for (let i = 0; i < STRENGTH_TINTS.length; i++) {
      const cx = x + 2 + i * pitch;
      r.rect(cx, y + 16, 30, 18, INK);
      r.rect(cx + 1, y + 17, 28, 16, STRENGTH_TINTS[i] as string);
      if (i === SRS.maxStrength) r.rect(cx + 1, y + 17, 28, 1, BRASS.hot);
      // Neighbouring names are wider than a square: every other one sits a row lower.
      r.text(STRENGTH_NAMES[i] ?? '', cx + 15, y + 38 + (i % 2) * 8, {
        align: 'center',
        font: 'small',
        color: TEXT,
      });
      if (i >= 2) {
        r.text(daysLabel(SRS.intervalDays[i] ?? 0), cx + 15, y + 72, {
          align: 'center',
          font: 'small',
          color: GOLD,
        });
      }
    }
    r.text('COMES BACK IN', x + 2, y + 62, { font: 'small', color: DIM });
    r.text(`A WRONG PLAY: BACK TO ${STRENGTH_NAMES[1] ?? ''}`, x + FIG_W / 2, y + 90, {
      align: 'center',
      color: ALERT.light,
    });
  }

  private figure(r: Renderer, page: IntroPage, x: number, y: number): void {
    switch (page.figure) {
      case 'table':
        return this.figTable(r, x, y);
      case 'plays':
        return this.figPlays(r, x, y);
      case 'example':
        return this.figExample(r, x, y);
      case 'chart':
        return this.figChart(r, x, y);
      case 'graded':
        return this.figGraded(r, x, y);
      case 'plan':
        return this.figPlan(r, x, y);
      case 'memory':
        return this.figMemory(r, x, y);
    }
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    const page = this.pages[this.page] as IntroPage;
    drawBigText(r, page.title, w / 2, 13, 2, BANDS_BRASS);

    const cy = this.counterY;
    const blink = this.t % BLINK_EVERY > BLINK_EVERY - BLINK_TIME ? 1 : 0;
    const pose = POSES[page.figure] ?? 'idle';
    drawVig(r, pose, pose === 'idle' ? blink : 0, VIG_X, cy);
    r.rect(6, cy - 1, w - 12, 4, WOOD.base);
    r.rect(6, cy - 1, w - 12, 1, WOOD.light);
    r.rect(6, cy + 2, w - 12, 1, WOOD.dark);
    r.rect(6, cy + 3, w - 12, 1, BRASS.base);
    r.rect(6, cy + 4, w - 12, 1, SHADE);
    const rows = this.says[this.page] ?? [];
    const typed = typedChars(lineLength(rows), this.t - this.turnedAt - SPEAK_AT);
    if (typed > 0) drawBubble(r, rows, BUBBLE_X, cy - 6 - BUBBLE_H, BUBBLE_W, BUBBLE_H, typed);

    drawPanel(r, PANEL_X, this.panelY, PANEL_W, this.panelH);
    const fx = PANEL_X + PAD;
    const fy = this.panelY + 8;
    this.figure(r, page, fx, fy);
    const body = this.bodies[this.page] ?? [];
    // Spare height on a tall screen goes above the text, not under it.
    const spare = this.panelH - 8 - FIG_H - 8 - body.length * ROW_H;
    const ty = fy + FIG_H + Math.max(6, Math.floor(spare / 2));
    body.forEach((row, i) => {
      if (row.length > 0) r.text(row, fx, ty + i * ROW_H, { color: TEXT });
    });

    const last = this.page >= this.pages.length - 1;
    for (const it of this.menu.items) {
      const next = it.id === 'next';
      const text = next
        ? last
          ? this.then === 'title'
            ? 'DONE'
            : "LET'S PLAY"
          : 'NEXT'
        : this.page === 0
          ? 'SKIP'
          : 'BACK';
      drawButton(r, it, text, {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        tone: next ? 'split' : 'wood',
        t: this.t,
      });
    }
    // Page dots between the buttons.
    const n = this.pages.length;
    const by = (this.menu.items[0]?.y ?? 0) + BUTTON_H / 2 - 1;
    const x0 = Math.round(w / 2 - (n * 7 - 4) / 2);
    for (let i = 0; i < n; i++) {
      r.rect(
        x0 + i * 7,
        by,
        3,
        3,
        i === this.page ? BRASS.light : i < this.page ? BRASS.dark : INK,
      );
    }
  }
}
