import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { CARD_H, CARD_W, drawCard, drawCardBack } from '../../src/gfx/cards';
import { BURGUNDY, FELT } from '../../src/gfx/palette';
import { getCompiled } from '../../src/gfx/spriteCache';
// Defines ui_cursor.
import '../../src/gfx/ui';
import { SUITS, type Card } from '../../src/sim/types';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const PAD = 3;
const SQUASH_STEPS = [0, 0.25, 0.5, 0.75, 1];

const UNIT_CHIPS = Array.from({ length: 12 }, (_, i) => `chip_u${i + 1}`);
const PIECES = ['table_shoe', 'table_tray', 'book_closed', 'book_open_icon', 'chip_bet'];
const STAMPS = ['stamp_wrong', 'stamp_out'];
const ICONS = [
  'icon_tick',
  'icon_cross',
  'icon_strike',
  'icon_flame',
  'icon_lock',
  'icon_pause',
  'icon_life',
  'ui_cursor',
];

function felt(w: number, h: number, zoom: number, bg: string = FELT.dark) {
  const { canvas, ctx } = pixelCanvas(w, h, zoom, bg);
  return { canvas, r: new CanvasRenderer(ctx) };
}

/** Every frame of each sprite in a row, top-aligned, on felt. */
function spriteRow(ids: readonly string[], zoom: number, bg?: string): HTMLCanvasElement {
  let w = PAD;
  let h = 0;
  for (const id of ids) {
    const c = getCompiled(id);
    if (!c) continue;
    w += (c.w + PAD) * c.frames;
    h = Math.max(h, c.h);
  }
  const { canvas, r } = felt(w, h + PAD * 2, zoom, bg);
  let x = PAD;
  for (const id of ids) {
    const c = getCompiled(id);
    if (!c) continue;
    for (let f = 0; f < c.frames; f++) {
      r.sprite(id, x + c.ox, PAD + c.oy, { frame: f });
      x += c.w + PAD;
    }
  }
  return canvas;
}

function labelled(text: string, ...canvases: HTMLCanvasElement[]): HTMLElement {
  return el('div', { class: 'card' }, el('h3', { text }), el('div', { class: 'row' }, ...canvases));
}

registerGallerySection(
  'Cards and art kit',
  (root, g) => {
    root.append(
      el('p', {
        class: 'label',
        text: 'drawCard() for all 52, the flip, a fanned hand, then every chip, table piece, stamp and icon at 1× and 3× on felt. The gallery zoom multiplies both.',
      }),
    );

    for (const scale of [1, 3]) {
      const deck = felt(PAD + 13 * (CARD_W + PAD), PAD + 4 * (CARD_H + PAD), scale * g.zoom);
      SUITS.forEach((suit, row) => {
        for (let rank = 1; rank <= 13; rank++) {
          const card: Card = { rank, suit };
          drawCard(
            deck.r,
            card,
            PAD + (rank - 1) * (CARD_W + PAD) + CARD_W / 2,
            PAD + row * (CARD_H + PAD) + CARD_H / 2,
          );
        }
      });
      root.append(labelled(`52 cards, ${scale}×`, deck.canvas));
    }

    const flip = felt(PAD + 11 * (CARD_W + PAD), CARD_H + PAD * 2, 3 * g.zoom);
    const hole: Card = { rank: 12, suit: 'h' };
    let i = 0;
    const at = () => PAD + i++ * (CARD_W + PAD) + CARD_W / 2;
    const cy = PAD + CARD_H / 2;
    drawCardBack(flip.r, at(), cy);
    for (const squash of SQUASH_STEPS) drawCard(flip.r, hole, at(), cy, { faceUp: false, squash });
    for (const squash of [...SQUASH_STEPS].reverse()) drawCard(flip.r, hole, at(), cy, { squash });

    const live = felt(CARD_W + PAD * 2, CARD_H + PAD * 2, 3 * g.zoom);
    g.animate((_dt, t) => {
      // 0.2 s flips with a pause between, as the hole card will do it.
      const phase = (t % 1.6) / 0.2;
      const k = phase < 1 ? phase : phase < 4 ? 1 : phase < 5 ? 5 - phase : 0;
      live.r.rect(0, 0, live.r.width, live.r.height, FELT.dark);
      drawCard(live.r, hole, PAD + CARD_W / 2, cy, {
        faceUp: k >= 0.5,
        squash: 1 - Math.abs(k * 2 - 1),
      });
    });

    const fan = felt(120, 60, 3 * g.zoom);
    const hand: Card[] = [
      { rank: 10, suit: 's' },
      { rank: 6, suit: 'd' },
      { rank: 13, suit: 'c' },
      { rank: 1, suit: 'h' },
      { rank: 4, suit: 's' },
    ];
    hand.forEach((card, n) => drawCard(fan.r, card, 20 + n * 16, 22 + n * 3));
    drawCard(fan.r, hand[0] as Card, 105, 22, { alpha: 0.5 });

    root.append(
      labelled(
        'drawCardBack, then the flip at five squash steps each way',
        flip.canvas,
        live.canvas,
      ),
      labelled('a hand fanned 16 px apart and 3 px lower each; alpha 0.5', fan.canvas),
    );

    for (const scale of [1, 3]) {
      const z = scale * g.zoom;
      root.append(
        labelled(
          `unit chips (earned, then grey), ${scale}×`,
          spriteRow(UNIT_CHIPS, z),
          spriteRow(UNIT_CHIPS, z, BURGUNDY.dark),
        ),
        labelled(`table pieces, ${scale}×`, spriteRow(PIECES, z)),
        labelled(`stamps, ${scale}×`, spriteRow(STAMPS, z)),
        labelled(`icons, ${scale}×`, spriteRow(ICONS, z), spriteRow(ICONS, z, BURGUNDY.dark)),
      );
    }
  },
  20,
);
