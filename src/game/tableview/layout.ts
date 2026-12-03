// Where everything on the felt goes (docs/design.md → "What is on the table"). Pure:
// no world, no drawing. Positions are card centres in playfield px.

export const DEALER_X = 120;
export const DEALER_Y = 102;
/** Under the dealer's cards, above the insurance line. */
export const DEALER_TOTAL_Y = 120;
const DEALER_GAP = 26;
/** From the fifth card on, so a long draw stays between the tray and the shoe. */
const DEALER_GAP_TIGHT = 14;
const DEALER_WIDE_CARDS = 4;

export const TRAY_X = 22;
export const TRAY_Y = 102;
export const SHOE_X = 216;
export const SHOE_Y = 102;
/** The mouth of the shoe: where a dealt card starts its slide. */
export const SHOE_MOUTH_X = 206;
export const SHOE_MOUTH_Y = 104;

export const HAND_X = 120;
export const HAND_Y = 172;
const SPLIT_X0 = 66;
const SPLIT_X1 = 174;
const FAN_GAP = 16;
const FAN_DROP = 3;
/** A longer hand drops less per card, so it still ends above the total. */
const FAN_DROP_LONG = 2;
const FAN_LONG = 8;
/** Widest a fan may get (first centre to last centre): one hand, and each of two. */
const FAN_SPAN = 208;
const FAN_SPAN_SPLIT = 80;

export const TOTAL_Y = 200;
export const UNDERLINE_Y = 208;
export const CHIP_Y = 216;
/** A doubled bet is two chips, one this far below `CHIP_Y` and one this far above. */
export const CHIP_STACK_DY = 1;

export const READOUT_X = 120;
export const READOUT_Y = 136;

export const TAG_X = 120;
export const TAG_Y = 168;
export const TAG_SCALE = 2;
export const TAG_BAR_Y = 206;
export const TAG_BAR_W = 48;
export const TAG_BAR_H = 3;

function dealerOffset(i: number): number {
  return i < DEALER_WIDE_CARDS
    ? i * DEALER_GAP
    : (DEALER_WIDE_CARDS - 1) * DEALER_GAP + (i - DEALER_WIDE_CARDS + 1) * DEALER_GAP_TIGHT;
}

/** Centre x of the dealer's card `i` of `n`. The row is centred on `DEALER_X`. */
export function dealerCardX(i: number, n: number): number {
  return DEALER_X - (dealerOffset(Math.max(0, n - 1)) >> 1) + dealerOffset(i);
}

/** Centre x of a player hand: one hand in the middle, two either side after a split. */
export function handCentre(handIndex: number, handCount: number): number {
  if (handCount < 2) return HAND_X;
  return handIndex === 0 ? SPLIT_X0 : SPLIT_X1;
}

/** Px between cards in a fan of `n`: 16, tightened only when the fan would outgrow its room. */
export function fanGap(n: number, handCount: number): number {
  if (n < 2) return FAN_GAP;
  const span = handCount < 2 ? FAN_SPAN : FAN_SPAN_SPLIT;
  return Math.min(FAN_GAP, Math.floor(span / (n - 1)));
}

/** Centre x of card `i` of `n` in a player hand. */
export function cardSlotX(handIndex: number, handCount: number, i: number, n: number): number {
  const gap = fanGap(n, handCount);
  return handCentre(handIndex, handCount) - ((gap * Math.max(0, n - 1)) >> 1) + gap * i;
}

/**
 * Centre y of card `i` of `n` in a player hand. Each card sits lower than the last, and
 * the fan as a whole is centred on `HAND_Y`, so a long hand grows up as well as down
 * and never reaches the total under it.
 */
export function cardSlotY(i: number, n: number): number {
  const drop = n >= FAN_LONG ? FAN_DROP_LONG : FAN_DROP;
  return HAND_Y - ((drop * Math.max(0, n - 1)) >> 1) + drop * i;
}

export interface Slot {
  x: number;
  y: number;
}

/** Card `i` of `n` in player hand `handIndex` of `handCount`, written into `out`. */
export function cardSlot(
  handIndex: number,
  handCount: number,
  i: number,
  n: number,
  out: Slot = { x: 0, y: 0 },
): Slot {
  out.x = cardSlotX(handIndex, handCount, i, n);
  out.y = cardSlotY(i, n);
  return out;
}

/** 0 → 1, fast then slow. */
export function easeOut(p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - (1 - p) * (1 - p);
}
