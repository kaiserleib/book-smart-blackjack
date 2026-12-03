// The title logo: all but the last word of the game's name in big banded brass, a spade
// between two brass rules, and the last word in cream under it. Keep `logoCanvas()`
// returning one canvas, because the ad tools compose with it.
import { GAME_TITLE } from '../config';
import { BRASS, CREAM, WOOD } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { BANDS_BRASS, BANDS_CREAM, bigTextCanvas, bigTextWidth } from './draw';

/** Scale of the top line. */
export const LOGO_SCALE = 3;
const SUB_SCALE = 2;
const GAP = 3;
/** The top line stands this far off the felt. */
const DEPTH = 2;
const RULE_W = 40;

const SPADE: readonly string[] = [
  '....#....',
  '...###...',
  '..#####..',
  '.#######.',
  '#########',
  '#########',
  '.##.#.##.',
  '....#....',
  '...###...',
];
const SPADE_W = 9 + 2;
const SPADE_H = SPADE.length + 2;
const MID_W = RULE_W * 2 + SPADE_W + 6;

/** The last word gets its own line; the words before it share the one above. */
export function logoLines(title: string = GAME_TITLE): string[] {
  const words = title.split(/\s+/).filter((w) => w.length > 0);
  if (words.length < 2) return words;
  return [words.slice(0, -1).join(' '), words[words.length - 1] as string];
}

/** Logo width in logical px for `title`, without needing a DOM. */
export function logoWidth(title: string = GAME_TITLE): number {
  const [top = '', sub] = logoLines(title);
  const w = bigTextWidth(top, LOGO_SCALE);
  return sub ? Math.max(w, bigTextWidth(sub, SUB_SCALE), MID_W) : w;
}

function drawSpade(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const pass = (dx: number, dy: number, color: string): void => {
    ctx.fillStyle = color;
    SPADE.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '#') ctx.fillRect(x + 1 + i + dx, y + 1 + j + dy, 1, 1);
      }
    });
  };
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) pass(dx, dy, CREAM.outline);
  pass(0, 0, CREAM.light);
}

let cached: HTMLCanvasElement | null = null;

/** The whole logo on a transparent canvas (needs a DOM). */
export function logoCanvas(): HTMLCanvasElement {
  if (cached) return cached;
  const [top = '', sub] = logoLines();
  const big = bigTextCanvas(top, LOGO_SCALE, BANDS_BRASS, BRASS.outline);
  // The same letters in one dark colour, drawn lower: the side of the raised lettering.
  const side = bigTextCanvas(top, LOGO_SCALE, [WOOD.outline], WOOD.outline);
  const small = sub ? bigTextCanvas(sub, SUB_SCALE, BANDS_CREAM, CREAM.outline) : null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, logoWidth());
  c.height = big.height + DEPTH + (small ? GAP + SPADE_H + GAP + small.height : 0);
  const ctx = c.getContext('2d');
  cached = c;
  if (!ctx) return c;
  const bx = Math.round((c.width - big.width) / 2);
  for (let d = DEPTH; d >= 1; d--) ctx.drawImage(side, bx, d);
  ctx.drawImage(big, bx, 0);
  if (!small) return c;
  const my = big.height + DEPTH + GAP;
  const sx = Math.floor((c.width - SPADE_W) / 2);
  drawSpade(ctx, sx, my);
  const ry = my + Math.floor(SPADE_H / 2) - 1;
  for (const x of [sx - 3 - RULE_W, sx + SPADE_W + 3]) {
    ctx.fillStyle = BRASS.base;
    ctx.fillRect(x, ry, RULE_W, 1);
    ctx.fillStyle = BRASS.outline;
    ctx.fillRect(x, ry + 1, RULE_W, 1);
  }
  ctx.drawImage(small, Math.round((c.width - small.width) / 2), my + SPADE_H + GAP);
  return c;
}

/** Draws the logo with its top at buffer `y`, centred on `cx`. */
export function drawLogo(r: Renderer, cx: number, y: number): void {
  const c = logoCanvas();
  r.ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(y));
}
