import { createRng } from '../engine/rng';
import { drawText, getFont, measure } from '../gfx/font';
import {
  ACTION_RAMPS,
  ALERT,
  BRASS,
  BURGUNDY,
  CREAM,
  CYAN,
  FELT,
  INK,
  PINK,
  SHADE,
  UI,
  VIOLET,
  WOOD,
  type ColorRamp,
} from '../gfx/palette';
import type { Renderer, TextOpts } from '../gfx/renderer';
import { getCompiled } from '../gfx/spriteCache';
import { drawCursor, drawWindow } from '../gfx/ui';
import type { MenuItem } from './menu';

export const TEXT = UI.text;
export const DIM = UI.textDim;
export const GOLD = UI.textGold;
export const ITEM = CREAM.light;

// The scaffold's scenes still pass its neon ramps and colours. They are read as "the
// default" here so the old menus take the theme untouched; T19 stops passing them.
const SCAFFOLD_ACCENTS: ReadonlySet<ColorRamp> = new Set([PINK, CYAN, VIOLET]);
const SCAFFOLD_TEXT: Readonly<Record<string, string>> = { [PINK.light]: BURGUNDY.hot };

/** Darkens everything drawn so far (overlays over a frozen scene). */
export function dim(r: Renderer, alpha = 0.6): void {
  const ctx = r.ctx;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = SHADE;
  ctx.fillRect(0, 0, r.width, r.height);
  ctx.globalAlpha = 1;
}

/**
 * Menu window: a burgundy panel with a brass border and pixel-cut corners.
 * (x, y, w, h) is the outer box. `accent` swaps the brass border for another ramp's base.
 */
export function drawPanel(
  r: Renderer,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: ColorRamp = BRASS,
): void {
  drawWindow(r, x, y, w, h, SCAFFOLD_ACCENTS.has(accent) ? UI.border : accent.base);
}

/** The focus frame for an item with no plate of its own: a brass border on burgundy. */
export function drawSelectBar(
  r: Renderer,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
): void {
  // A slow breath between two brasses, stepped so it stays on the palette.
  const edge = Math.floor(t * 2.5) % 2 === 0 ? UI.select : BRASS.hot;
  r.rect(x + 1, y, w - 2, h, edge);
  r.rect(x, y + 1, w, h - 2, edge);
  r.rect(x + 1, y + 1, w - 2, h - 2, BURGUNDY.base);
  r.rect(x + 1, y + 1, w - 2, 1, BURGUNDY.light);
  r.rect(x + 1, y + h - 2, w - 2, 1, BURGUNDY.dark);
}

export type ButtonTone = 'wood' | 'hit' | 'stand' | 'double' | 'split' | 'alert';

const TONE_RAMPS: Readonly<Record<ButtonTone, ColorRamp>> = {
  wood: WOOD,
  ...ACTION_RAMPS,
  alert: ALERT,
};

export interface ButtonOpts {
  focused: boolean;
  pressed?: boolean;
  /** Seconds, for the cursor's blink. */
  t: number;
  color?: string;
  /** 50% dimmed, and no cursor even when focused. */
  disabled?: boolean;
  /** Swaps the face ramp: the four action colours, or `alert`. Default `wood`. */
  tone?: ButtonTone;
  /** Drawn right-aligned inside the button (settings rows). */
  value?: string;
  valueColor?: string;
  /** No plate behind an unfocused item (lists drawn straight on a backdrop). */
  bare?: boolean;
}

/** Vertical position of ui-font text centred in a box `h` tall. */
export function textY(y: number, h: number): number {
  return y + Math.floor((h - 8) / 2);
}

function drawPlate(r: Renderer, it: MenuItem, ramp: ColorRamp, o: ButtonOpts): void {
  const edge = o.focused ? UI.select : ramp.outline;
  r.rect(it.x + 1, it.y, it.w - 2, it.h, edge);
  r.rect(it.x, it.y + 1, it.w, it.h - 2, edge);
  // A dark ring inside the brass one, so the focus border reads on the cream and brass faces too.
  const inset = o.focused ? 2 : 1;
  const x = it.x + inset;
  const y = it.y + inset;
  const w = it.w - inset * 2;
  const h = it.h - inset * 2;
  if (o.focused) r.rect(x - 1, y - 1, w + 2, h + 2, ramp.outline);
  r.rect(x, y, w, h, o.pressed ? ramp.dark : ramp.base);
  r.rect(x, y, w, 1, o.pressed ? ramp.base : ramp.light);
  r.rect(x, y + h - 2, w, 2, o.pressed ? ramp.outline : ramp.dark);
}

// Reused for every label so drawing a menu doesn't allocate option objects.
const labelOpts: TextOpts = {};

function label(
  r: Renderer,
  str: string,
  x: number,
  y: number,
  align: TextOpts['align'],
  color: string,
  shadow: boolean,
): void {
  labelOpts.align = align;
  labelOpts.color = color;
  labelOpts.shadow = shadow;
  r.text(str, x, y, labelOpts);
}

/**
 * A menu item: a wooden plate (or a `tone` ramp) with its label and optional value.
 * Focused: a brass border and the cursor at its left edge. Pressed: the face darkens a
 * step and the label drops 1 px.
 */
export function drawButton(r: Renderer, it: MenuItem, text: string, o: ButtonOpts): void {
  const tone = o.tone ?? 'wood';
  const plated = !o.bare;
  if (o.disabled) r.ctx.globalAlpha = 0.5;
  if (plated) drawPlate(r, it, TONE_RAMPS[tone], o);
  else if (o.focused) drawSelectBar(r, it.x, it.y, it.w, it.h, o.t);
  // Cream and brass faces are too light for cream text: ink, with no shadow under it.
  const ink = plated && (tone === 'hit' || tone === 'split');
  const given = o.color === undefined ? undefined : (SCAFFOLD_TEXT[o.color] ?? o.color);
  const color = given ?? (ink ? INK : ITEM);
  const ty = textY(it.y, it.h) + (o.pressed ? 1 : 0);
  if (o.value === undefined) {
    label(r, text, it.x + it.w / 2, ty, 'center', color, !ink);
  } else {
    label(r, text, it.x + 8, ty, 'left', color, !ink);
    const vc = o.valueColor ?? (ink || given !== undefined ? color : GOLD);
    label(r, o.value, it.x + it.w - 8, ty, 'right', vc, !ink);
  }
  if (o.disabled) r.ctx.globalAlpha = 1;
  else if (o.focused) drawCursor(r, it.x, it.y + Math.floor(it.h / 2), o.t);
}

/** Where a slider row's pips sit: the right part of the item. */
export function pipRect(it: MenuItem, total: number): { x: number; w: number; pw: number } {
  const pw = 9;
  const w = total * pw + (total - 1) * 2;
  return { x: it.x + it.w - 8 - w, w, pw };
}

/** A settings row whose value is `lit` of `total` pips: brass studs in dark sockets. */
export function drawPipRow(
  r: Renderer,
  it: MenuItem,
  text: string,
  lit: number,
  total: number,
  o: ButtonOpts,
): void {
  drawButton(r, it, text, { ...o, value: '' });
  const ramp = TONE_RAMPS[o.tone ?? 'wood'];
  const s = pipRect(it, total);
  const y = it.y + (o.pressed ? 1 : 0) + Math.floor(it.h / 2) - 4;
  if (o.disabled) r.ctx.globalAlpha = 0.5;
  for (let i = 0; i < total; i++) {
    const x = s.x + i * (s.pw + 2);
    r.rect(x, y, s.pw, 8, ramp.outline);
    if (i >= lit) continue;
    r.rect(x + 1, y + 1, s.pw - 2, 6, o.focused ? BRASS.light : BRASS.base);
    r.rect(x + 1, y + 1, s.pw - 2, 1, BRASS.hot);
    r.rect(x + 1, y + 6, s.pw - 2, 1, BRASS.dark);
  }
  if (o.disabled) r.ctx.globalAlpha = 1;
}

/** Draws a sprite frame scaled by an integer, centred on its anchor. */
export function drawSpriteScaled(
  r: Renderer,
  id: string,
  x: number,
  y: number,
  scale: number,
  frame = 0,
): void {
  const c = getCompiled(id);
  if (!c) return;
  const f = ((Math.floor(frame) % c.frames) + c.frames) % c.frames;
  const dx = Math.round(x + r.shakeX) - c.ox * scale;
  const dy = Math.round(y + r.offsetY + r.shakeY) - c.oy * scale;
  r.ctx.drawImage(c.sheet, f * c.w, 0, c.w, c.h, dx, dy, c.w * scale, c.h * scale);
}

const bigCache = new Map<string, HTMLCanvasElement>();

/** A ramp as four top-to-bottom bands, lit from above. */
export function rampBands(a: ColorRamp): readonly string[] {
  return [a.hot, a.light, a.base, a.dark];
}

/** Top-to-bottom color bands for headings. */
export const BANDS_BRASS: readonly string[] = rampBands(BRASS);
export const BANDS_CREAM: readonly string[] = rampBands(CREAM);
export const BANDS_ALERT: readonly string[] = rampBands(ALERT);
const BANDS_BURGUNDY: readonly string[] = [CREAM.light, BURGUNDY.hot, BURGUNDY.hot, BURGUNDY.light];
// The scaffold's names, kept because its scenes import them.
export const BANDS_GOLD = BANDS_BRASS;
export const BANDS_CYAN = BANDS_CREAM;
export const BANDS_PINK = BANDS_BURGUNDY;

/** `str` scaled up with banded colors and a 1 px outline, cached. 1 px larger than the text all round. */
export function bigTextCanvas(
  str: string,
  scale: number,
  bands: readonly string[],
  outline: string = INK,
): HTMLCanvasElement {
  const key = `${str}|${scale}|${outline}|${bands.join()}`;
  let c = bigCache.get(key);
  if (c) return c;
  const f = getFont('ui');
  const w = Math.max(1, measure(str) * scale);
  const h = f.cellH * scale;
  const face = document.createElement('canvas');
  face.width = w;
  face.height = h;
  const fctx = face.getContext('2d');
  c = document.createElement('canvas');
  c.width = w + 2;
  c.height = h + 2;
  const ctx = c.getContext('2d');
  if (!fctx || !ctx) return c;
  fctx.imageSmoothingEnabled = false;
  ctx.imageSmoothingEnabled = false;
  for (let oy = 0; oy <= 2; oy++) {
    for (let ox = 0; ox <= 2; ox++) {
      if (ox === 1 && oy === 1) continue;
      drawText(ctx, str, ox, oy, { scale, shadow: false, color: outline });
    }
  }
  drawText(fctx, str, 0, 0, { scale, shadow: false, color: '#ffffff' });
  // source-atop, not source-in: the latter erases everything outside each band's rect.
  fctx.globalCompositeOperation = 'source-atop';
  // Caps sit in rows 1..6 of the 8 px cell; band across those.
  const top = scale;
  const capH = 6 * scale;
  for (let i = 0; i < bands.length; i++) {
    const y0 = i === 0 ? 0 : top + Math.floor((i * capH) / bands.length);
    const y1 = i === bands.length - 1 ? h : top + Math.floor(((i + 1) * capH) / bands.length);
    fctx.fillStyle = bands[i] as string;
    fctx.fillRect(0, y0, w, y1 - y0);
  }
  ctx.drawImage(face, 1, 1);
  if (bigCache.size > 64) bigCache.clear();
  bigCache.set(key, c);
  return c;
}

/** Scaled-up heading with a banded vertical gradient and a 1 px outline, centred on `cx`. */
export function drawBigText(
  r: Renderer,
  str: string,
  cx: number,
  y: number,
  scale: number,
  bands: readonly string[],
  outline: string = INK,
): void {
  const c = bigTextCanvas(str, scale, bands, outline);
  r.ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(y + r.offsetY) - 1);
}

export function bigTextWidth(str: string, scale: number): number {
  return measure(str) * scale + 2;
}

// The menu felt is laid out once, from its own rng (never world.rng): presentation only.
const FELT_W = 240;
const FELT_H = 520;
const SPECKS = 220;
const speckX = new Uint16Array(SPECKS);
const speckY = new Uint16Array(SPECKS);

// Shimmer: bands of short dashes lying along down-left diagonals, drifting down-right.
const SHIMMER_SPEED = 6;
const BAND_GAP = 190;
const BAND_HALF = 9;
const DASHES = 44;
const BAND_COUNT = Math.ceil((FELT_W + FELT_H) / BAND_GAP) + 1;
const dashX = new Int16Array(DASHES);
const dashOff = new Int16Array(DASHES);
const dashLen = new Uint8Array(DASHES);

{
  const rng = createRng('menu-felt');
  for (let i = 0; i < SPECKS; i++) {
    speckX[i] = rng.int(0, FELT_W - 1);
    speckY[i] = rng.int(0, FELT_H - 1);
  }
  for (let i = 0; i < DASHES; i++) {
    dashX[i] = rng.int(-2, FELT_W - 1);
    // Two draws, so the dashes bunch toward the middle of the band and thin out at its edges.
    dashOff[i] = rng.int(-BAND_HALF, BAND_HALF) + rng.int(-BAND_HALF, BAND_HALF);
    dashLen[i] = rng.int(2, 4);
  }
}

const RAIL_H = 6;

/** Menu backdrop: dark felt with speckle, a slow diagonal shimmer and the rail. `t` in seconds. */
export function drawBackdrop(r: Renderer, t: number): void {
  const w = r.width;
  const h = r.height;
  r.rect(0, 0, w, h, FELT.dark);
  for (let i = 0; i < SPECKS; i++) {
    const y = speckY[i]!;
    if (y < h) r.rect(speckX[i]!, y, 1, 1, FELT.outline);
  }
  const drift = Math.floor(t * SHIMMER_SPEED) % BAND_GAP;
  for (let b = 0; b < BAND_COUNT; b++) {
    // A band is the line x + y = c.
    const c = drift + b * BAND_GAP;
    for (let i = 0; i < DASHES; i++) {
      const x = dashX[i]!;
      const y = c - x + dashOff[i]!;
      if (y > RAIL_H && y < h) r.rect(x, y, dashLen[i]!, 1, FELT.base);
    }
  }
  // The table's rail along the top edge, lit from above, with its brass trim under it.
  r.rect(0, 0, w, RAIL_H, WOOD.base);
  r.rect(0, 0, w, 1, WOOD.light);
  r.rect(0, RAIL_H - 1, w, 1, WOOD.dark);
  r.rect(0, RAIL_H, w, 1, BRASS.base);
  r.rect(0, RAIL_H + 1, w, 1, SHADE);
}
