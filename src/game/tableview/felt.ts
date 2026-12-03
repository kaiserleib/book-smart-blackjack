// The static table: back wall, rail, felt, the lit oval, the insurance line and speckle
// (docs/art-direction.md → "Backgrounds"). Painted once into an offscreen canvas per
// tint and blitted; without a DOM (tests) it is painted straight onto the renderer.
import { createRng } from '../../engine/rng';
import { CanvasRenderer } from '../../gfx/canvasRenderer';
import { BRASS, BURGUNDY, FELT, mix, SHADE, WOOD } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { WORLD_H, WORLD_W } from '../../sim/types';

export const RAIL_Y = 70;
export const RAIL_H = 6;
/** The insurance line's lowest point, in the middle of the table. */
export const INSURANCE_Y = 128;

/** Room past the playfield for the HUD bands (up to 60 px each) and the shake. */
const MARGIN_X = 4;
const MARGIN_Y = 64;

const OVAL_X = 120;
const OVAL_Y = 180;
const OVAL_RX = 108;
const OVAL_RY = 46;
/** The brighter core sits up and to the left: that is where the light is. */
const CORE_DX = -8;
const CORE_DY = -5;
const CORE_RX = 84;
const CORE_RY = 32;

const ARC_HALF = 80;
const ARC_RISE = 8;
const DASH_ON = 4;
const DASH_PERIOD = 7;

const SPECKLES = 220;
const TEST_TINT = 0.2;

// Speckle positions never change, so they are drawn from their own rng once.
const speckle = (() => {
  const rng = createRng('felt');
  const h = WORLD_H + MARGIN_Y - (RAIL_Y + RAIL_H);
  const pts = new Int16Array(SPECKLES * 2);
  for (let i = 0; i < SPECKLES; i++) {
    pts[i * 2] = rng.int(-MARGIN_X, WORLD_W + MARGIN_X - 1);
    pts[i * 2 + 1] = RAIL_Y + RAIL_H + rng.int(1, h - 1);
  }
  return pts;
})();

interface FeltColors {
  wall: string;
  felt: string;
  oval: string;
  core: string;
  line: string;
  dot: string;
  shade: string;
}

function colors(tinted: boolean): FeltColors {
  const tint = (c: string): string => (tinted ? mix(c, BURGUNDY.outline, TEST_TINT) : c);
  return {
    wall: tint(mix(FELT.outline, SHADE, 0.5)),
    felt: tint(FELT.dark),
    oval: tint(mix(FELT.dark, FELT.base, 0.4)),
    core: tint(mix(FELT.dark, FELT.base, 0.8)),
    line: tint(FELT.light),
    dot: tint(FELT.outline),
    shade: tint(SHADE),
  };
}

const PLAIN = colors(false);
const TINTED = colors(true);

/** An ellipse as one rect per row, with a checkered fringe at each end. */
function oval(r: Renderer, cx: number, cy: number, rx: number, ry: number, color: string): void {
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    if (half <= 0) continue;
    r.rect(cx - half, cy + dy, half * 2, 1, color);
    // A checkered fringe softens the edge without a new colour.
    for (let x = cx - half - 4 + ((dy & 1) === 0 ? 0 : 1); x < cx - half; x += 2) {
      r.rect(x, cy + dy, 1, 1, color);
      r.rect(2 * cx - 1 - x, cy + dy, 1, 1, color);
    }
  }
}

function paint(r: Renderer, c: FeltColors): void {
  const left = -MARGIN_X;
  const w = WORLD_W + MARGIN_X * 2;
  r.rect(left, -MARGIN_Y, w, MARGIN_Y + RAIL_Y, c.wall);
  r.rect(left, RAIL_Y + RAIL_H, w, WORLD_H + MARGIN_Y - RAIL_Y - RAIL_H, c.felt);

  oval(r, OVAL_X, OVAL_Y, OVAL_RX, OVAL_RY, c.oval);
  oval(r, OVAL_X + CORE_DX, OVAL_Y + CORE_DY, CORE_RX, CORE_RY, c.core);

  for (let dx = -ARC_HALF; dx <= ARC_HALF; dx++) {
    if ((dx + ARC_HALF) % DASH_PERIOD >= DASH_ON) continue;
    const rise = Math.round((ARC_RISE * dx * dx) / (ARC_HALF * ARC_HALF));
    r.rect(OVAL_X + dx, INSURANCE_Y - rise, 1, 1, c.line);
  }

  for (let i = 0; i < SPECKLES; i++) {
    r.rect(speckle[i * 2] as number, speckle[i * 2 + 1] as number, 1, 1, c.dot);
  }

  // The rail is wood and brass in every lesson: only the cloth is tinted.
  r.rect(left, RAIL_Y, w, 1, BRASS.base);
  r.rect(left, RAIL_Y + 1, w, 1, WOOD.light);
  r.rect(left, RAIL_Y + 2, w, RAIL_H - 3, WOOD.base);
  r.rect(left, RAIL_Y + RAIL_H - 1, w, 1, WOOD.dark);
  r.rect(left, RAIL_Y + RAIL_H, w, 1, c.shade);
}

const cache: { plain: HTMLCanvasElement | null; tinted: HTMLCanvasElement | null } = {
  plain: null,
  tinted: null,
};

function build(tinted: boolean): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W + MARGIN_X * 2;
  canvas.height = WORLD_H + MARGIN_Y * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.translate(MARGIN_X, 0);
  const off = new CanvasRenderer(ctx);
  off.offsetY = MARGIN_Y;
  paint(off, tinted ? TINTED : PLAIN);
  return canvas;
}

/** Draws the table under everything, bands included. `tinted`: a test's burgundy cast. */
export function drawFelt(r: Renderer, tinted: boolean): void {
  if (typeof document === 'undefined' || !r.ctx) {
    paint(r, tinted ? TINTED : PLAIN);
    return;
  }
  const key = tinted ? 'tinted' : 'plain';
  const canvas = cache[key] ?? (cache[key] = build(tinted));
  if (!canvas) {
    paint(r, tinted ? TINTED : PLAIN);
    return;
  }
  r.ctx.drawImage(
    canvas,
    Math.round(r.shakeX) - MARGIN_X,
    Math.round(r.offsetY + r.shakeY) - MARGIN_Y,
  );
}
