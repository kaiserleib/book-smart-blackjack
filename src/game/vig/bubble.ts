// Vig's speech bubble: how much of a line is typed at a given moment, and the drawing.
// Pure, so the title screen can run the same bubble on its own clock.
import { CREAM, INK } from '../../gfx/palette';
import type { Renderer, TextOpts } from '../../gfx/renderer';

/** Characters typed per second. */
export const TYPE_RATE = 60;
/** After the last character: `HOLD_BASE + HOLD_PER_CHAR × characters` seconds, at most `HOLD_MAX`. */
export const HOLD_BASE = 1.2;
export const HOLD_PER_CHAR = 0.05;
export const HOLD_MAX = 5;

/** Text inset from the bubble's corner, and the `ui` font's row pitch. */
export const BUBBLE_PAD_X = 5;
export const BUBBLE_PAD_Y = 5;
export const BUBBLE_ROW_H = 9;
/** Where the tail leaves the left edge, below the bubble's top: level with Vig's beak. */
export const BUBBLE_TAIL_Y = 18;
const TAIL_LEN = 4;

/** Characters in a wrapped line (the spaces that became row breaks don't count). */
export function lineLength(rows: readonly string[]): number {
  let n = 0;
  for (let i = 0; i < rows.length; i++) n += (rows[i] as string).length;
  return n;
}

/** Seconds the bubble takes to type `chars` characters. */
export function typeTime(chars: number): number {
  return chars / TYPE_RATE;
}

/** Seconds the bubble stays once it has finished typing. */
export function holdTime(chars: number): number {
  return Math.min(HOLD_MAX, HOLD_BASE + HOLD_PER_CHAR * chars);
}

/** Seconds from the first character to the bubble closing. */
export function bubbleTime(chars: number): number {
  return typeTime(chars) + holdTime(chars);
}

/** Characters showing `elapsed` seconds after the line started. */
export function typedChars(chars: number, elapsed: number): number {
  if (elapsed <= 0) return 0;
  // The epsilon keeps a tick-summed clock (0.1 + 0.2 style) from landing one short.
  return Math.min(chars, Math.floor(elapsed * TYPE_RATE + 1e-6));
}

const TEXT: TextOpts = { color: INK, shadow: false };

// The row being typed is cut once per character, not once per frame.
let cutFrom = '';
let cutAt = -1;
let cut = '';

function partial(row: string, n: number): string {
  if (row !== cutFrom || n !== cutAt) {
    cutFrom = row;
    cutAt = n;
    cut = row.slice(0, n);
  }
  return cut;
}

/**
 * The bubble at (x, y), `w` × `h`, tail pointing left from `tailY` px below its top.
 * `lines` are the wrapped rows; the first `chars` characters of them are shown.
 */
export function drawBubble(
  r: Renderer,
  lines: readonly string[],
  x: number,
  y: number,
  w: number,
  h: number,
  chars = Infinity,
  tailY = BUBBLE_TAIL_Y,
): void {
  r.rect(x, y, w, h, INK);
  r.rect(x + 1, y + 1, w - 2, h - 2, CREAM.light);
  // Tail: an ink wedge with a cream one a pixel smaller laid over it, opening the border.
  const ty = y + tailY;
  for (let i = 0; i < TAIL_LEN; i++) {
    const half = TAIL_LEN - i;
    r.rect(x - 1 - i, ty - half, 1, half * 2 + 1, INK);
  }
  r.rect(x - 1 - TAIL_LEN, ty, 1, 1, INK);
  for (let i = 0; i < TAIL_LEN; i++) {
    const half = TAIL_LEN - 1 - i;
    r.rect(x - i, ty - half, 1, half * 2 + 1, CREAM.light);
  }

  // The block is centred top to bottom, and never closer to the top than the padding.
  const top = y + Math.max(BUBBLE_PAD_Y, (h - lines.length * BUBBLE_ROW_H + 2) >> 1);
  let left = chars;
  for (let i = 0; i < lines.length && left > 0; i++) {
    const row = lines[i] as string;
    const shown = left >= row.length ? row : partial(row, left);
    r.text(shown, x + BUBBLE_PAD_X, top + i * BUBBLE_ROW_H, TEXT);
    left -= row.length;
  }
}
