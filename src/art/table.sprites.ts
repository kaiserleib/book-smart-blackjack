// Table furniture and the book. Built from rects on a char grid: these are boxes, and
// boxes typed by hand as 44-column strings are where off-by-one rows come from.
import { BRASS, CREAM, CROW, DENIM, INK, WOOD, mix } from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';
import { over, paint, rampPal } from './grid';

type Px = string[][];

function blank(w: number, h: number): Px {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
}

function rect(p: Px, x: number, y: number, w: number, h: number, ch: string): void {
  for (let j = y; j < y + h; j++) {
    const row = p[j];
    if (!row) continue;
    for (let i = x; i < x + w; i++) if (i >= 0 && i < row.length) row[i] = ch;
  }
}

function box(p: Px, x: number, y: number, w: number, h: number, edge: string, fill: string): void {
  rect(p, x, y, w, h, edge);
  rect(p, x + 1, y + 1, w - 2, h - 2, fill);
}

const str = (p: Px): string => p.map((r) => r.join('')).join('\n');

// --- table_shoe: side on, mouth to the left, one card part-way out. ---
{
  const W = 28;
  const H = 24;
  // The front leans back: its left edge runs from x=11 at the top to x=3 at the base.
  const front = (y: number): number => Math.round(11 - (8 * y) / 19);
  const grid = paint(W, H, (x, y) => {
    if (y >= 20) {
      // Plinth.
      if (x < 2) return '.';
      if (y === 20 || y === H - 1 || x === 2 || x === W - 1) return 'o';
      return y === 21 ? 'b' : 'd';
    }
    const f = front(y);
    if (x < f) return '.';
    if (x === f || x === W - 1 || y === 0) return 'o';
    if (y === 1) return 'h';
    if (x <= f + 2) return 'l';
    if (x >= W - 3) return 'd';
    if (y === 2) return 'l';
    return 'b';
  });
  // Brass plate on the side, and the card sliding out of the mouth.
  const plate = `
  yyyyyyyy
  yYYYYYYq
  yYYYYYqq
  yYqqqqqq
  yyyyyyyy`;
  const card = `
  kkkkkkkkk
  kcccccccc
  kCCCCCCCC
  kkkkkkkkk`;
  defineSprite('table_shoe', {
    palette: {
      ...rampPal(WOOD),
      y: BRASS.dark,
      Y: BRASS.light,
      q: BRASS.base,
      k: CREAM.outline,
      c: CREAM.hot,
      C: CREAM.base,
    },
    frames: [over(over(grid, plate, 15, 7), card, 0, 16)],
  });
}

// --- table_tray: clear, empty. The inside is transparent so the stack shows through. ---
{
  const p = blank(20, 30);
  // Walls.
  rect(p, 1, 1, 1, 25, 'g');
  rect(p, 18, 1, 1, 25, 'g');
  rect(p, 0, 1, 1, 25, 's');
  rect(p, 19, 1, 1, 25, 's');
  // Lips.
  rect(p, 0, 0, 3, 1, 'g');
  rect(p, 17, 0, 3, 1, 'g');
  // The back wall's top edge, seen through the glass.
  for (let x = 3; x < 17; x += 2) rect(p, x, 2, 1, 1, 's');
  // A sheen down the left wall.
  rect(p, 3, 5, 1, 4, 'h');
  rect(p, 4, 4, 1, 2, 'h');
  rect(p, 3, 11, 1, 2, 'h');
  // Base slab.
  box(p, 0, 26, 20, 4, 'o', 'b');
  rect(p, 1, 27, 18, 1, 'l');
  rect(p, 1, 28, 18, 1, 'd');
  defineSprite('table_tray', {
    palette: {
      ...rampPal(CROW),
      g: mix(DENIM.hot, CROW.hot, 0.4),
      s: mix(DENIM.light, CROW.base, 0.6),
      h: CREAM.hot,
    },
    frames: [str(p)],
  });
}

// --- book_closed: lying shut, spine to the left, pages showing along the bottom. ---
{
  const W = 44;
  const p = blank(W, 32);
  // Back cover and page block, peeking out under the front cover.
  box(p, 1, 24, W - 1, 8, 'o', 'd');
  rect(p, 5, 26, W - 7, 4, 'c');
  rect(p, 5, 27, W - 7, 1, 'C');
  rect(p, 5, 29, W - 7, 1, 'C');
  rect(p, W - 3, 26, 1, 4, 'C');
  // Front cover.
  box(p, 0, 0, W, 26, 'o', 'b');
  rect(p, 1, 1, W - 2, 1, 'l');
  rect(p, 1, 24, W - 2, 1, 'd');
  rect(p, W - 2, 2, 1, 22, 'd');
  // Spine, with two brass bands.
  rect(p, 1, 1, 5, 24, 'd');
  rect(p, 1, 1, 1, 24, 'b');
  rect(p, 6, 1, 1, 24, 'o');
  rect(p, 1, 4, 5, 2, 'y');
  rect(p, 1, 4, 5, 1, 'Y');
  rect(p, 1, 20, 5, 2, 'y');
  rect(p, 1, 20, 5, 1, 'Y');
  // Brass corners on the open side.
  for (let i = 0; i < 5; i++) {
    rect(p, W - 6 + i, 1 + i, 5 - i, 1, 'y');
    rect(p, W - 6 + i, 24 - i, 5 - i, 1, 'y');
  }
  rect(p, W - 2, 1, 1, 1, 'Y');
  rect(p, W - 3, 2, 1, 1, 'Y');
  rect(p, W - 2, 24, 1, 1, 'q');
  // Tooled frame and a brass spade.
  for (let x = 10; x <= 34; x++) {
    rect(p, x, 4, 1, 1, 'q');
    rect(p, x, 21, 1, 1, 'q');
  }
  for (let y = 4; y <= 21; y++) {
    rect(p, 10, y, 1, 1, 'q');
    rect(p, 34, y, 1, 1, 'q');
  }
  const spade = `
  ....Y....
  ...YYy...
  ..YYyyy..
  .YYyyyyy.
  YYyyyyyyq
  Yyyyyyyyq
  yyy.y.yqq
  .q..y..q.
  ...yyq...
  ..yyyqq..`;
  defineSprite('book_closed', {
    palette: {
      ...rampPal(WOOD),
      y: BRASS.base,
      Y: BRASS.light,
      q: BRASS.dark,
      c: CREAM.light,
      C: CREAM.dark,
    },
    frames: [over(str(p), spade, 18, 8)],
  });
}

// --- book_open_icon: two pages of small print. ---
{
  const p = blank(20, 16);
  // Cover showing under the pages.
  box(p, 0, 11, 20, 5, 'o', 'b');
  rect(p, 1, 14, 18, 1, 'd');
  // Pages: each lifts 1 px toward the gutter's far side.
  box(p, 0, 1, 10, 12, 'k', 'c');
  box(p, 10, 1, 10, 12, 'k', 'c');
  rect(p, 1, 0, 8, 1, 'k');
  rect(p, 11, 0, 8, 1, 'k');
  rect(p, 0, 1, 1, 1, '.');
  rect(p, 19, 1, 1, 1, '.');
  rect(p, 1, 1, 8, 1, 'h');
  rect(p, 11, 1, 8, 1, 'h');
  rect(p, 9, 1, 2, 12, 'C');
  rect(p, 1, 11, 8, 1, 'C');
  rect(p, 11, 11, 8, 1, 'C');
  for (let y = 3; y <= 9; y += 2) {
    rect(p, 2, y, y === 9 ? 3 : 6, 1, 'i');
    rect(p, 12, y, y === 3 ? 4 : 6, 1, 'i');
  }
  defineSprite('book_open_icon', {
    palette: {
      ...rampPal(WOOD),
      k: CREAM.outline,
      c: CREAM.light,
      h: CREAM.hot,
      C: CREAM.dark,
      i: mix(INK, CREAM.dark, 0.35),
    },
    frames: [str(p)],
  });
}
