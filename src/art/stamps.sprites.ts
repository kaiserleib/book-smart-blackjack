// Rubber stamps. The words are set upright in an 84×19 plate, then every column is
// slid down by its share of a 7 px rise, so the tilt is in the grid and the sprite is
// drawn like any other.
import { ALERT } from '../gfx/palette';
import { defineSprite, gridRows } from '../gfx/sprite';
import { rampPal } from './grid';

const W = 84;
const H = 26;
const PLATE_H = 19;
const RISE = H - PLATE_H;
const GLYPH_H = 9;
const TEXT_Y = (PLATE_H - GLYPH_H) / 2;
const SPACE = 4;

// Chunky caps, 2 px strokes, 6 wide (W is 7). Only the letters the two stamps use.
const GLYPHS: Readonly<Record<string, string>> = {
  A: `
  .xxxx.
  xx..xx
  xx..xx
  xx..xx
  xxxxxx
  xx..xx
  xx..xx
  xx..xx
  xx..xx`,
  D: `
  xxxxx.
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xxxxx.`,
  E: `
  xxxxxx
  xx....
  xx....
  xx....
  xxxxx.
  xx....
  xx....
  xx....
  xxxxxx`,
  G: `
  .xxxx.
  xx..xx
  xx....
  xx....
  xx.xxx
  xx..xx
  xx..xx
  xx..xx
  .xxxx.`,
  K: `
  xx..xx
  xx..xx
  xx.xx.
  xxxx..
  xxx...
  xxxx..
  xx.xx.
  xx..xx
  xx..xx`,
  L: `
  xx....
  xx....
  xx....
  xx....
  xx....
  xx....
  xx....
  xx....
  xxxxxx`,
  N: `
  xx..xx
  xxx.xx
  xxx.xx
  xxxxxx
  xx.xxx
  xx.xxx
  xx..xx
  xx..xx
  xx..xx`,
  O: `
  .xxxx.
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  .xxxx.`,
  P: `
  xxxxx.
  xx..xx
  xx..xx
  xx..xx
  xxxxx.
  xx....
  xx....
  xx....
  xx....`,
  R: `
  xxxxx.
  xx..xx
  xx..xx
  xx..xx
  xxxxx.
  xx.xx.
  xx..xx
  xx..xx
  xx..xx`,
  T: `
  xxxxxx
  ..xx..
  ..xx..
  ..xx..
  ..xx..
  ..xx..
  ..xx..
  ..xx..
  ..xx..`,
  U: `
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  xx..xx
  .xxxx.`,
  W: `
  xx...xx
  xx...xx
  xx...xx
  xx...xx
  xx.x.xx
  xx.x.xx
  xxxxxxx
  xxx.xxx
  xx...xx`,
  Y: `
  xx..xx
  xx..xx
  xx..xx
  .xxxx.
  ..xx..
  ..xx..
  ..xx..
  ..xx..
  ..xx..`,
};

/** Deterministic per-pixel noise: the stamp's wear must not change between loads. */
function wear(x: number, y: number, salt: number): number {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt, 362437);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** How far column `x` is slid down: 7 px at the left edge, none at the right (about 1 in 12). */
function lift(x: number): number {
  return Math.round(((W - 1 - x) * RISE) / (W - 1));
}

function stamp(words: string, salt: number): string {
  const on: boolean[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => false));
  const put = (x: number, y: number): void => {
    const row = on[y];
    if (row && x >= 0 && x < W) row[x] = true;
  };

  let width = -1;
  for (const ch of words) {
    width += ch === ' ' ? SPACE : (gridRows(GLYPHS[ch] as string)[0] as string).length + 1;
  }
  // Each letter moves as a whole, and the border above and below it moves with it,
  // so the slant steps between letters and never through one.
  const lifts = Array.from({ length: W }, (_, x) => lift(x));
  let cx = Math.floor((W - width) / 2);
  for (const ch of words) {
    if (ch === ' ') {
      cx += SPACE;
      continue;
    }
    const rows = gridRows(GLYPHS[ch] as string);
    const gw = (rows[0] as string).length;
    const dy = lift(cx + (gw >> 1));
    for (let gx = 0; gx <= gw; gx++) lifts[cx + gx] = dy;
    rows.forEach((row, gy) => {
      for (let gx = 0; gx < gw; gx++) if (row[gx] === 'x') put(cx + gx, TEXT_Y + dy + gy);
    });
    cx += gw + 1;
  }

  // Double border, corners cut. Thin lines, 2 px clear of the words: any heavier and
  // the letters close up at 1×.
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < PLATE_H; y++) {
      const ex = Math.min(x, W - 1 - x);
      const ey = Math.min(y, PLATE_H - 1 - y);
      const outer = (ex === 0 || ey === 0) && ex + ey > 0;
      const inner = (ex === 2 || ey === 2) && ex >= 2 && ey >= 2 && ex + ey > 4;
      if (outer || inner) put(x, y + (lifts[x] as number));
    }
  }

  const out: string[] = [];
  for (let y = 0; y < H; y++) {
    let line = '';
    for (let x = 0; x < W; x++) {
      if (!on[y]?.[x]) {
        line += '.';
        continue;
      }
      // Wear comes in patches (coarse noise) with a little grain on top.
      const patch = wear(x >> 2, y >> 1, salt);
      const grain = wear(x, y, salt + 1);
      if (patch < 0.06 ? grain < 0.4 : grain < 0.015) line += '.';
      else if (grain > 0.82) line += 'd';
      else line += 'b';
    }
    out.push(line);
  }
  return out.join('\n');
}

defineSprite('stamp_wrong', { palette: rampPal(ALERT), frames: [stamp('WRONG PLAY', 3)] });
defineSprite('stamp_out', { palette: rampPal(ALERT), frames: [stamp('WALKED OUT', 11)] });
