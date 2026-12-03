import { BOOK_ROWS, CELL_COUNT, COL_COUNT, ITEM_COUNT, type BookRow } from '../content/book';
import { UNITS } from '../content/course';
import { STRENGTH_NAMES } from '../content/srs';
import { masteredCount } from '../game/srs';
import { chartSize, drawChart, type ChartOpts } from '../gfx/chart';
import { ACTION_RAMPS, BRASS, CROW, STRENGTH_TINTS } from '../gfx/palette';
import type { Renderer, TextOpts } from '../gfx/renderer';
import { drawBar } from '../gfx/ui';
import { getSave, type SaveData } from '../meta';
import type { Memory } from '../sim/types';
import {
  BANDS_BRASS,
  DIM,
  drawBigText,
  drawButton,
  GOLD,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { flow } from './flow';

export type BookTab = 'hard' | 'soft' | 'pairs';
export type BookMode = 'strength' | 'answers';

export const BOOK_TABS: readonly BookTab[] = ['hard', 'soft', 'pairs'];

const TAB_OF_GROUP: Readonly<Record<BookRow['group'], BookTab>> = {
  hard: 'hard',
  soft: 'soft',
  pair: 'pairs',
};

function rowsOfTab(tab: BookTab): number[] {
  const out: number[] = [];
  BOOK_ROWS.forEach((row, i) => {
    if (TAB_OF_GROUP[row.group] === tab) out.push(i);
  });
  return out;
}

/** The chart rows each tab shows, top to bottom. Together: every row once. */
export const TAB_ROWS: Readonly<Record<BookTab, readonly number[]>> = {
  hard: rowsOfTab('hard'),
  soft: rowsOfTab('soft'),
  pairs: rowsOfTab('pairs'),
};

/**
 * Rows whose answers the player has not been shown yet: a row opens when the open lesson
 * (the first lesson) of a unit that teaches it is finished. Ascending.
 */
export function hiddenRows(save: Readonly<SaveData>): number[] {
  const shown = new Set<number>();
  for (const u of UNITS) {
    const first = u.lessons[0];
    if (first === undefined || !save.progress.lessons.includes(first)) continue;
    for (const row of u.rows) shown.add(row);
  }
  const out: number[] = [];
  for (let row = 0; row < BOOK_ROWS.length; row++) if (!shown.has(row)) out.push(row);
  return out;
}

/** Seconds the heat map takes to sweep in when the screen opens. */
export const WAVE_TIME = 0.6;

/**
 * Whether the opening wave has reached a cell: it runs along the diagonals from the top
 * left (line 0, col 0) and has covered everything at `k` = 1. `lines` is the chart's row count.
 */
export function waveReached(line: number, col: number, lines: number, k: number): boolean {
  return k * (lines + COL_COUNT - 1) > line + col;
}

const TAB_LABELS: Readonly<Record<BookTab, string>> = {
  hard: 'HARD',
  soft: 'SOFT',
  pairs: 'PAIRS',
};
const MODE_LABELS: Readonly<Record<BookMode, string>> = {
  strength: 'STRENGTH',
  answers: 'ANSWERS',
};
const ACTION_LEGEND: readonly (readonly [string, string, string])[] = [
  ['HIT', ACTION_RAMPS.hit.base, ACTION_RAMPS.hit.light],
  ['STAND', ACTION_RAMPS.stand.base, ACTION_RAMPS.stand.light],
  ['DOUBLE', ACTION_RAMPS.double.base, ACTION_RAMPS.double.light],
  ['SPLIT', ACTION_RAMPS.split.base, ACTION_RAMPS.split.light],
];

const TAB_W = 68;
const TAB_H = 22;
const TAB_GAP = 9;
const CELL_H = 10;
const SWATCH = 7;
const LEGEND_COL = 74;
const LEGEND_ROW = 10;
const BAR_W = 160;
const BTN_W = 160;
const BTN_H = 24;
/** The tallest tab's chart: the legend sits under this so it doesn't jump between tabs. */
const CHART_H = chartSize({ rows: TAB_ROWS.hard, mode: 'strength', cellH: CELL_H }).h;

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

function swatch(r: Renderer, x: number, y: number, fill: string, edge: string | null): void {
  r.rect(x, y, SWATCH, SWATCH, fill);
  if (edge !== null) r.rect(x, y, SWATCH, 1, edge);
}

/** The whole chart: a heat map of what the player knows, or the answers they have been taught. */
export class BookScene extends MenuScene {
  private readonly memory: Memory;
  private readonly hidden: readonly number[];
  private readonly footer: string;
  private readonly mastered: number;
  private tab: BookTab = 'hard';
  /** The open tab has a row still shut. */
  private pageHidden = false;
  private mode: BookMode;
  // The opening wave: the real strengths are copied in here as it passes.
  private readonly waveMemory: Memory;
  private waving: boolean;
  private readonly chart: ChartOpts;
  private titleY = 0;
  private chartX = 0;
  private chartY = 0;
  private legendY = 0;
  private footerY = 0;

  /** The arguments are for the gallery; the game reads the live save and opens on the heat map. */
  constructor(save: Readonly<SaveData> = getSave(), mode: BookMode = 'strength') {
    super();
    this.mode = mode;
    // The wave belongs to the heat map: opened on the answers, the screen skips it.
    this.waving = mode === 'strength';
    this.memory = save.memory;
    this.hidden = hiddenRows(save);
    this.mastered = masteredCount(save.memory);
    this.footer = `MASTERED ${this.mastered} / ${CELL_COUNT}`;
    const zeros = (): number[] => new Array<number>(ITEM_COUNT).fill(0);
    this.waveMemory = { strength: zeros(), due: zeros(), seen: zeros(), wrong: zeros() };
    this.chart = {
      rows: TAB_ROWS[this.tab],
      mode: this.mode,
      memory: this.waving ? this.waveMemory : this.memory,
      hidden: this.hidden,
      cellH: CELL_H,
    };
    this.setTab(this.tab);
  }

  protected layout(w: number, h: number): void {
    // Extra height on a tall buffer only loosens the spacing.
    const slack = Math.max(0, h - 400);
    const s = (k: number): number => Math.round(slack * k);
    this.titleY = 14 + s(0.1);
    const tabY = 40 + s(0.2);
    this.chartX = Math.round((w - chartSize(this.chart).w) / 2);
    this.chartY = tabY + TAB_H + 10 + s(0.1);
    this.legendY = this.chartY + CHART_H + 9 + s(0.1);
    this.footerY = this.legendY + LEGEND_ROW * 2 + 9 + s(0.1);
    const backY = h - 44;
    const modeY = Math.round((this.footerY + 20 + backY - BTN_H) / 2);
    const tabX = Math.round((w - (TAB_W * 3 + TAB_GAP * 2)) / 2) + 1;
    const items = BOOK_TABS.map((t, i) =>
      this.button(`tab-${t}`, tabX + i * (TAB_W + TAB_GAP), tabY, TAB_W, TAB_H),
    );
    const mode = this.button('mode', (w - BTN_W) / 2, modeY, BTN_W, BTN_H);
    mode.adjustable = true;
    items.push(mode, this.button('back', (w - BTN_W) / 2, backY, BTN_W, BTN_H));
    this.menu.setItems(items);
  }

  protected activate(it: MenuItem): void {
    if (it.id === 'back') {
      sfx('ui_back');
      this.later(() => flow.title());
      return;
    }
    sfx('ui_confirm');
    if (it.id === 'mode') this.toggleMode();
    else this.setTab(it.id.slice(4) as BookTab);
  }

  protected override adjust(_it: MenuItem, _dx: number): void {
    sfx('ui_move');
    this.toggleMode();
  }

  /** Left and right turn the page from anywhere but the view toggle, which they flip. */
  protected override nav(dx: number, dy: number): void {
    if (dx === 0 || this.focused('mode')) {
      super.nav(dx, dy);
      return;
    }
    const n = BOOK_TABS.length;
    const next = BOOK_TABS[(BOOK_TABS.indexOf(this.tab) + dx + n) % n] as BookTab;
    const onTab = this.menu.focused?.id.startsWith('tab-') === true;
    this.setTab(next);
    if (onTab) this.menu.focusId(`tab-${next}`);
    sfx('ui_move');
  }

  protected override back(): void {
    this.later(() => flow.title());
  }

  private setTab(tab: BookTab): void {
    this.tab = tab;
    this.chart.rows = TAB_ROWS[tab];
    this.pageHidden = TAB_ROWS[tab].some((row) => this.hidden.includes(row));
  }

  private toggleMode(): void {
    this.mode = this.mode === 'strength' ? 'answers' : 'strength';
    this.chart.mode = this.mode;
  }

  protected override tick(): void {
    if (!this.waving) return;
    if (this.t >= WAVE_TIME) {
      this.waving = false;
      this.chart.memory = this.memory;
      return;
    }
    const k = this.t / WAVE_TIME;
    const rows = this.chart.rows;
    const from = this.memory.strength;
    const to = this.waveMemory.strength;
    for (let line = 0; line < rows.length; line++) {
      const first = (rows[line] as number) * COL_COUNT;
      for (let col = 0; col < COL_COUNT; col++) {
        to[first + col] = waveReached(line, col, rows.length, k) ? (from[first + col] ?? 0) : 0;
      }
    }
  }

  protected draw(r: Renderer): void {
    const cx = r.width / 2;
    drawBigText(r, 'THE BOOK', cx, this.titleY, 2, BANDS_BRASS);
    for (const it of this.menu.items) {
      const focused = this.focused(it.id);
      const pressed = this.pressed(it.id);
      if (it.id === 'mode') {
        drawButton(r, it, 'VIEW', { focused, pressed, t: this.t, value: MODE_LABELS[this.mode] });
      } else if (it.id === 'back') {
        drawButton(r, it, 'BACK', { focused, pressed, t: this.t });
      } else {
        const tab = it.id.slice(4) as BookTab;
        // The open tab is the brass one.
        const tone = tab === this.tab ? 'split' : 'wood';
        drawButton(r, it, TAB_LABELS[tab], { focused, pressed, t: this.t, tone });
      }
    }

    drawChart(r, this.chartX, this.chartY, this.chart);
    if (this.mode === 'strength') this.drawStrengthLegend(r);
    else this.drawAnswerLegend(r);

    label(r, this.footer, cx, this.footerY, this.mastered >= CELL_COUNT ? GOLD : TEXT, 'center');
    drawBar(r, Math.round(cx - BAR_W / 2), this.footerY + 11, BAR_W, 4, this.mastered, CELL_COUNT);
  }

  private drawStrengthLegend(r: Renderer): void {
    const x0 = Math.round((r.width - LEGEND_COL * 3) / 2) + 6;
    for (let s = 0; s < STRENGTH_NAMES.length; s++) {
      const x = x0 + (s % 3) * LEGEND_COL;
      const y = this.legendY + Math.floor(s / 3) * LEGEND_ROW;
      const top = s === STRENGTH_NAMES.length - 1 ? BRASS.hot : null;
      swatch(r, x, y, STRENGTH_TINTS[s] as string, top);
      label(r, STRENGTH_NAMES[s] as string, x + SWATCH + 3, y + 1, TEXT, 'left', 'small');
    }
  }

  private drawAnswerLegend(r: Renderer): void {
    const col = 54;
    const x0 = Math.round((r.width - col * ACTION_LEGEND.length) / 2) + 6;
    for (let i = 0; i < ACTION_LEGEND.length; i++) {
      const a = ACTION_LEGEND[i] as (typeof ACTION_LEGEND)[number];
      const x = x0 + i * col;
      swatch(r, x, this.legendY, a[1], a[2]);
      label(r, a[0], x + SWATCH + 3, this.legendY + 1, TEXT, 'left', 'small');
    }
    // Only where this page has a row still shut.
    if (!this.pageHidden) return;
    const y = this.legendY + LEGEND_ROW;
    swatch(r, x0, y, CROW.base, CROW.light);
    label(r, '? NOT TAUGHT YET', x0 + SWATCH + 3, y + 1, DIM, 'left', 'small');
  }
}
