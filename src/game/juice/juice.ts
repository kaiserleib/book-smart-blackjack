import { INSURANCE_ITEM, itemName } from '../../content/book';
import type { GameEvents } from '../../engine/events';
import { createRng, type Rng } from '../../engine/rng';
import { DEALER_X, DEALER_Y, HAND_Y, fxFor, handX } from '../../gfx/fx/fxSystem';
import { RAMP } from '../../gfx/fx/particles';
import { ALERT, BRASS, CREAM, OUTLINE } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { getCompiled } from '../../gfx/spriteCache';
import { WORLD_W } from '../../sim/types';
import type { DrawLayer, System, World } from '../../sim/world';

export const STAMPS_Z = 75;
export const SPOTLIGHT_Z = 90;

// Timings and sizes from docs/art-direction.md → "Motion and juice".
export const TICK_TIME = 0.5;
export const TICK_POP = 0.1;
export const STAMP_POP = 0.12;
const STAMP_SETTLE = 0.06;
/**
 * The stamp lands on the hand at full strength, then thins to a ghost so the cards (and a
 * bust hand's third card) can be read under it for the rest of the round.
 */
export const STAMP_HOLD = 0.6;
export const STAMP_FADE = 0.25;
export const STAMP_GHOST = 0.3;
/** Two 60 Hz frames, less a hair so a third tick never shows it. */
export const FLASH_TIME = 2 / 60 - 0.001;
export const CHIP_SLIDE = 0.3;
/** The second chip of a blackjack leaves this long after the first. */
const CHIP_GAP = 0.08;
export const BET_Y = 216;
export const SPOT_TIME = 0.6;
export const SPOT_R = 60;
/** How dark the room gets: what is outside the circle keeps 20% of its light. */
const SPOT_DIM = 0.8;
export const OUT_X = 120;
// Low on the hand, over its total and chip: clear of the mistake chart's caption (y 226).
export const OUT_Y = 208;
export const CASCADE_CHIPS = 40;
export const CASCADE_TIME = 1.5;
/** Each chip's own fall; the rest of CASCADE_TIME is the stagger between them. */
const CASCADE_FALL = 0.9;
export const RING_TIME = 0.5;
export const RING_X = 120;
export const RING_Y = 266;
/** The right-hand end of the lesson progress bar (x 6–170 in the top row). */
export const BAR_END_X = 170;
export const BAR_END_Y = 8;

/** Stamp and tick slots: one per player hand, and one for the dealer (insurance). */
const SLOT_DEALER = 2;
const SLOTS = 3;
/** Two hands, two chips each when both are blackjacks' worth. */
const CHIP_SLOTS = 4;
const OFF = -1;

/**
 * Everything on screen, as start times in `w.time` seconds (`OFF` when not showing) and the
 * spot each was aimed at when its event arrived. Read it in tests; only this module writes it.
 */
export interface Juice {
  readonly rng: Rng;
  /** `stamp_wrong`, by slot: hand 0, hand 1, dealer. */
  readonly stampT: Float64Array;
  readonly stampX: Float32Array;
  readonly stampY: Float32Array;
  /** `icon_tick`, by the same slots. */
  readonly tickT: Float64Array;
  readonly tickX: Float32Array;
  readonly tickY: Float32Array;
  flashT: number;
  /** Payout chips: where each comes to rest. */
  readonly chipT: Float64Array;
  readonly chipX: Float32Array;
  readonly chipY: Float32Array;
  spotT: number;
  spotX: number;
  spotY: number;
  ringT: number;
  cascadeT: number;
  readonly cascadeX: Float32Array;
  readonly cascadeDelay: Float32Array;
  readonly cascadeDrift: Float32Array;
}

const states = new WeakMap<World, Juice>();

/** The juice state of a world `juiceModule.init` ran on, if any. */
export function juiceFor(w: World): Juice | undefined {
  return states.get(w);
}

function createJuice(seed: string): Juice {
  return {
    rng: createRng(`${seed}#juice`),
    stampT: new Float64Array(SLOTS).fill(OFF),
    stampX: new Float32Array(SLOTS),
    stampY: new Float32Array(SLOTS),
    tickT: new Float64Array(SLOTS).fill(OFF),
    tickX: new Float32Array(SLOTS),
    tickY: new Float32Array(SLOTS),
    flashT: OFF,
    chipT: new Float64Array(CHIP_SLOTS).fill(OFF),
    chipX: new Float32Array(CHIP_SLOTS),
    chipY: new Float32Array(CHIP_SLOTS),
    spotT: OFF,
    spotX: 0,
    spotY: 0,
    ringT: OFF,
    cascadeT: OFF,
    cascadeX: new Float32Array(CASCADE_CHIPS),
    cascadeDelay: new Float32Array(CASCADE_CHIPS),
    cascadeDrift: new Float32Array(CASCADE_CHIPS),
  };
}

/** How many of a slot array are showing. */
export function showing(times: Float64Array): number {
  let n = 0;
  for (let i = 0; i < times.length; i++) if ((times[i] as number) !== OFF) n++;
  return n;
}

// Payloads are shared and frozen so reacting to an event allocates nothing.
const SHAKE_WRONG = Object.freeze({ mag: 3, dur: 0.25 });
const HAPTIC_LIGHT = Object.freeze({ kind: 'light' as const });
const HAPTIC_HEAVY = Object.freeze({ kind: 'heavy' as const });

/** Half the width of a hand of `n` cards, 16 px apart (the dealer's are 26 px apart). */
function halfSpan(cards: number, step: number): number {
  return (24 + step * Math.max(0, cards - 1)) / 2;
}

function clearHand(s: Juice): void {
  s.stampT.fill(OFF);
  s.tickT.fill(OFF);
  s.chipT.fill(OFF);
  s.flashT = OFF;
}

function clearAll(s: Juice): void {
  clearHand(s);
  s.spotT = OFF;
  s.ringT = OFF;
  s.cascadeT = OFF;
}

function onDecisionGraded(w: World, s: Juice, p: GameEvents['decisionGraded']): void {
  const t = w.table;
  const n = t.hands.length;
  const dealer = p.item === INSURANCE_ITEM;
  const slot = dealer ? SLOT_DEALER : p.hand === 1 ? 1 : 0;
  const x = dealer ? DEALER_X : handX(p.hand, n);
  const y = dealer ? DEALER_Y : HAND_Y;
  if (!p.right) {
    s.stampT[slot] = w.time;
    s.stampX[slot] = x;
    s.stampY[slot] = y;
    s.tickT[slot] = OFF;
    s.flashT = w.time;
    w.events.emit('shake', SHAKE_WRONG);
    w.events.emit('haptic', HAPTIC_HEAVY);
    return;
  }
  const cards = dealer ? t.dealer.length : (t.hands[p.hand]?.cards.length ?? 2);
  const reach = halfSpan(cards, dealer ? 26 : 16) + 8;
  // The left hand of a split gets its tick on the outside, clear of the right hand.
  const side = !dealer && n > 1 && p.hand === 0 ? -1 : 1;
  s.tickT[slot] = w.time;
  s.tickX[slot] = Math.max(8, Math.min(WORLD_W - 8, x + side * reach));
  s.tickY[slot] = y;
  w.events.emit('haptic', HAPTIC_LIGHT);
}

function onHandSettled(w: World, s: Juice, p: GameEvents['handSettled']): void {
  if (p.result !== 'win' && p.result !== 'blackjack') return;
  const hand = p.hand === 1 ? 1 : 0;
  const x = handX(hand, w.table.hands.length);
  const chips = p.result === 'blackjack' ? 2 : 1;
  for (let k = 0; k < chips; k++) {
    const i = hand * 2 + k;
    s.chipT[i] = w.time + k * CHIP_GAP;
    s.chipX[i] = x;
    // Stacked on the bet chip the table view draws at BET_Y.
    s.chipY[i] = BET_Y - 2 * (k + 1);
  }
}

function onWalkedOut(w: World, s: Juice): void {
  const t = w.table;
  s.spotT = w.time;
  s.spotX = handX(t.active === 1 ? 1 : 0, t.hands.length);
  s.spotY = HAND_Y;
}

/** A test with nothing wrong in it: every decision and every count check right. */
export function flawlessTest(w: World): boolean {
  const l = w.lesson;
  return l.spec.kind === 'test' && l.decisions === l.right && l.checks === l.checksRight;
}

function onRunOver(w: World, s: Juice, p: GameEvents['runOver']): void {
  if (!p.victory) return;
  // Without the fx module there is no particle pool, and the sparks are skipped.
  fxFor(w)?.sparks(12, BAR_END_X, BAR_END_Y, Math.PI / 2, Math.PI * 0.6, RAMP.brass, 80);
  if (!flawlessTest(w)) return;
  s.cascadeT = w.time;
  const lane = WORLD_W / CASCADE_CHIPS;
  for (let i = 0; i < CASCADE_CHIPS; i++) {
    // One chip per lane, so the fall covers the width however the rng lands.
    s.cascadeX[i] = (i + s.rng.range(0.2, 0.8)) * lane;
    s.cascadeDelay[i] = s.rng.range(0, CASCADE_TIME - CASCADE_FALL);
    s.cascadeDrift[i] = s.rng.range(-14, 14);
  }
}

function onItemGraded(w: World, s: Juice, p: GameEvents['itemGraded']): void {
  if (p.to !== 5 || p.from >= 5) return;
  // Mastery happens a handful of times a session: one small payload is fine here.
  w.events.emit('toast', { text: 'MASTERED: ' + itemName(p.item) });
  s.ringT = w.time;
}

export function initJuice(w: World): void {
  const s = createJuice(w.run.seed);
  states.set(w, s);
  const ev = w.events;
  ev.on('runStarted', () => clearAll(s));
  ev.on('handStarted', () => clearHand(s));
  ev.on('decisionGraded', (p) => onDecisionGraded(w, s, p));
  ev.on('handSettled', (p) => onHandSettled(w, s, p));
  ev.on('walkedOut', () => onWalkedOut(w, s));
  ev.on('runOver', (p) => onRunOver(w, s, p));
  ev.on('itemGraded', (p) => onItemGraded(w, s, p));
}

/** Retires what has run its course, so the state says what is on screen. */
export const juiceSystem: System = {
  name: 'juice',
  update(w) {
    const s = states.get(w);
    if (!s) return;
    const now = w.time;
    for (let i = 0; i < SLOTS; i++) {
      const t = s.tickT[i] as number;
      if (t !== OFF && now - t >= TICK_TIME) s.tickT[i] = OFF;
    }
    // The insurance stamp sits on the dealer's upcard, which the hand is then played
    // against: it goes when the feedback does.
    const phase = w.table.phase;
    if (w.phase === 'play' && phase !== 'feedback' && phase !== 'insurance') {
      s.stampT[SLOT_DEALER] = OFF;
    }
    if (s.flashT !== OFF && now - s.flashT >= FLASH_TIME) s.flashT = OFF;
    if (s.ringT !== OFF && now - s.ringT >= RING_TIME) s.ringT = OFF;
    if (s.cascadeT !== OFF && now - s.cascadeT >= CASCADE_TIME) s.cascadeT = OFF;
  },
};

// --- Drawing ---

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const FLASH_COLOR = rgba(ALERT.dark, 0.3);
const RING_COLORS: readonly string[] = [BRASS.hot, BRASS.light, BRASS.light, BRASS.base];

/** Scale of something slammed down: `from`× at 0, 1× from `dur` on, speeding up as it lands. */
export function popScale(t: number, dur: number, from = 2): number {
  if (t >= dur) return 1;
  const k = t <= 0 ? 0 : t / dur;
  return from - (from - 1) * k * k;
}

/** A sprite about its anchor at any scale, in whole pixels (the renderer only draws 1×). */
function spriteScaled(r: Renderer, id: string, x: number, y: number, scale: number): void {
  if (scale === 1) {
    r.sprite(id, x, y);
    return;
  }
  const c = getCompiled(id);
  if (!c) return;
  const w = Math.round(c.w * scale);
  const h = Math.round(c.h * scale);
  const dx = Math.round(x + r.shakeX) - Math.round(c.ox * scale);
  const dy = Math.round(y + r.offsetY + r.shakeY) - Math.round(c.oy * scale);
  r.ctx.drawImage(c.sheet, 0, 0, c.w, c.h, dx, dy, w, h);
}

const keyed = new Map<string, HTMLCanvasElement>();

/**
 * The stamp with a 1 px cream keyline, built once. The stamps are thin red lines, and
 * without it they tangle with the pips of the cards they land on.
 */
function keyedStamp(id: string): HTMLCanvasElement | null {
  const hit = keyed.get(id);
  if (hit) return hit;
  const c = getCompiled(id);
  if (!c) return null;
  const out = document.createElement('canvas');
  out.width = c.w + 2;
  out.height = c.h + 2;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  for (let dy = 0; dy <= 2; dy++) {
    for (let dx = 0; dx <= 2; dx++) ctx.drawImage(c.sheet, 0, 0, c.w, c.h, dx, dy, c.w, c.h);
  }
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = CREAM.light;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(c.sheet, 0, 0, c.w, c.h, 1, 1, c.w, c.h);
  keyed.set(id, out);
  return out;
}

/** How solid a hand's stamp is, `t` seconds after it landed. */
export function stampAlpha(t: number): number {
  if (t <= STAMP_HOLD) return 1;
  const k = Math.min(1, (t - STAMP_HOLD) / STAMP_FADE);
  return 1 - (1 - STAMP_GHOST) * k;
}

function drawStamp(r: Renderer, id: string, x: number, y: number, t: number, a = 1): void {
  const c = getCompiled(id);
  const img = keyedStamp(id);
  if (!c || !img) return;
  if (a < 1) {
    r.ctx.globalAlpha = a;
    drawStamp(r, id, x, y, t);
    r.ctx.globalAlpha = 1;
    return;
  }
  const scale = popScale(t, STAMP_POP);
  // The 1 px settle: it lands a pixel deep, then sits back.
  const dip = t >= STAMP_POP && t < STAMP_POP + STAMP_SETTLE ? 1 : 0;
  const dx = Math.round(x + r.shakeX) - Math.round((c.ox + 1) * scale);
  const dy = Math.round(y + dip + r.offsetY + r.shakeY) - Math.round((c.oy + 1) * scale);
  r.ctx.drawImage(img, dx, dy, Math.round(img.width * scale), Math.round(img.height * scale));
}

function drawStamps(w: World, r: Renderer, alpha: number): void {
  const s = states.get(w);
  if (!s) return;
  // `alpha` is how far this frame is past the last tick.
  const now = w.time + alpha / 60;

  for (let i = 0; i < CHIP_SLOTS; i++) {
    const t0 = s.chipT[i] as number;
    if (t0 === OFF || now < t0) continue;
    const k = Math.min(1, (now - t0) / CHIP_SLIDE);
    const e = 1 - (1 - k) * (1 - k);
    const x = DEALER_X + ((s.chipX[i] as number) - DEALER_X) * e;
    const y = DEALER_Y + ((s.chipY[i] as number) - DEALER_Y) * e;
    r.sprite('chip_bet', x, y);
  }

  for (let i = 0; i < SLOTS; i++) {
    const t0 = s.tickT[i] as number;
    if (t0 === OFF || now - t0 >= TICK_TIME) continue;
    const x = s.tickX[i] as number;
    const y = s.tickY[i] as number;
    spriteScaled(r, 'icon_tick', x, y, popScale(now - t0, TICK_POP));
  }

  for (let i = 0; i < SLOTS; i++) {
    const t0 = s.stampT[i] as number;
    if (t0 === OFF) continue;
    const t = now - t0;
    drawStamp(r, 'stamp_wrong', s.stampX[i] as number, s.stampY[i] as number, t, stampAlpha(t));
  }

  if (s.ringT !== OFF) {
    const k = (now - s.ringT) / RING_TIME;
    if (k < 1) {
      const e = 1 - (1 - k) * (1 - k);
      const color = RING_COLORS[Math.min(3, (k * 4) | 0)] as string;
      const rad = 6 + 44 * e;
      r.circle(RING_X, RING_Y, rad, color, false);
      r.circle(RING_X, RING_Y, rad - 1, color, false);
      if (k > 0.2) r.circle(RING_X, RING_Y, rad * 0.6, RING_COLORS[3] as string, false);
    }
  }

  // The system retires it after two ticks.
  if (s.flashT !== OFF) {
    // Past the edges, so the shake and the bands on tall phones are covered too.
    r.rect(-4, -r.offsetY - 4, r.width + 8, r.height + 8, FLASH_COLOR);
  }
}

// Half-width of the spotlight's hole on each row, worked out once.
const SPOT_HALF = new Int16Array(SPOT_R * 2 + 1);
for (let dy = -SPOT_R; dy <= SPOT_R; dy++) {
  SPOT_HALF[dy + SPOT_R] = Math.round(Math.sqrt(SPOT_R * SPOT_R - dy * dy));
}

/** A dark sheet with a round hole at (cx, cy), in whole-pixel rows. */
function drawDarkness(r: Renderer, cx: number, cy: number, a: number): void {
  const ctx = r.ctx;
  const left = -4;
  const right = r.width + 4;
  const top = -r.offsetY - 4;
  const bottom = r.height - r.offsetY + 4;
  ctx.globalAlpha = a;
  r.rect(left, top, right - left, cy - SPOT_R - top, OUTLINE);
  r.rect(left, cy + SPOT_R + 1, right - left, bottom - (cy + SPOT_R + 1), OUTLINE);
  for (let dy = -SPOT_R; dy <= SPOT_R; dy++) {
    const half = SPOT_HALF[dy + SPOT_R] as number;
    r.rect(left, cy + dy, cx - half - left, 1, OUTLINE);
    r.rect(cx + half + 1, cy + dy, right - (cx + half + 1), 1, OUTLINE);
  }
  ctx.globalAlpha = 1;
}

function drawSpotlight(w: World, r: Renderer, alpha: number): void {
  const s = states.get(w);
  if (!s) return;
  const now = w.time + alpha / 60;

  if (s.spotT !== OFF) {
    const t = now - s.spotT;
    drawDarkness(r, s.spotX, s.spotY, SPOT_DIM * Math.min(1, Math.max(0, t / SPOT_TIME)));
    if (t >= SPOT_TIME) drawStamp(r, 'stamp_out', OUT_X, OUT_Y, t - SPOT_TIME);
  }

  if (s.cascadeT !== OFF) {
    const t = now - s.cascadeT;
    // The height of the screen, bands included, from just above it to just below.
    const y0 = -r.offsetY - 8;
    const fall = r.height + 16;
    for (let i = 0; i < CASCADE_CHIPS; i++) {
      const k = (t - (s.cascadeDelay[i] as number)) / CASCADE_FALL;
      if (k <= 0 || k >= 1) continue;
      // Mostly steady with a little gathering speed, so the chips read as falling, not sliding.
      const e = k * (0.6 + 0.4 * k);
      const x = (s.cascadeX[i] as number) + (s.cascadeDrift[i] as number) * k;
      r.sprite('chip_bet', x, y0 + fall * e);
    }
  }
}

export const juiceLayers: readonly DrawLayer[] = [
  { name: 'stamps', z: STAMPS_Z, draw: drawStamps },
  { name: 'spotlight', z: SPOTLIGHT_Z, draw: drawSpotlight },
];
