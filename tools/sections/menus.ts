import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { ALERT, FELT, OKAY } from '../../src/gfx/palette';
import type { Renderer } from '../../src/gfx/renderer';
import { drawBar } from '../../src/gfx/ui';
import { ResultsOverlay } from '../../src/scenes/ResultsOverlay';
import { SettingsOverlay } from '../../src/scenes/SettingsOverlay';
import { TitleScene } from '../../src/scenes/TitleScene';
import {
  BANDS_ALERT,
  BANDS_BRASS,
  BANDS_CREAM,
  BANDS_PINK,
  DIM,
  drawBackdrop,
  drawBigText,
  drawButton,
  drawLogo,
  drawPanel,
  drawPipRow,
  GOLD,
  TEXT,
  type ButtonTone,
  type MenuItem,
} from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const TONES: readonly ButtonTone[] = ['wood', 'hit', 'stand', 'double', 'split', 'alert'];
const STATES = ['REST', 'FOCUS', 'PRESS', 'OFF'] as const;

function box(x: number, y: number, w: number, h: number): MenuItem {
  return { id: '', x, y, w, h };
}

/** Backdrop, logo, a panel with each heading band, a bar, and the two settings rows. */
function drawKit(r: Renderer, t: number): void {
  drawBackdrop(r, t);
  drawLogo(r, 120, 20);
  drawPanel(r, 12, 100, 216, 150);
  drawBigText(r, 'BRASS', 66, 110, 2, BANDS_BRASS);
  drawBigText(r, 'CREAM', 174, 110, 2, BANDS_CREAM);
  drawBigText(r, 'BURGUNDY', 66, 132, 2, BANDS_PINK);
  drawBigText(r, 'ALERT', 174, 132, 2, BANDS_ALERT);
  r.text('TEXT', 24, 158, { color: TEXT });
  r.text('DIM', 70, 158, { color: DIM });
  r.text('GOLD', 108, 158, { color: GOLD });
  drawBar(r, 156, 158, 60, 7, (t * 12) % 60, 60);
  drawPipRow(r, box(20, 174, 200, 22), 'MUSIC', 3, 5, { focused: false, t });
  drawPipRow(r, box(20, 198, 200, 22), 'SOUND', 4, 5, { focused: true, t });
  drawButton(r, box(20, 222, 200, 22), 'HAPTICS', { focused: false, t, value: 'ON' });
  drawPanel(r, 12, 262, 104, 60, ALERT);
  r.text('ACCENT: ALERT', 64, 270, { align: 'center', color: DIM });
  drawButton(r, box(22, 288, 84, 22), 'BARE', { focused: false, t, bare: true });
  drawPanel(r, 124, 262, 104, 60, OKAY);
  r.text('ACCENT: OKAY', 176, 270, { align: 'center', color: DIM });
  drawButton(r, box(134, 288, 84, 22), 'BARE', { focused: true, t, bare: true });
}

/** Every tone (rows) in every state (columns), on the felt and on a panel. */
function drawButtons(r: Renderer, t: number): void {
  drawBackdrop(r, t);
  const bw = 52;
  const colX = (c: number): number => 10 + c * (bw + 5);
  STATES.forEach((s, c) => r.text(s, colX(c) + bw / 2, 14, { align: 'center', color: DIM }));
  const grid = (y0: number, bh: number): void => {
    TONES.forEach((tone, row) => {
      STATES.forEach((_, c) => {
        drawButton(r, box(colX(c), y0 + row * (bh + 4), bw, bh), tone.toUpperCase(), {
          focused: c === 1,
          pressed: c === 2,
          disabled: c === 3,
          tone,
          t,
        });
      });
    });
  };
  grid(28, 24);
  drawPanel(r, 2, 200, 236, 194);
  grid(210, 26);
}

// The theme kit, then the menu screens drawn by the real scenes (display only: nothing
// here takes input).
registerGallerySection('Menus', (root, g) => {
  const results = new ResultsOverlay();
  results.enter({ launch: {}, result: { score: 1230, best: 1230, prevBest: 800, newBest: true } });
  const screens: [string, Scene][] = [
    ['Title', new TitleScene()],
    ['Settings', new SettingsOverlay()],
    ['Results', results],
  ];
  const zoom = Math.min(g.zoom, 2);
  const grid = el('div', { class: 'grid' });
  const kits = (
    [
      ['Backdrop, logo, panel', drawKit],
      ['Buttons: every tone and state', drawButtons],
    ] as const
  ).map(([name, draw]) => {
    const c = pixelCanvas(240, 400, zoom, FELT.dark);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { draw, r: new CanvasRenderer(c.ctx) };
  });
  const views = screens.map(([name, scene]) => {
    const c = pixelCanvas(240, 400, zoom, FELT.dark);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { scene, c, r: new CanvasRenderer(c.ctx) };
  });
  root.append(grid);
  g.animate((dt, t) => {
    for (const k of kits) k.draw(k.r, t);
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      // Overlays draw over a frozen game; stand in for it with plain felt.
      v.c.ctx.fillStyle = FELT.base;
      v.c.ctx.fillRect(0, 0, 240, 400);
      v.scene.render(v.r, 1);
    }
  });
});
