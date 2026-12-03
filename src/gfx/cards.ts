// Draws a whole playing card from the parts in src/art/cards.sprites.ts.
import type { Card, Suit } from '../sim/types';
import { CanvasRenderer } from './canvasRenderer';
import type { Renderer, SpriteOpts } from './renderer';

export const CARD_W = 24;
export const CARD_H = 34;

export interface CardOpts {
  /** Default true. */
  faceUp?: boolean;
  /** 0 (flat, default) to 1 (edge on, 2 px wide): the flip. */
  squash?: number;
  alpha?: number;
}

/** Width of a card edge on, at `squash` 1. */
const EDGE_W = 2;

// Ids are built once so drawing never concatenates strings.
const RANK_IDS: readonly string[] = Array.from({ length: 14 }, (_, i) => `rk_${i}`);
const BIG_RANK_IDS: readonly string[] = Array.from({ length: 14 }, (_, i) => `rk_big_${i}`);
const SUIT_IDS: Readonly<Record<Suit, string>> = {
  s: 'suit_s',
  h: 'suit_h',
  d: 'suit_d',
  c: 'suit_c',
};
const BIG_SUIT_IDS: Readonly<Record<Suit, string>> = {
  s: 'suit_big_s',
  h: 'suit_big_h',
  d: 'suit_big_d',
  c: 'suit_big_c',
};

// Part positions as offsets from the card's centre to each part's own centre anchor.
// Rank: top-left at (2, 2) of the card. Corner suit: under it, top-left (2, 12).
const RANK_DX = -7;
const RANK_DY = -11;
const SUIT_DX = -7;
const SUIT_DY = -2;
// Big suit: right of the corner column and low, top-left (10, 18), so a fanned card
// that only shows its left 16 px still shows the rank and the corner suit whole.
const BIG_SUIT_DX = 3;
const BIG_SUIT_DY = 6;
// Face cards: the doubled rank, top-left (10, 8): 1 px clear of the corner suit.
const BIG_RANK_DX = 5;
const BIG_RANK_DY = 0;

const partOpts: SpriteOpts = { frame: 0 };

export function isRed(suit: Suit): boolean {
  return suit === 'h' || suit === 'd';
}

function drawFace(r: Renderer, card: Card, x: number, y: number): void {
  partOpts.frame = 0;
  r.sprite('card_face', x, y, partOpts);
  partOpts.frame = isRed(card.suit) ? 1 : 0;
  r.sprite(RANK_IDS[card.rank] as string, x + RANK_DX, y + RANK_DY, partOpts);
  if (card.rank > 10) {
    r.sprite(BIG_RANK_IDS[card.rank] as string, x + BIG_RANK_DX, y + BIG_RANK_DY, partOpts);
  }
  partOpts.frame = 0;
  r.sprite(SUIT_IDS[card.suit], x + SUIT_DX, y + SUIT_DY, partOpts);
  if (card.rank <= 10) {
    r.sprite(BIG_SUIT_IDS[card.suit], x + BIG_SUIT_DX, y + BIG_SUIT_DY, partOpts);
  }
}

// A squashed or faded card is composed here first and blitted as one image: scaling
// the parts one by one would misplace them by a pixel, and fading them one by one
// would show the rank through the face.
let scratch: CanvasRenderer | null = null;

function scratchRenderer(): CanvasRenderer | null {
  if (scratch) return scratch;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  scratch = new CanvasRenderer(ctx);
  return scratch;
}

/**
 * Draws `card` with its centre at (x, y). Face up unless `opts.faceUp` is false.
 * `opts.squash` narrows it toward 2 px for the flip; swap `faceUp` at squash 1.
 */
export function drawCard(r: Renderer, card: Card, x: number, y: number, opts?: CardOpts): void {
  const faceUp = opts?.faceUp ?? true;
  const alpha = opts?.alpha ?? 1;
  if (alpha <= 0) return;
  const squash = opts?.squash ?? 0;
  const s = squash < 0 ? 0 : squash > 1 ? 1 : squash;
  // Even widths keep the card centred on the same pixel column all the way through.
  const w = Math.round((CARD_W - (CARD_W - EDGE_W) * s) / 2) * 2;

  const off = w < CARD_W || alpha < 1 ? scratchRenderer() : null;
  if (!off) {
    if (faceUp) drawFace(r, card, x, y);
    else r.sprite('card_back', x, y);
    return;
  }

  off.ctx.clearRect(0, 0, CARD_W, CARD_H);
  if (faceUp) drawFace(off, card, CARD_W / 2, CARD_H / 2);
  else off.sprite('card_back', CARD_W / 2, CARD_H / 2);

  const ctx = r.ctx;
  const dx = Math.round(x + r.shakeX) - w / 2;
  const dy = Math.round(y + r.offsetY + r.shakeY) - CARD_H / 2;
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.drawImage(off.ctx.canvas, 0, 0, CARD_W, CARD_H, dx, dy, w, CARD_H);
  if (alpha < 1) ctx.globalAlpha = 1;
}

export function drawCardBack(r: Renderer, x: number, y: number): void {
  r.sprite('card_back', x, y);
}
