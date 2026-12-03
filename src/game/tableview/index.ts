// Everything on the felt: the table itself, the shoe and the discard tray, the dealer's
// and the player's cards with their slides and flips, totals, result labels, the bet
// chip, the count readout and the tag drill's card. Presentation only: it lays the cards
// out from `world.table` every frame, remembers when events happened so it can animate
// them, and never writes the world.
import { decksLeft } from '../../content/rules';
import { TIMING } from '../../content/timing';
import { CanvasRenderer } from '../../gfx/canvasRenderer';
import { CARD_H, CARD_W, drawCard, type CardOpts } from '../../gfx/cards';
import { measure } from '../../gfx/font';
import { ALERT, BRASS, CREAM, FELT, OKAY } from '../../gfx/palette';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import type { Card, Hand, HandResult } from '../../sim/types';
import type { World } from '../../sim/world';
import { dealerHasBlackjack, isBlackjack, totalText } from '../cards';
import type { GameModule } from '../module';
import { drawFelt } from './felt';
import {
  cardSlotX,
  cardSlotY,
  CHIP_STACK_DY,
  CHIP_Y,
  DEALER_TOTAL_Y,
  DEALER_X,
  DEALER_Y,
  dealerCardX,
  easeOut,
  handCentre,
  READOUT_X,
  READOUT_Y,
  SHOE_MOUTH_X,
  SHOE_MOUTH_Y,
  SHOE_X,
  SHOE_Y,
  TAG_BAR_H,
  TAG_BAR_W,
  TAG_BAR_Y,
  TAG_SCALE,
  TAG_X,
  TAG_Y,
  TOTAL_Y,
  TRAY_X,
  TRAY_Y,
  UNDERLINE_Y,
} from './layout';

export {
  cardSlot,
  cardSlotX,
  cardSlotY,
  dealerCardX,
  fanGap,
  handCentre,
  type Slot,
} from './layout';

/** The hole card's flip, edge on at the middle (docs/art-direction.md → "Motion and juice"). */
export const FLIP_TIME = 0.2;
/** A split pair sliding apart to its two centres. */
export const SPLIT_TIME = 0.15;
/** How long a landed card sits 1 px low: the bounce. */
const BOUNCE_TIME = 0.06;
/** The tag drill's card drops in from this far above. */
const TAG_DROP = 6;

/** Slots remembered per hand: no hand can hold more without busting. */
const MAX_CARDS = 12;
const MAX_HANDS = 2;
/** Long ago: an animation that started then has long finished. */
const NEVER = -1e9;
const LANDED = 1e9;

// The tray's inside, as offsets from the sprite's centre (`table_tray` is clear at
// x 2–17, y 3–25 of its 20×30 grid).
const TRAY_IN_X = -8;
const TRAY_IN_W = 16;
const TRAY_IN_BOTTOM = 11;
const TRAY_IN_H = 23;
const DECK = 52;

const RESULT_TEXT: Readonly<Record<HandResult, string>> = {
  blackjack: 'BLACKJACK',
  win: 'WIN',
  push: 'PUSH',
  lose: 'LOSE',
  bust: 'BUST',
};
// Losing is not a mistake, so it is dim, never red.
const RESULT_COLOR: Readonly<Record<HandResult, string>> = {
  blackjack: BRASS.light,
  win: OKAY.light,
  push: CREAM.base,
  lose: CREAM.dark,
  bust: CREAM.dark,
};

/** A total, rebuilt only when the cards it describes change. */
interface TotalCache {
  key: number;
  text: string;
}

/** Presentation state for one world. Times are `world.time` when the event arrived. */
interface View {
  dealerAt: Float64Array;
  /** `MAX_CARDS` slots per hand. */
  playerAt: Float64Array;
  /** The last deal to the dealer (0) and to each hand (1, 2): the row re-centres from then. */
  shiftAt: Float64Array;
  flipAt: number;
  splitAt: number;
  dealerTotal: TotalCache;
  handTotals: TotalCache[];
  readoutKey: number;
  readoutText: string;
}

const views = new WeakMap<World, View>();

function createView(): View {
  return {
    dealerAt: new Float64Array(MAX_CARDS).fill(NEVER),
    playerAt: new Float64Array(MAX_CARDS * MAX_HANDS).fill(NEVER),
    shiftAt: new Float64Array(1 + MAX_HANDS).fill(NEVER),
    flipAt: NEVER,
    splitAt: NEVER,
    dealerTotal: { key: -1, text: '' },
    handTotals: [
      { key: -1, text: '' },
      { key: -1, text: '' },
    ],
    readoutKey: NaN,
    readoutText: '',
  };
}

function viewOf(w: World): View {
  let v = views.get(w);
  if (!v) views.set(w, (v = createView()));
  return v;
}

function forget(v: View): void {
  v.dealerAt.fill(NEVER);
  v.playerAt.fill(NEVER);
  v.shiftAt.fill(NEVER);
  v.flipAt = NEVER;
  v.splitAt = NEVER;
}

function init(w: World): void {
  const v = viewOf(w);
  w.events.on('handStarted', () => forget(v));
  w.events.on('cardDealt', (e) => {
    if (e.index < 0 || e.index >= MAX_CARDS) return;
    if (e.to === 'dealer') {
      v.dealerAt[e.index] = w.time;
      v.shiftAt[0] = w.time;
    } else if (e.hand >= 0 && e.hand < MAX_HANDS) {
      v.playerAt[e.hand * MAX_CARDS + e.index] = w.time;
      v.shiftAt[1 + e.hand] = w.time;
    }
  });
  w.events.on('holeRevealed', () => {
    v.flipAt = w.time;
  });
  w.events.on('handSplit', () => {
    // The slots are renumbered by the split, so the old arrivals mean nothing now.
    v.playerAt.fill(NEVER);
    v.shiftAt[1] = NEVER;
    v.shiftAt[2] = NEVER;
    v.splitAt = w.time;
  });
}

// Scratch option objects, reused by every draw.
const cardOpts: CardOpts = { faceUp: true, squash: 0, alpha: 1 };
const textOpts: TextOpts = { color: CREAM.light, align: 'center' };

function label(r: Renderer, text: string, x: number, y: number, color: string): void {
  textOpts.color = color;
  r.text(text, x, y, textOpts);
}

/** Changes whenever the cards do; small enough to stay exact for any hand that fits. */
function cardsKey(cards: readonly Card[]): number {
  let key = cards.length;
  for (let i = 0; i < cards.length; i++) key = key * 14 + (cards[i] as Card).rank;
  return key;
}

function handTotalText(c: TotalCache, hand: Hand): string {
  const key = cardsKey(hand.cards) * 2 + (hand.fromSplit ? 1 : 0);
  if (key !== c.key) {
    c.key = key;
    c.text = totalText(hand.cards, isBlackjack(hand));
  }
  return c.text;
}

function dealerTotalText(c: TotalCache, cards: readonly Card[]): string {
  const key = cardsKey(cards);
  if (key !== c.key) {
    c.key = key;
    c.text = totalText(cards, dealerHasBlackjack(cards));
  }
  return c.text;
}

/**
 * Draws one card on its way to (x, y): sliding from the shoe if it was dealt less than
 * `TIMING.cardSlide` ago, 1 px low for a moment after it lands, otherwise in place.
 */
function drawDealt(r: Renderer, card: Card, x: number, y: number, since: number): void {
  if (since < TIMING.cardSlide) {
    const e = easeOut(since / TIMING.cardSlide);
    x = SHOE_MOUTH_X + (x - SHOE_MOUTH_X) * e;
    y = SHOE_MOUTH_Y + (y - SHOE_MOUTH_Y) * e;
  } else if (since < TIMING.cardSlide + BOUNCE_TIME) {
    y += 1;
  }
  drawCard(r, card, Math.round(x), Math.round(y), cardOpts);
}

function drawDealer(w: World, r: Renderer, v: View): void {
  const t = w.table;
  const cards = t.dealer;
  const n = cards.length;
  if (n === 0) return;
  const now = w.time;
  const shift = n > 1 ? easeOut((now - (v.shiftAt[0] as number)) / TIMING.cardSlide) : 1;
  const flip = (now - v.flipAt) / FLIP_TIME;

  for (let i = 0; i < n; i++) {
    let x = dealerCardX(i, n);
    if (shift < 1 && i < n - 1) {
      // The row makes room for the card on its way in.
      const from = dealerCardX(i, n - 1);
      x = from + (x - from) * shift;
    }
    cardOpts.faceUp = true;
    cardOpts.squash = 0;
    if (i === 1) {
      cardOpts.faceUp = !t.holeHidden;
      if (flip >= 0 && flip < 1) {
        cardOpts.faceUp = flip >= 0.5;
        cardOpts.squash = 1 - Math.abs(flip * 2 - 1);
      }
    }
    const since = i < MAX_CARDS ? now - (v.dealerAt[i] as number) : LANDED;
    drawDealt(r, cards[i] as Card, x, DEALER_Y, since);
  }
  cardOpts.faceUp = true;
  cardOpts.squash = 0;

  // The total appears as the hole card turns face up, not before.
  if (!t.holeHidden && flip >= 0.5) {
    label(r, dealerTotalText(v.dealerTotal, cards), DEALER_X, DEALER_TOTAL_Y, CREAM.light);
  }
}

function drawHands(w: World, r: Renderer, v: View): void {
  const t = w.table;
  const count = t.hands.length;
  const now = w.time;
  const split = count === 2 ? easeOut((now - v.splitAt) / SPLIT_TIME) : 1;
  const live = t.phase === 'deal' || t.phase === 'player' || t.phase === 'feedback';

  for (let h = 0; h < count; h++) {
    const hand = t.hands[h] as Hand;
    const cards = hand.cards;
    const n = cards.length;
    if (n === 0) continue;
    const tracked = h < MAX_HANDS;
    const shift =
      tracked && n > 1 ? easeOut((now - (v.shiftAt[1 + h] as number)) / TIMING.cardSlide) : 1;

    for (let i = 0; i < n; i++) {
      let x = cardSlotX(h, count, i, n);
      let y = cardSlotY(i, n);
      if (split < 1 && i === 0) {
        // Each half of the pair leaves from where it lay in the one hand.
        const fx = cardSlotX(0, 1, h, 2);
        const fy = cardSlotY(h, 2);
        x = fx + (x - fx) * split;
        y = fy + (y - fy) * split;
      } else if (shift < 1 && i < n - 1) {
        const fx = cardSlotX(h, count, i, n - 1);
        const fy = cardSlotY(i, n - 1);
        x = fx + (x - fx) * shift;
        y = fy + (y - fy) * shift;
      }
      const since =
        tracked && i < MAX_CARDS ? now - (v.playerAt[h * MAX_CARDS + i] as number) : LANDED;
      drawDealt(r, cards[i] as Card, x, y, since);
    }

    const cx = handCentre(h, count);
    const result = hand.result;
    const text = result
      ? RESULT_TEXT[result]
      : handTotalText(v.handTotals[tracked ? h : 0] as TotalCache, hand);
    // One card is not a hand yet: its total would only flicker under the deal.
    const shown = n > 1 || result !== null;
    if (shown) label(r, text, cx, TOTAL_Y, result ? RESULT_COLOR[result] : CREAM.light);
    if (shown && count > 1 && h === t.active && live && !result) {
      const uw = measure(text) + 4;
      r.rect(cx - (uw >> 1), UNDERLINE_Y, uw, 1, BRASS.light);
    }

    // A lost bet has left the table; a won or pushed one stays for the payout (juice).
    if (result !== 'lose' && result !== 'bust') {
      if (hand.doubled) {
        r.sprite('chip_bet', cx, CHIP_Y + CHIP_STACK_DY);
        r.sprite('chip_bet', cx, CHIP_Y - CHIP_STACK_DY);
      } else {
        r.sprite('chip_bet', cx, CHIP_Y);
      }
    }
  }
}

const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

function drawReadout(w: World, r: Renderer, v: View): void {
  const mode = w.lesson.spec.mode;
  if (!w.lesson.bookOpen || (mode !== 'running' && mode !== 'true')) return;
  const t = w.table;
  const decks = mode === 'true' ? decksLeft(t.shoe.length - t.shoePos) : 0;
  // Decks come in halves, so doubled they are whole and the key is exact.
  const key = t.runningCount * 1000 + decks * 2;
  if (key !== v.readoutKey) {
    v.readoutKey = key;
    v.readoutText =
      mode === 'true'
        ? `COUNT ${signed(t.runningCount)}  DECKS ${decks.toFixed(1)}`
        : `COUNT ${signed(t.runningCount)}`;
  }
  label(r, v.readoutText, READOUT_X, READOUT_Y, BRASS.light);
}

// The tag drill's card is composed at 1× here, then blitted doubled.
let tagScratch: CanvasRenderer | null = null;

function tagRenderer(): CanvasRenderer | null {
  if (tagScratch) return tagScratch;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  tagScratch = new CanvasRenderer(ctx);
  return tagScratch;
}

function drawTag(w: World, r: Renderer): void {
  const p = w.prompt;
  if (!p.open || p.kind !== 'tag' || !p.card) return;
  // Each card drops in, so two of the same rank in a row still read as two cards.
  const y = TAG_Y - Math.round(TAG_DROP * (1 - easeOut(p.t / TIMING.cardSlide)));
  const off = r.ctx ? tagRenderer() : null;
  if (off) {
    off.ctx.clearRect(0, 0, CARD_W, CARD_H);
    drawCard(off, p.card, CARD_W / 2, CARD_H / 2);
    const dw = CARD_W * TAG_SCALE;
    const dh = CARD_H * TAG_SCALE;
    r.ctx.drawImage(
      off.ctx.canvas,
      0,
      0,
      CARD_W,
      CARD_H,
      Math.round(TAG_X + r.shakeX) - dw / 2,
      Math.round(y + r.offsetY + r.shakeY) - dh / 2,
      dw,
      dh,
    );
  } else {
    drawCard(r, p.card, TAG_X, y);
  }

  // Once answered the clock no longer matters; a timeout leaves the empty bar as the reason.
  if (p.limit <= 0 || p.chosen >= 0) return;
  const left = p.chosen === -2 ? 0 : Math.max(0, p.limit - p.t);
  const x = TAG_X - TAG_BAR_W / 2;
  r.rect(x - 1, TAG_BAR_Y - 1, TAG_BAR_W + 2, TAG_BAR_H + 2, FELT.outline);
  const fill = Math.round((TAG_BAR_W * left) / p.limit);
  if (fill > 0) r.rect(x, TAG_BAR_Y, fill, TAG_BAR_H, left <= 1 ? ALERT.base : BRASS.base);
}

function drawTrays(w: World, r: Renderer): void {
  const t = w.table;
  const size = t.shoe.length;
  if (size > 0 && t.shoePos > 0) {
    const used = Math.min(t.shoePos, size);
    const h = Math.max(1, Math.round((used / size) * TRAY_IN_H));
    const x = TRAY_X + TRAY_IN_X;
    const bottom = TRAY_Y + TRAY_IN_BOTTOM;
    r.rect(x, bottom - h, TRAY_IN_W, h, CREAM.base);
    r.rect(x + TRAY_IN_W - 2, bottom - h, 2, h, CREAM.dark);
    r.rect(x, bottom - h, TRAY_IN_W, 1, CREAM.light);
    // A line at each whole deck: what a counter reads the tray by.
    for (let d = DECK; d < used; d += DECK) {
      r.rect(x, bottom - Math.round((d / size) * TRAY_IN_H), TRAY_IN_W, 1, CREAM.dark);
    }
  }
  r.sprite('table_tray', TRAY_X, TRAY_Y);
  r.sprite('table_shoe', SHOE_X, SHOE_Y);
}

export const tableviewModule: GameModule = {
  name: 'tableview',
  init,
  layers: [
    {
      name: 'table',
      z: 0,
      draw(w, r) {
        drawFelt(r, w.lesson.spec.kind === 'test');
      },
    },
    {
      name: 'trays',
      z: 10,
      draw(w, r) {
        drawTrays(w, r);
      },
    },
    {
      name: 'cards',
      z: 40,
      draw(w, r) {
        const v = viewOf(w);
        drawReadout(w, r, v);
        drawDealer(w, r, v);
        drawHands(w, r, v);
        drawTag(w, r);
      },
    },
  ],
};
