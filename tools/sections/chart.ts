import {
  CELL_COUNT,
  ITEM_COUNT,
  ROW_COUNT,
  ROW_PAIR_FIRST,
  ROW_SOFT_FIRST,
  cellId,
  rowIndex,
} from '../../src/content/book';
import { createRng } from '../../src/engine/rng';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { chartSize, drawChart, windowRows, type ChartOpts } from '../../src/gfx/chart';
import { BURGUNDY, FELT } from '../../src/gfx/palette';
import type { Memory } from '../../src/sim/types';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const PAD = 4;
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);
const ALL = range(0, ROW_COUNT);
const GROUPS: [string, number[]][] = [
  ['hard', range(0, ROW_SOFT_FIRST)],
  ['soft', range(ROW_SOFT_FIRST, ROW_PAIR_FIRST)],
  ['pairs', range(ROW_PAIR_FIRST, ROW_COUNT)],
];

function seededMemory(seed: string): Memory {
  const rng = createRng(seed);
  const zeros = () => new Array<number>(ITEM_COUNT).fill(0);
  const m: Memory = { strength: zeros(), due: zeros(), seen: zeros(), wrong: zeros() };
  // Earlier rows are further along, the way a real save looks part-way through the course.
  for (let i = 0; i < CELL_COUNT; i++) {
    const lead = 5 * (1 - i / CELL_COUNT);
    m.strength[i] = Math.max(0, Math.min(5, Math.round(lead + rng.range(-2, 2))));
  }
  return m;
}

registerGallerySection('Chart', (root, g) => {
  const live: { ctx: CanvasRenderingContext2D; r: CanvasRenderer; bg: string; o: ChartOpts }[] = [];
  const add = (grid: HTMLElement, title: string, o: ChartOpts, bg: string = FELT.dark) => {
    const { w, h } = chartSize(o);
    const c = pixelCanvas(w + PAD * 2, h + PAD * 2, g.zoom, bg);
    const v = { ctx: c.ctx, r: new CanvasRenderer(c.ctx), bg, o };
    drawChart(v.r, PAD, PAD, o);
    grid.append(el('div', { class: 'card' }, el('h3', { text: title }), c.canvas));
    return v;
  };

  const answers = el('div', { class: 'grid' });
  for (const [name, rows] of GROUPS) add(answers, `answers: ${name}`, { rows, mode: 'answers' });
  root.append(el('h3', { text: 'The whole book (18×11 cells)' }), answers);

  const heat = el('div', { class: 'grid' });
  const memory = seededMemory('chart-gallery');
  add(heat, 'strength: seeded memory, 18×10 cells', {
    rows: ALL,
    mode: 'strength',
    memory,
    cellH: 10,
  });
  add(heat, 'strength: no memory', { rows: GROUPS[1]![1], mode: 'strength' });
  root.append(el('h3', { text: 'Heat map' }), heat);

  const panels = el('div', { class: 'grid' });
  const unit = ['H12', 'H13', 'H14', 'H15', 'H16', 'H17'].map(rowIndex);
  const unitOpts: ChartOpts = { rows: unit, mode: 'answers', ring: -1, t: 0 };
  live.push(add(panels, 'unit panel: six rows, ring moves each second', unitOpts, BURGUNDY.dark));
  const bookOpts: ChartOpts = { rows: windowRows(ALL, -1), mode: 'answers', ring: -1, t: 0 };
  live.push(add(panels, 'whole book: windowRows() follows the ring', bookOpts, BURGUNDY.dark));
  add(panels, 'hidden: soft 18–20 not opened yet', {
    rows: GROUPS[1]![1],
    mode: 'answers',
    hidden: ['S18', 'S19', 'S20'].map(rowIndex),
  });
  add(panels, 'ring in strength mode', {
    rows: GROUPS[2]![1],
    mode: 'strength',
    memory,
    ring: cellId(rowIndex('P8'), 8),
  });
  root.append(el('h3', { text: 'In-run panel, hidden rows' }), panels);

  const stepRng = createRng('chart-gallery-steps');
  let step = -1;
  g.animate((_dt, t) => {
    const now = Math.floor(t);
    if (now !== step) {
      step = now;
      unitOpts.ring = cellId(unit[step % unit.length] as number, (step * 3) % 10);
      const row = stepRng.int(0, ROW_COUNT - 1);
      bookOpts.rows = windowRows(ALL, row);
      bookOpts.ring = cellId(row, stepRng.int(0, 9));
    }
    for (const v of live) {
      v.o.t = t;
      v.ctx.fillStyle = v.bg;
      v.ctx.fillRect(0, 0, v.ctx.canvas.width, v.ctx.canvas.height);
      drawChart(v.r, PAD, PAD, v.o);
    }
  });
});
