// Card parts. A whole card is composed at draw time by drawCard() in src/gfx/cards.ts.
import { BURGUNDY, CARD_RED, CREAM, CROW, INK } from '../gfx/palette';
import { defineSprite, gridRows } from '../gfx/sprite';
import { paint, rampPal } from './grid';

const W = 24;
const H = 34;

// Rounded 24×34 card: the corner pixel is cut, the outline steps in around it.
function cardShape(x: number, y: number): 'out' | 'edge' | 'in' {
  const cx = x < W / 2 ? x : W - 1 - x;
  const cy = y < H / 2 ? y : H - 1 - y;
  if (cx === 0 && cy === 0) return 'out';
  if (cx === 0 || cy === 0 || (cx === 1 && cy === 1)) return 'edge';
  return 'in';
}

defineSprite('card_face', {
  palette: rampPal(CREAM),
  frames: [
    paint(W, H, (x, y) => {
      const s = cardShape(x, y);
      if (s === 'out') return '.';
      if (s === 'edge') return 'o';
      if (x === W - 2 || y === H - 2) return 'd';
      if (x === 1 || y === 1) return 'h';
      return 'l';
    }),
  ],
});

defineSprite('card_back', {
  palette: { ...rampPal(BURGUNDY), k: CROW.dark, f: CROW.light, c: CREAM.base },
  frames: [
    paint(W, H, (x, y) => {
      const s = cardShape(x, y);
      if (s === 'out') return '.';
      if (s === 'edge') return 'o';
      if (x === W - 2 || y === H - 2) return 'd';
      if (x === 1 || y === 1) return 'l';
      if (x < 3 || x > W - 4 || y < 3 || y > H - 4) return 'b';
      // A cream pinstripe frames the lattice.
      if (x === 3 || x === W - 4 || y === 3 || y === H - 4) return 'c';
      // Feather lattice: crossing diagonals with a lit barb under each crossing.
      const a = (x + y) % 6;
      const b = (((x - y) % 6) + 6) % 6;
      if (a === 0 && b === 0) return 'f';
      if (a === 0 || b === 0) return 'k';
      if (a === 1 && b === 5) return 'l';
      return 'b';
    }),
  ],
});

// Rank glyphs: 7×9, 2 px strokes. J, Q and K keep column 6 empty so the doubled
// glyph in the middle of a face card clears the corner suit.
const RANKS: readonly string[] = [
  `
  ..xxx..
  .xxxxx.
  xx...xx
  xx...xx
  xx...xx
  xxxxxxx
  xx...xx
  xx...xx
  xx...xx`,
  `
  .xxxxx.
  xx...xx
  .....xx
  ....xx.
  ...xx..
  ..xx...
  .xx....
  xx.....
  xxxxxxx`,
  `
  .xxxxx.
  xx...xx
  .....xx
  .....xx
  ..xxxx.
  .....xx
  .....xx
  xx...xx
  .xxxxx.`,
  `
  ....xx.
  ...xxx.
  ..xxxx.
  .xx.xx.
  xx..xx.
  xxxxxxx
  ....xx.
  ....xx.
  ....xx.`,
  `
  xxxxxxx
  xx.....
  xx.....
  xxxxxx.
  .....xx
  .....xx
  .....xx
  xx...xx
  .xxxxx.`,
  `
  .xxxxx.
  xx...xx
  xx.....
  xx.....
  xxxxxx.
  xx...xx
  xx...xx
  xx...xx
  .xxxxx.`,
  `
  xxxxxxx
  .....xx
  .....xx
  ....xx.
  ....xx.
  ...xx..
  ...xx..
  ..xx...
  ..xx...`,
  `
  .xxxxx.
  xx...xx
  xx...xx
  xx...xx
  .xxxxx.
  xx...xx
  xx...xx
  xx...xx
  .xxxxx.`,
  `
  .xxxxx.
  xx...xx
  xx...xx
  xx...xx
  .xxxxxx
  .....xx
  .....xx
  xx...xx
  .xxxxx.`,
  `
  .x..xx.
  xx.x..x
  .x.x..x
  .x.x..x
  .x.x..x
  .x.x..x
  .x.x..x
  .x.x..x
  .x..xx.`,
  `
  ....xx.
  ....xx.
  ....xx.
  ....xx.
  ....xx.
  ....xx.
  xx..xx.
  xx..xx.
  .xxxx..`,
  `
  .xxxx..
  xx..xx.
  xx..xx.
  xx..xx.
  xx..xx.
  xx..xx.
  xx.xxx.
  .xxxx..
  ....xx.`,
  `
  xx..xx.
  xx..xx.
  xx.xx..
  xxxx...
  xxx....
  xxxx...
  xx.xx..
  xx..xx.
  xx..xx.`,
];

const INK_AND_RED = { x: INK, r: CARD_RED };
const red = (grid: string): string => grid.replaceAll('x', 'r');

function doubled(grid: string): string {
  const out: string[] = [];
  for (const row of gridRows(grid)) {
    let wide = '';
    for (const ch of row) wide += ch + ch;
    out.push(wide, wide);
  }
  return out.join('\n');
}

// Frame 0 ink, frame 1 red: the same grid with the colour char swapped.
RANKS.forEach((grid, i) => {
  defineSprite(`rk_${i + 1}`, { palette: INK_AND_RED, frames: [grid, red(grid)] });
});

// J, Q, K at 2× for the middle of a face card (14×18, the last two columns empty).
for (const rank of [11, 12, 13]) {
  const big = doubled(RANKS[rank - 1] as string);
  defineSprite(`rk_big_${rank}`, { palette: INK_AND_RED, frames: [big, red(big)] });
}

defineSprite('suit_s', {
  palette: INK_AND_RED,
  frames: [
    `
    ...x...
    ..xxx..
    .xxxxx.
    xxxxxxx
    xx.x.xx
    ...x...
    ..xxx..`,
  ],
});

defineSprite('suit_h', {
  palette: INK_AND_RED,
  frames: [
    red(`
    .xx.xx.
    xxxxxxx
    xxxxxxx
    xxxxxxx
    .xxxxx.
    ..xxx..
    ...x...`),
  ],
});

defineSprite('suit_d', {
  palette: INK_AND_RED,
  frames: [
    red(`
    ...x...
    ..xxx..
    .xxxxx.
    xxxxxxx
    .xxxxx.
    ..xxx..
    ...x...`),
  ],
});

defineSprite('suit_c', {
  palette: INK_AND_RED,
  frames: [
    `
    ..xxx..
    ..xxx..
    xx.x.xx
    xxxxxxx
    xx.x.xx
    ...x...
    ..xxx..`,
  ],
});

defineSprite('suit_big_s', {
  palette: INK_AND_RED,
  frames: [
    `
    .....x.....
    ....xxx....
    ...xxxxx...
    ..xxxxxxx..
    .xxxxxxxxx.
    xxxxxxxxxxx
    xxxxxxxxxxx
    xxxx.x.xxxx
    .xx..x..xx.
    ....xxx....
    ...xxxxx...`,
  ],
});

defineSprite('suit_big_h', {
  palette: INK_AND_RED,
  frames: [
    red(`
    .xxx...xxx.
    xxxxx.xxxxx
    xxxxxxxxxxx
    xxxxxxxxxxx
    xxxxxxxxxxx
    xxxxxxxxxxx
    .xxxxxxxxx.
    ..xxxxxxx..
    ...xxxxx...
    ....xxx....
    .....x.....`),
  ],
});

defineSprite('suit_big_d', {
  palette: INK_AND_RED,
  frames: [
    red(`
    .....x.....
    ....xxx....
    ...xxxxx...
    ..xxxxxxx..
    .xxxxxxxxx.
    xxxxxxxxxxx
    .xxxxxxxxx.
    ..xxxxxxx..
    ...xxxxx...
    ....xxx....
    .....x.....`),
  ],
});

defineSprite('suit_big_c', {
  palette: INK_AND_RED,
  frames: [
    `
    ....xxx....
    ...xxxxx...
    ...xxxxx...
    ....xxx....
    .xx.xxx.xx.
    xxxxxxxxxxx
    xxxxxxxxxxx
    xxxx.x.xxxx
    .xx..x..xx.
    ....xxx....
    ...xxxxx...`,
  ],
});
