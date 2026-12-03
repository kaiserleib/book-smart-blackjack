import { fillLine, VIG_LINES, wrapLine } from '../../src/content/vig';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { BRASS, BURGUNDY, CREAM, FELT, INK, WOOD } from '../../src/gfx/palette';
import { getCompiled } from '../../src/gfx/spriteCache';
import type { VigMood } from '../../src/sim/types';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const POSES = ['vig_idle', 'vig_deal', 'vig_scold', 'vig_nod', 'vig_point', 'vig_shrug'];
/** Seconds per frame: slow enough to read each one. */
const FRAME_TIME = 0.6;

const W = 40;
const H = 48;
const PAD = 6;
/** Felt below the counter line, so the cut-off body has something to stand behind. */
const COUNTER = 8;

const BOX_W = 180;
const BOX_H = 46;
const TEXT_X = 5;
const TEXT_Y = 5;
const LINE_H = 9;

// The longest value each placeholder can take, so overflow shows at its worst.
const FILLS = {
  hand: 'HARD 17 OR MORE',
  up: '10',
  did: 'TOOK INSURANCE',
  should: 'TAKE INSURANCE',
  n: '-12',
};

function drawCounter(r: CanvasRenderer, w: number, y: number): void {
  r.rect(0, y, w, 1, BRASS.base);
  r.rect(0, y + 1, w, COUNTER - 1, WOOD.base);
  r.rect(0, y + COUNTER - 1, w, 1, WOOD.dark);
}

registerGallerySection(
  'Vig',
  (root, g) => {
    root.append(
      el('p', {
        class: 'label',
        text: 'Every pose at 1× and 3× on felt, behind a stand-in counter (the sprite ends at the counter line). Then every line, placeholders filled with their longest values, wrapped at 29 characters in a 180×46 box.',
      }),
    );

    const poses = el('div', { class: 'grid' });
    for (const id of POSES) {
      const c = getCompiled(id);
      if (!c) continue;
      const cw = W + PAD * 2;
      const ch = H + PAD + COUNTER;
      const card = el('div', { class: 'card' });
      card.append(el('h3', { text: `${id}  ${c.w}×${c.h}  ${c.frames}f` }));
      const row = el('div', { class: 'row' });
      for (const scale of [1, 3]) {
        const { canvas, ctx } = pixelCanvas(cw, ch, g.zoom * scale);
        const r = new CanvasRenderer(ctx);
        g.animate((_dt, t) => {
          r.rect(0, 0, cw, ch, FELT.dark);
          r.sprite(id, cw / 2, PAD + H, { frame: Math.floor(t / FRAME_TIME) % c.frames });
          drawCounter(r, cw, PAD + H);
        });
        row.append(canvas);
      }
      card.append(row);
      poses.append(card);
    }
    root.append(poses);

    for (const mood of Object.keys(VIG_LINES) as VigMood[]) {
      const lines = VIG_LINES[mood];
      root.append(el('h3', { text: `${mood}  (${lines.length})` }));
      const grid = el('div', { class: 'grid' });
      for (const line of lines) {
        const rows = wrapLine(fillLine(line, FILLS));
        const { canvas, ctx } = pixelCanvas(BOX_W, BOX_H, g.zoom);
        const r = new CanvasRenderer(ctx);
        r.rect(0, 0, BOX_W, BOX_H, BURGUNDY.outline);
        r.rect(1, 1, BOX_W - 2, BOX_H - 2, CREAM.base);
        rows.forEach((s, i) =>
          r.text(s, TEXT_X, TEXT_Y + i * LINE_H, { color: INK, shadow: false }),
        );
        canvas.title = line;
        grid.append(canvas);
      }
      root.append(grid);
    }
  },
  40,
);
