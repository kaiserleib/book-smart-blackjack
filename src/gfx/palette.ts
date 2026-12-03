// SNES BGR555: 5 bits per channel, so every channel is a multiple of 8 (0..248).
// Material ramps run outline → dark → base → light → hot with the light source at the top-left.
// The outline is a dark shade of the ramp's own hue, never pure black.
// These values are a starting kit: the art ticket replaces them per docs/art-direction.md.

function q(v: number): number {
  const c = Math.round(v / 8) * 8;
  return c < 0 ? 0 : c > 248 ? 248 : c;
}

/** One channel quantized to BGR555 (a multiple of 8 in 0..248), for code that works in numbers. */
export const snesChannel = q;

function hex2(v: number): string {
  return v.toString(16).padStart(2, '0');
}

/** Quantizes to 15-bit color: `snes('#2244a3')` or `snes(34, 68, 163)` → `'#2040a0'`. */
export function snes(hexOrR: string | number, g?: number, b?: number): string {
  let r: number;
  if (typeof hexOrR === 'string') {
    const m = /^#?([0-9a-f]{6})$/i.exec(hexOrR.trim());
    if (!m) throw new Error(`snes(): bad color "${hexOrR}"`);
    const n = parseInt(m[1] as string, 16);
    r = (n >> 16) & 255;
    g = (n >> 8) & 255;
    b = n & 255;
  } else {
    r = hexOrR;
  }
  return `#${hex2(q(r))}${hex2(q(g ?? 0))}${hex2(q(b ?? 0))}`;
}

/** True if `hex` is `#rrggbb` with every channel a multiple of 8. */
export function isSnesColor(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1] as string, 16);
  return ((n >> 16) & 7) === 0 && ((n >> 8) & 7) === 0 && (n & 7) === 0;
}

/** Linear blend of two colors, re-quantized. For building in-between ramp steps and gradients. */
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s: number) => ((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t;
  return snes(ch(16), ch(8), ch(0));
}

type Ramp = Readonly<Record<string, string>>;

function ramp<T extends Record<string, string>>(r: T): Readonly<T> {
  const out: Record<string, string> = {};
  for (const k in r) out[k] = snes(r[k] as string);
  return Object.freeze(out) as Readonly<T>;
}

/** Default sprite outline: a near-black violet, never pure black. */
export const OUTLINE = snes('#100818');
export const WHITE = snes('#f8f8f8');
export const BLACK = snes('#000000');
export const TRANSPARENT = 'transparent';

/** Key layout shared by every material ramp, so one sprite grid can be re-skinned by swapping ramps. */
export type ColorRamp = Readonly<{
  outline: string;
  dark: string;
  base: string;
  light: string;
  hot: string;
}>;

function ramp5(outline: string, dark: string, base: string, light: string, hot: string): ColorRamp {
  return ramp({ outline, dark, base, light, hot });
}

// Six hues around the wheel.
export const PINK = ramp5('#58083c', '#b01070', '#ff2a9d', '#ff80c8', '#ffd0ec');
export const ORANGE = ramp5('#581808', '#b84008', '#ff6c11', '#ffa858', '#ffe0b0');
export const YELLOW = ramp5('#583800', '#b88800', '#f9c80e', '#ffe870', '#fff8c8');
export const MINT = ramp5('#064830', '#10a068', '#3dffb0', '#98ffd8', '#e0fff0');
export const CYAN = ramp5('#063c58', '#1090b0', '#2de2e6', '#90f4f8', '#e0ffff');
export const VIOLET = ramp5('#281060', '#6028b8', '#9d4dff', '#c498ff', '#ecdcff');

// Accents.
export const MAGENTA = ramp5('#40085c', '#8800b0', '#d400ff', '#e878ff', '#f8d0ff');
export const BLUE = ramp5('#0c1860', '#1c38b0', '#3a6bff', '#88a8ff', '#d8e0ff');

/** Polished metal. */
export const CHROME = ramp5('#20244c', '#4a5078', '#9aa6c8', '#ccd4ec', '#f0f4ff');
/** Dull, unlit metal. */
export const STEEL = ramp5('#18182c', '#343850', '#585e78', '#8088a0', '#b0b8c8');

// --- Book Smart Blackjack (docs/art-direction.md → Palette) ---
/** Table felt and backgrounds. */
export const FELT = ramp5('#082818', '#0c3c28', '#10583c', '#18784c', '#30a070');
/** Rail, shoe, book cover. */
export const WOOD = ramp5('#281008', '#50240c', '#884818', '#b87030', '#e0a860');
/** Rail trim, gold, the split action, mastered cells. */
export const BRASS = ramp5('#402800', '#906000', '#d8a020', '#f8d058', '#fff4b8');
/** Vig's vest, the stand action, panels. */
export const BURGUNDY = ramp5('#30040c', '#600c1c', '#981830', '#c84058', '#f09098');
/** Cards, the hit action, text. */
export const CREAM = ramp5('#403828', '#a09070', '#e8dcc0', '#f8f0d8', '#fffff0');
/** Vig's feathers, the card back's pattern. */
export const CROW = ramp5('#080810', '#181828', '#303048', '#505878', '#8890b0');
/** Mistakes only. */
export const ALERT = ramp5('#500000', '#a00808', '#e82020', '#ff6858', '#ffc0b0');
/** Right answers. */
export const OKAY = ramp5('#084018', '#108830', '#30d058', '#88f098', '#d8ffd8');
/** The double action. */
export const DENIM = ramp5('#081840', '#183878', '#3870c8', '#78a8f0', '#d0e4ff');

/** Black suits and text on cream. */
export const INK = snes('#101018');
/** Red suits. */
export const CARD_RED = snes('#c81828');
/** Shadows on felt. */
export const SHADE = snes('#041810');

/** One ramp per action: the buttons and the chart use the same colours. */
export const ACTION_RAMPS = { hit: CREAM, stand: BURGUNDY, double: DENIM, split: BRASS } as const;

/** Heat-map tint by strength, 0 (new) to 5 (mastered). */
export const STRENGTH_TINTS: readonly string[] = [
  FELT.base,
  snes('#803028'),
  snes('#c06820'),
  snes('#d8b020'),
  snes('#f0d870'),
  BRASS.light,
];

/** Background darks. Backgrounds stay under ~35% brightness so sprites pop. */
export const VOID = ramp({
  void: '#0d0221',
  indigo: '#261447',
  grid: '#541388',
  haze: '#8a2ab0',
});

/** The flat base hues by name, for code that just needs "the cyan". */
export const HUES = ramp({
  pink: '#ff2a9d',
  magenta: '#d400ff',
  orange: '#ff6c11',
  yellow: '#f9c80e',
  mint: '#3dffb0',
  cyan: '#2de2e6',
  blue: '#3a6bff',
  violet: '#9d4dff',
  white: '#ffffff',
});

/** Menu windows and HUD: the card room's burgundy, brass and cream. */
export const UI = ramp({
  windowTop: BURGUNDY.dark,
  windowBottom: BURGUNDY.outline,
  border: BRASS.base,
  borderOuter: BURGUNDY.outline,
  borderShade: BURGUNDY.outline,
  text: CREAM.light,
  textDim: CREAM.dark,
  textGold: BRASS.light,
  textDebug: OKAY.light,
  textPink: BURGUNDY.hot,
  textCyan: DENIM.light,
  cursor: CREAM.light,
  select: BRASS.light,
  barBack: FELT.outline,
  barFill: BRASS.base,
  barHigh: BRASS.hot,
  barWarn: ALERT.base,
  shadow: INK,
});

/** Every named ramp, for the gallery and the quantization test. Append new ramps here. */
export const RAMPS: Readonly<Record<string, Ramp>> = {
  PINK,
  ORANGE,
  YELLOW,
  MINT,
  CYAN,
  VIOLET,
  MAGENTA,
  BLUE,
  CHROME,
  STEEL,
  VOID,
  HUES,
  UI,
  FELT,
  WOOD,
  BRASS,
  BURGUNDY,
  CREAM,
  CROW,
  ALERT,
  OKAY,
  DENIM,
  MISC: { OUTLINE, WHITE, BLACK, INK, CARD_RED, SHADE },
};
