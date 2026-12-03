import { describe, expect, it } from 'vitest';
import '../art';
import './ui';
import { SUITS, type Card } from '../sim/types';
import { CARD_H, CARD_W, drawCard, drawCardBack, isRed } from './cards';
import { isSnesColor } from './palette';
import type { Renderer, SpriteOpts } from './renderer';
import { getSpriteEntry, hasSprite, type GridSpriteEntry } from './sprite';

// docs/art-direction.md → "Sprite list", without the vig_* rows: [id, w, h, frames].
const LISTED: [string, number, number, number][] = [
  ['card_face', 24, 34, 1],
  ['card_back', 24, 34, 1],
  ...Array.from({ length: 13 }, (_, i): [string, number, number, number] => [
    `rk_${i + 1}`,
    7,
    9,
    2,
  ]),
  ['suit_s', 7, 7, 1],
  ['suit_h', 7, 7, 1],
  ['suit_d', 7, 7, 1],
  ['suit_c', 7, 7, 1],
  ['suit_big_s', 11, 11, 1],
  ['suit_big_h', 11, 11, 1],
  ['suit_big_d', 11, 11, 1],
  ['suit_big_c', 11, 11, 1],
  ['chip_bet', 12, 12, 1],
  ...Array.from({ length: 12 }, (_, i): [string, number, number, number] => [
    `chip_u${i + 1}`,
    16,
    16,
    2,
  ]),
  ['table_shoe', 28, 24, 1],
  ['table_tray', 20, 30, 1],
  ['book_closed', 44, 32, 1],
  ['book_open_icon', 20, 16, 1],
  ['stamp_wrong', 84, 26, 1],
  ['stamp_out', 84, 26, 1],
  ['icon_tick', 9, 9, 1],
  ['icon_cross', 9, 9, 1],
  ['icon_strike', 9, 9, 2],
  ['icon_flame', 9, 11, 2],
  ['icon_lock', 7, 9, 1],
  ['icon_pause', 7, 7, 1],
  ['icon_life', 7, 7, 1],
  ['ui_cursor', 7, 7, 1],
];

interface Draw {
  id: string;
  x: number;
  y: number;
  frame: number;
}

function recorder(): { r: Renderer; draws: Draw[] } {
  const draws: Draw[] = [];
  const r: Renderer = {
    // Reading ctx on the plain path would be a bug: the fake has none.
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    sprite(id: string, x: number, y: number, opts?: SpriteOpts) {
      draws.push({ id, x, y, frame: opts?.frame ?? 0 });
    },
    rect() {},
    text() {},
    circle() {},
  };
  return { r, draws };
}

/** Size as drawn: the auto-outline adds 1 px per side. */
function drawnSize(id: string): { w: number; h: number; frames: number } {
  const e = getSpriteEntry(id);
  if (!e) throw new Error(`${id} is not defined`);
  const grow = e.outline ? 2 : 0;
  return { w: e.w + grow, h: e.h + grow, frames: e.frameCount };
}

function pixel(e: GridSpriteEntry, frame: number, i: number): string {
  const d = (e.pixels[frame] as GridSpriteEntry['pixels'][number]).data;
  if (d[i * 4 + 3] === 0) return '.';
  return `${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]}`;
}

describe('art kit sprites', () => {
  it.each(LISTED)('%s is %i×%i with %i frame(s)', (id, w, h, frames) => {
    expect(hasSprite(id)).toBe(true);
    expect(drawnSize(id)).toEqual({ w, h, frames });
  });

  it('rank frames differ only in colour', () => {
    for (let rank = 1; rank <= 13; rank++) {
      const e = getSpriteEntry(`rk_${rank}`) as GridSpriteEntry;
      const colours = [new Set<string>(), new Set<string>()];
      for (let i = 0; i < e.w * e.h; i++) {
        const a = pixel(e, 0, i);
        const b = pixel(e, 1, i);
        expect(a === '.').toBe(b === '.');
        if (a !== '.') {
          (colours[0] as Set<string>).add(a);
          (colours[1] as Set<string>).add(b);
        }
      }
      expect((colours[0] as Set<string>).size).toBe(1);
      expect((colours[1] as Set<string>).size).toBe(1);
      expect([...(colours[0] as Set<string>)]).not.toEqual([...(colours[1] as Set<string>)]);
    }
  });

  it('every rank glyph is a different shape', () => {
    const shapes = new Set<string>();
    for (let rank = 1; rank <= 13; rank++) {
      const e = getSpriteEntry(`rk_${rank}`) as GridSpriteEntry;
      let s = '';
      for (let i = 0; i < e.w * e.h; i++) s += pixel(e, 0, i) === '.' ? '.' : 'x';
      shapes.add(s);
    }
    expect(shapes.size).toBe(13);
  });

  it('unit chips share one shape, each earned frame its own look, grey frames grey', () => {
    const earned = new Set<string>();
    let outline = '';
    for (let u = 1; u <= 12; u++) {
      const e = getSpriteEntry(`chip_u${u}`) as GridSpriteEntry;
      let shape = '';
      let look = '';
      for (let i = 0; i < e.w * e.h; i++) {
        const a = pixel(e, 0, i);
        const b = pixel(e, 1, i);
        shape += a === '.' ? '.' : 'x';
        expect(a === '.').toBe(b === '.');
        look += a + ';';
        if (b !== '.') {
          const [red, green, blue] = b.split(',').map(Number) as [number, number, number];
          // Grey: no channel far from the others.
          expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeLessThan(48);
        }
      }
      if (u === 1) outline = shape;
      expect(shape).toBe(outline);
      earned.add(look);
    }
    expect(earned.size).toBe(12);
  });

  it('uses only 15-bit colours', () => {
    for (const [id] of LISTED) {
      const e = getSpriteEntry(id);
      if (e?.kind !== 'grid') continue;
      for (let f = 0; f < e.frameCount; f++) {
        for (let i = 0; i < e.w * e.h; i++) {
          const p = pixel(e, f, i);
          if (p === '.') continue;
          const hex = `#${p
            .split(',')
            .map((v) => Number(v).toString(16).padStart(2, '0'))
            .join('')}`;
          expect(isSnesColor(hex), `${id} ${hex}`).toBe(true);
        }
      }
    }
  });

  it('stamps slant up to the right', () => {
    for (const id of ['stamp_wrong', 'stamp_out']) {
      const e = getSpriteEntry(id) as GridSpriteEntry;
      const top = (x: number): number => {
        for (let y = 0; y < e.h; y++) if (pixel(e, 0, y * e.w + x) !== '.') return y;
        return e.h;
      };
      // Averaged over a few columns: single pixels are knocked out for wear.
      const left = Math.min(top(2), top(3), top(4), top(5));
      const right = Math.min(top(e.w - 3), top(e.w - 4), top(e.w - 5), top(e.w - 6));
      expect(left - right).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('drawCard', () => {
  it('exports the card size', () => {
    expect([CARD_W, CARD_H]).toEqual([24, 34]);
    expect(drawnSize('card_face')).toMatchObject({ w: CARD_W, h: CARD_H });
  });

  it('isRed', () => {
    expect(SUITS.filter(isRed)).toEqual(['h', 'd']);
  });

  it('draws a face for each of the 52 cards, red for hearts and diamonds', () => {
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        const { r, draws } = recorder();
        const card: Card = { rank, suit };
        drawCard(r, card, 100, 200);
        expect(draws[0]).toEqual({ id: 'card_face', x: 100, y: 200, frame: 0 });
        for (const d of draws) expect(hasSprite(d.id), d.id).toBe(true);

        const corner = draws.find((d) => d.id === `rk_${rank}`);
        expect(corner?.frame).toBe(isRed(suit) ? 1 : 0);
        expect(draws.some((d) => d.id === `suit_${suit}`)).toBe(true);

        const big = draws.find((d) => d.id === `rk_big_${rank}`);
        if (rank > 10) expect(big?.frame).toBe(isRed(suit) ? 1 : 0);
        else expect(draws.some((d) => d.id === `suit_big_${suit}`)).toBe(true);
      }
    }
  });

  it('keeps every part inside the card', () => {
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        const { r, draws } = recorder();
        drawCard(r, { rank, suit }, 0, 0);
        for (const d of draws) {
          const s = drawnSize(d.id);
          const left = d.x - Math.floor(s.w / 2);
          const top = d.y - Math.floor(s.h / 2);
          expect(left, d.id).toBeGreaterThanOrEqual(-CARD_W / 2);
          expect(left + s.w, d.id).toBeLessThanOrEqual(CARD_W / 2);
          expect(top, d.id).toBeGreaterThanOrEqual(-CARD_H / 2);
          expect(top + s.h, d.id).toBeLessThanOrEqual(CARD_H / 2);
        }
      }
    }
  });

  it('draws only the back when face down', () => {
    const { r, draws } = recorder();
    drawCard(r, { rank: 1, suit: 's' }, 10, 20, { faceUp: false });
    drawCardBack(r, 30, 40);
    expect(draws).toEqual([
      { id: 'card_back', x: 10, y: 20, frame: 0 },
      { id: 'card_back', x: 30, y: 40, frame: 0 },
    ]);
  });
});
