import '../../src/art';
import { cellId, INSURANCE_ITEM, rowIndex } from '../../src/content/book';
import { VIG_LINES } from '../../src/content/vig';
import type { GameEvents } from '../../src/engine/events';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { BRASS, FELT, WOOD } from '../../src/gfx/palette';
import { BUBBLE_RECT, VIG_POS, vigModule, vigView } from '../../src/game/vig';
import type { VigMood } from '../../src/sim/types';
import { createWorld, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

type Says = GameEvents['vigSays'];

const W = 240;
/** The playfield from its top to just under the rail: the Vig zone and the HUD row above it. */
const H = 80;
const MOODS = Object.keys(VIG_LINES) as VigMood[];

/** A payload such as the director sends; `i` varies it from press to press. */
function sample(mood: VigMood, i: number): Says {
  switch (mood) {
    case 'scold': {
      const cells: Says[] = [
        // The longest fills first: this is the line most likely to overflow.
        { mood, item: cellId(rowIndex('H17'), 8), chosen: 'double', correct: 'stand' },
        { mood, item: cellId(rowIndex('H16'), 9), chosen: 'stand', correct: 'hit' },
        { mood, item: cellId(rowIndex('P10'), 4), chosen: 'split', correct: 'stand' },
        { mood, item: INSURANCE_ITEM, chosen: 'insure', correct: 'noInsure' },
        { mood },
      ];
      return cells[i % cells.length] as Says;
    }
    case 'count':
    case 'burn':
      return { mood, n: [-12, 4, 0][i % 3] as number };
    case 'guilt':
      return { mood, n: 3 };
    default:
      return { mood };
  }
}

function drawStage(r: CanvasRenderer): void {
  r.rect(0, 0, W, H, FELT.dark);
  // Stand-in for the table's rail (T12 draws the real one at y 70–76).
  r.rect(0, 70, W, 1, BRASS.base);
  r.rect(0, 71, W, 5, WOOD.base);
}

function makeWorld(seed: string, lessonId: string): World {
  const w = createWorld({ seed, lessonId });
  vigModule.init?.(w);
  return w;
}

registerGallerySection('Vig at the table', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: `Vig at (${VIG_POS.x}, ${VIG_POS.y}) and his bubble at x ${BUBBLE_RECT.x}–${BUBBLE_RECT.x + BUBBLE_RECT.w}, y ${BUBBLE_RECT.y}–${BUBBLE_RECT.y + BUBBLE_RECT.h}, on a stand-in rail. Each button emits vigSays with a sample payload (press again for another line). DEAL emits cardDealt. Below: one stage per mood, the line fully typed; click a stage for its next line.`,
    }),
  );

  const draw = vigModule.layers?.[0]?.draw;
  if (!draw) return;

  // The live stage.
  const world = makeWorld('gallery', 'u1-test');
  const { canvas, ctx } = pixelCanvas(W, H, g.zoom);
  const r = new CanvasRenderer(ctx);
  const status = el('span', { class: 'label' });
  const buttons = el('div', { class: 'row' });
  const presses = new Map<string, number>();
  for (const mood of MOODS) {
    const b = el('button', { text: mood });
    b.addEventListener('click', () => {
      const i = presses.get(mood) ?? 0;
      presses.set(mood, i + 1);
      world.events.emit('vigSays', sample(mood, i));
    });
    buttons.append(b);
  }
  const deal = el('button', { text: 'DEAL' });
  deal.addEventListener('click', () =>
    world.events.emit('cardDealt', {
      to: 'player',
      hand: 1,
      index: 0,
      rank: 10,
      suit: 's',
      faceUp: true,
    }),
  );
  buttons.append(deal);
  g.animate((dt) => {
    world.time += Math.min(dt, 0.1);
    drawStage(r);
    draw(world, r, 0);
    const v = vigView(world);
    status.textContent = `${v.pose} f${v.frame}${v.speaking ? `  ${v.chars} chars` : ''}`;
  });
  root.append(el('div', { class: 'card' }, canvas, buttons, status));

  // Every mood at once, so one look checks pose and fit.
  const grid = el('div', { class: 'grid' });
  for (const mood of MOODS) {
    const w = makeWorld(`gallery-${mood}`, mood === 'open' ? 'u1-open' : 'u1-test');
    const stage = pixelCanvas(W, H, Math.min(g.zoom, 2));
    const sr = new CanvasRenderer(stage.ctx);
    let n = 0;
    let saidAt = 0;
    const speak = (): void => {
      w.events.emit('vigSays', sample(mood, n++));
      saidAt = w.time;
    };
    speak();
    stage.canvas.addEventListener('click', speak);
    g.animate((dt) => {
      w.time += Math.min(dt, 0.1);
      // Keep the line up: say the next one a moment after the bubble closes.
      if (!vigView(w).speaking && w.time - saidAt > 1) speak();
      drawStage(sr);
      draw(w, sr, 0);
    });
    const card = el('div', { class: 'card' });
    card.append(el('h3', { text: mood }), stage.canvas);
    grid.append(card);
  }
  root.append(grid);
});
