import { CELL_COUNT, itemName } from '../content/book';
import { STRENGTH_NAMES } from '../content/srs';
import { RANKS, rankIndex, type Rank } from '../content/xp';
import { flags } from '../debug/flags';
import { strengthHistogram } from '../game/srs';
import { FELT, STRENGTH_TINTS } from '../gfx/palette';
import type { Renderer, TextOpts } from '../gfx/renderer';
import { drawBar } from '../gfx/ui';
import { accuracy, checkAccuracy, currentStreak, dayNumber, getSave, type SaveData } from '../meta';
import type { Memory } from '../sim/types';
import {
  BANDS_BRASS,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  formatScore,
  GOLD,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { flow } from './flow';

export interface RankProgress {
  /** Index into `RANKS`. */
  index: number;
  name: string;
  /** The next rank's name; null at the top. */
  next: string | null;
  /** XP earned since this rank began. */
  into: number;
  /** XP from this rank to the next; 0 at the top. */
  span: number;
  /** 0..1 of the way to the next rank; 1 at the top. */
  frac: number;
}

export function rankProgress(xp: number): RankProgress {
  const index = rankIndex(xp);
  const rank = RANKS[index] as Rank;
  const next = RANKS[index + 1];
  const into = Math.max(0, xp - rank.xp);
  if (!next) return { index, name: rank.name, next: null, into, span: 0, frac: 1 };
  const span = next.xp - rank.xp;
  return { index, name: rank.name, next: next.name, into, span, frac: into / span };
}

/**
 * Up to `n` items the player has got wrong, most wrong first; ties go to the lower
 * strength, then the lower item id. Items never missed are left out.
 */
export function weakest(memory: Readonly<Memory>, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < memory.wrong.length; i++) if ((memory.wrong[i] ?? 0) > 0) out.push(i);
  out.sort(
    (a, b) =>
      (memory.wrong[b] as number) - (memory.wrong[a] as number) ||
      (memory.strength[a] ?? 0) - (memory.strength[b] ?? 0) ||
      a - b,
  );
  return out.slice(0, Math.max(0, n));
}

/** A 0..1 share as a whole percentage: "81%". */
export function percent(share: number): string {
  return `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
}

const WEAKEST_MAX = 5;
const PANEL_X = 12;
const PAD_X = 10;
const ROW = 11;
const RANK_H = 42;
const NUMBERS = 6;
const NUMBERS_H = NUMBERS * ROW + 9;
const STRENGTH_H = STRENGTH_NAMES.length * ROW + 9;
const WEAKEST_H = (WEAKEST_MAX + 1) * ROW + 10;
const PANELS_H = RANK_H + NUMBERS_H + STRENGTH_H + WEAKEST_H;
const BAR_X = 108;
const BTN_W = 132;
const BTN_H = 24;

// Reused for every label: draw() runs each frame.
const textOpts: TextOpts = {};

function label(
  r: Renderer,
  str: string,
  x: number,
  y: number,
  color: string,
  align: TextOpts['align'] = 'left',
  font: TextOpts['font'] = 'ui',
): void {
  textOpts.color = color;
  textOpts.align = align;
  textOpts.font = font;
  textOpts.shadow = true;
  r.text(str, x, y, textOpts);
}

/** The numbers: rank, streak, accuracy, cells by strength and the cells missed most. */
export class StatsScene extends MenuScene {
  private readonly rank: RankProgress;
  private readonly xpText: string;
  private readonly rankNote: string;
  private readonly numbers: readonly (readonly [string, string])[];
  private readonly histogram: readonly number[];
  private readonly histogramText: readonly string[];
  private readonly weakNames: readonly string[];
  private readonly weakCounts: readonly string[];
  private titleY = 0;
  private rankY = 0;
  private numbersY = 0;
  private strengthY = 0;
  private weakestY = 0;

  /** `save` and `today` are for the gallery; the game reads the live save and clock. */
  constructor(save: Readonly<SaveData> = getSave(), today: number = dayNumber() + flags.day) {
    super();
    const p = save.progress;
    this.rank = rankProgress(p.xp);
    this.xpText = `${formatScore(p.xp)} XP`;
    this.rankNote =
      this.rank.next === null
        ? 'TOP RANK'
        : `${formatScore(this.rank.span - this.rank.into)} XP TO ${this.rank.next}`;
    this.numbers = [
      ['STREAK', String(currentStreak(save, today))],
      ['BEST STREAK', String(save.streak.best)],
      ['LESSONS', String(save.stats.lessons)],
      ['ACCURACY', save.stats.decisions > 0 ? percent(accuracy(save)) : '-'],
      ['COUNT CHECKS', save.stats.checks > 0 ? percent(checkAccuracy(save)) : '-'],
      ['FLOOR BEST', String(p.floorBest)],
    ];
    this.histogram = strengthHistogram(save.memory);
    this.histogramText = this.histogram.map(String);
    const weak = weakest(save.memory, WEAKEST_MAX);
    this.weakNames = weak.map(itemName);
    this.weakCounts = weak.map((i) => `×${save.memory.wrong[i]}`);
  }

  protected layout(w: number, h: number): void {
    const backY = h - 40;
    this.titleY = 14;
    // Extra height on a tall buffer only widens the gaps between the panels.
    const top = 36;
    const gap = Math.max(2, Math.min(12, Math.floor((backY - 4 - top - PANELS_H) / 4)));
    this.rankY = top + gap;
    this.numbersY = this.rankY + RANK_H + gap;
    this.strengthY = this.numbersY + NUMBERS_H + gap;
    this.weakestY = this.strengthY + STRENGTH_H + gap;
    this.menu.setItems([this.button('back', (w - BTN_W) / 2, backY, BTN_W, BTN_H)]);
  }

  protected activate(_it: MenuItem): void {
    sfx('ui_back');
    this.later(() => flow.title());
  }

  protected override back(): void {
    this.later(() => flow.title());
  }

  protected draw(r: Renderer): void {
    const w = r.width - PANEL_X * 2;
    const left = PANEL_X + PAD_X;
    const right = r.width - PANEL_X - PAD_X;
    drawBigText(r, 'STATS', r.width / 2, this.titleY, 2, BANDS_BRASS);

    let y = this.rankY;
    drawPanel(r, PANEL_X, y, w, RANK_H);
    label(r, this.rank.name, left, y + 7, GOLD);
    label(r, this.xpText, right, y + 7, TEXT, 'right');
    drawBar(r, left, y + 19, right - left, 6, this.rank.frac, 1);
    label(r, this.rankNote, right, y + 29, DIM, 'right', 'small');

    y = this.numbersY;
    drawPanel(r, PANEL_X, y, w, NUMBERS_H);
    for (let i = 0; i < this.numbers.length; i++) {
      const row = this.numbers[i] as readonly [string, string];
      label(r, row[0], left, y + 6 + i * ROW, DIM);
      label(r, row[1], right, y + 6 + i * ROW, TEXT, 'right');
    }

    y = this.strengthY;
    drawPanel(r, PANEL_X, y, w, STRENGTH_H);
    const barW = right - BAR_X;
    for (let s = 0; s < STRENGTH_NAMES.length; s++) {
      const ry = y + 6 + s * ROW;
      const n = this.histogram[s] ?? 0;
      label(r, STRENGTH_NAMES[s] as string, left, ry, DIM);
      label(r, this.histogramText[s] as string, BAR_X - 5, ry, TEXT, 'right');
      r.rect(BAR_X, ry + 1, barW, 5, FELT.outline);
      // Any cell at all shows at least a sliver.
      const fill = n > 0 ? Math.max(1, Math.round((barW * n) / CELL_COUNT)) : 0;
      if (fill > 0) r.rect(BAR_X, ry + 1, fill, 5, STRENGTH_TINTS[s] as string);
    }

    y = this.weakestY;
    drawPanel(r, PANEL_X, y, w, WEAKEST_H);
    label(r, 'WEAKEST', left, y + 6, GOLD);
    if (this.weakNames.length === 0) label(r, 'NOTHING YET', left, y + 6 + ROW, DIM);
    for (let i = 0; i < this.weakNames.length; i++) {
      const ry = y + 6 + (i + 1) * ROW;
      label(r, this.weakNames[i] as string, left, ry, TEXT);
      label(r, this.weakCounts[i] as string, right, ry, TEXT, 'right');
    }

    const back = this.menu.items[0];
    if (back) {
      drawButton(r, back, 'BACK', {
        focused: this.focused(back.id),
        pressed: this.pressed(back.id),
        t: this.t,
      });
    }
  }
}
