import { describe, expect, it } from 'vitest';
import { CARD_H, CARD_W } from '../../gfx/cards';
import {
  cardSlot,
  cardSlotX,
  cardSlotY,
  CHIP_Y,
  DEALER_TOTAL_Y,
  DEALER_Y,
  dealerCardX,
  easeOut,
  fanGap,
  HAND_X,
  handCentre,
  READOUT_Y,
  SHOE_X,
  TAG_BAR_H,
  TAG_BAR_Y,
  TAG_SCALE,
  TAG_Y,
  TOTAL_Y,
  TRAY_X,
} from './layout';

// docs/design.md → "What is on the table".
const VIG_BOTTOM = 76;
const DEALER_BOTTOM = 128;
const PLAYER_TOP = 130;
const BOOK_TOP = 224;
const TEXT_H = 8;
const HALF_W = CARD_W / 2;
const HALF_H = CARD_H / 2;
// `table_tray` is 20 wide and `table_shoe` 28.
const TRAY_RIGHT = TRAY_X + 10;
const SHOE_LEFT = SHOE_X - 14;

describe('dealer row', () => {
  it('is centred on x 120 for 1 to 8 cards', () => {
    for (let n = 1; n <= 8; n++) {
      expect(dealerCardX(0, n) + dealerCardX(n - 1, n)).toBe(240);
    }
  });

  it('is 26 px apart, then 14 px from the fifth card on', () => {
    for (let i = 1; i < 8; i++) {
      expect(dealerCardX(i, 8) - dealerCardX(i - 1, 8)).toBe(i < 4 ? 26 : 14);
    }
  });

  it('stays between the tray and the shoe, and inside the dealer zone', () => {
    for (let n = 1; n <= 8; n++) {
      expect(dealerCardX(0, n) - HALF_W).toBeGreaterThan(TRAY_RIGHT);
      expect(dealerCardX(n - 1, n) + HALF_W).toBeLessThan(SHOE_LEFT);
    }
    expect(DEALER_Y - HALF_H).toBeGreaterThanOrEqual(VIG_BOTTOM);
    expect(DEALER_Y + HALF_H).toBeLessThanOrEqual(DEALER_TOTAL_Y);
    expect(DEALER_TOTAL_Y + TEXT_H).toBeLessThanOrEqual(DEALER_BOTTOM + 1);
  });
});

describe('player hands', () => {
  it('puts one hand in the middle and two either side of it', () => {
    expect(handCentre(0, 1)).toBe(HAND_X);
    expect(handCentre(0, 2)).toBe(66);
    expect(handCentre(1, 2)).toBe(174);
    expect(handCentre(0, 2) + handCentre(1, 2)).toBe(HAND_X * 2);
  });

  it('fans 16 px apart and 3 px lower, centred on the hand', () => {
    for (let n = 1; n <= 7; n++) {
      expect(cardSlotX(0, 1, 0, n) + cardSlotX(0, 1, n - 1, n)).toBe(HAND_X * 2);
      for (let i = 1; i < n; i++) {
        expect(cardSlotX(0, 1, i, n) - cardSlotX(0, 1, i - 1, n)).toBe(16);
        expect(cardSlotY(i, n) - cardSlotY(i - 1, n)).toBe(3);
      }
    }
  });

  it('keeps up to 7 cards (11 at a pinch) inside the player zone, above the total', () => {
    for (let n = 1; n <= 11; n++) {
      const top = cardSlotY(0, n) - HALF_H;
      const bottom = cardSlotY(n - 1, n) + HALF_H;
      expect(top).toBeGreaterThanOrEqual(PLAYER_TOP);
      expect(top).toBeGreaterThanOrEqual(READOUT_Y + TEXT_H);
      expect(bottom).toBeLessThanOrEqual(TOTAL_Y);
      expect(cardSlotX(0, 1, 0, n) - HALF_W).toBeGreaterThanOrEqual(0);
      expect(cardSlotX(0, 1, n - 1, n) + HALF_W).toBeLessThanOrEqual(240);
    }
    expect(TOTAL_Y + TEXT_H).toBeLessThanOrEqual(CHIP_Y - 6);
    expect(CHIP_Y + 6).toBeLessThanOrEqual(BOOK_TOP);
  });

  it('keeps split hands apart, mirrored and on screen for up to 7 cards each', () => {
    for (let n = 1; n <= 7; n++) {
      expect(cardSlotX(0, 2, 0, n) - HALF_W).toBeGreaterThanOrEqual(0);
      expect(cardSlotX(1, 2, n - 1, n) + HALF_W).toBeLessThanOrEqual(240);
      expect(cardSlotX(0, 2, n - 1, n) + HALF_W).toBeLessThan(cardSlotX(1, 2, 0, n) - HALF_W);
      for (let i = 0; i < n; i++) {
        expect(cardSlotX(0, 2, i, n) + cardSlotX(1, 2, n - 1 - i, n)).toBe(HAND_X * 2);
      }
      // Tightened or not, the rank in the corner (9 px) is never covered.
      expect(fanGap(n, 2)).toBeGreaterThanOrEqual(10);
    }
    expect(fanGap(5, 2)).toBe(16);
  });

  it('cardSlot writes both coordinates into the object it is given', () => {
    const out = { x: 0, y: 0 };
    expect(cardSlot(1, 2, 1, 3, out)).toBe(out);
    expect(out).toEqual({ x: cardSlotX(1, 2, 1, 3), y: cardSlotY(1, 3) });
    expect(cardSlot(0, 1, 0, 1)).toEqual({ x: 120, y: 172 });
  });

  it('uses whole pixels everywhere', () => {
    for (let n = 1; n <= 11; n++) {
      for (let i = 0; i < n; i++) {
        expect(Number.isInteger(dealerCardX(i, n))).toBe(true);
        expect(Number.isInteger(cardSlotX(0, 1, i, n))).toBe(true);
        expect(Number.isInteger(cardSlotX(1, 2, i, n))).toBe(true);
        expect(Number.isInteger(cardSlotY(i, n))).toBe(true);
      }
    }
  });
});

describe('tag card', () => {
  it('fits the player zone at 2× with its timer bar', () => {
    expect(TAG_Y - (CARD_H * TAG_SCALE) / 2).toBeGreaterThanOrEqual(PLAYER_TOP);
    expect(TAG_Y + (CARD_H * TAG_SCALE) / 2).toBeLessThan(TAG_BAR_Y);
    expect(TAG_BAR_Y + TAG_BAR_H).toBeLessThanOrEqual(BOOK_TOP);
  });
});

describe('easeOut', () => {
  it('runs 0 to 1, fast first, and clamps', () => {
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(3)).toBe(1);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});
