// App icons composed from the game's own sprites and palette, so the PWA carries no
// hand-made image files. Pure: returns RGBA buffers.
import '../../src/art';
import { BRASS, FELT } from '../../src/gfx/palette';
import { getSpriteEntry, parseHex, type PixelBuffer } from '../../src/gfx/sprite';

export type IconStyle =
  /** Full-bleed square (PWA "any", apple-touch-icon, favicon). */
  | 'square'
  /** Same art inside the 80% maskable safe zone, the backdrop running to the edges. */
  | 'maskable';

// The unquantized background color, so the icon's edge matches the manifest's theme and
// background color (game.config.json → themeColor, index.html, capacitor.config.ts).
export const ICON_BG = '#082818';

/** The scene is drawn on a 64×64 "art pixel" grid; maskable icons add a margin around it. */
const ART = 64;
const MARGIN: Record<IconStyle, number> = { square: 0, maskable: 8 };

type Rgb = readonly [number, number, number];

function rgb(hex: string): Rgb {
  const c = parseHex('icon', hex);
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

function spritePixels(id: string, frame = 0): PixelBuffer {
  const e = getSpriteEntry(id);
  const pixels = e?.kind === 'grid' ? e.pixels[frame] : undefined;
  if (!pixels) throw new Error(`pwa icon: sprite "${id}" frame ${frame} missing`);
  return pixels;
}

function put(dst: PixelBuffer, x: number, y: number, c: Rgb): void {
  if (x < 0 || y < 0 || x >= dst.w || y >= dst.h) return;
  const i = (y * dst.w + x) * 4;
  dst.data[i] = c[0];
  dst.data[i + 1] = c[1];
  dst.data[i + 2] = c[2];
  dst.data[i + 3] = 255;
}

/** Copies `src` onto `dst` at (ox, oy), each source pixel `k`×`k` art pixels. */
function blit(dst: PixelBuffer, src: PixelBuffer, ox: number, oy: number, k = 1): void {
  for (let y = 0; y < src.h * k; y++) {
    for (let x = 0; x < src.w * k; x++) {
      const j = (Math.floor(y / k) * src.w + Math.floor(x / k)) * 4;
      if ((src.data[j + 3] ?? 0) === 0) continue;
      put(dst, ox + x, oy + y, [src.data[j] ?? 0, src.data[j + 1] ?? 0, src.data[j + 2] ?? 0]);
    }
  }
}

// The icon scene (docs/art-direction.md → App icon): an ace of spades and a jack fanned
// on felt, Vig peering over them, the brass rail along the top. Everything below
// `renderScene` (scaling, maskable margin, native assets) is the scaffold's and stays.

const CARD_W = 24;
const CARD_H = 34;

/** One face-up card, laid out as `src/gfx/cards.ts` draws it. Suit `s` is black, `h` red. */
function cardPixels(rank: number, suit: 's' | 'h'): PixelBuffer {
  const card: PixelBuffer = {
    w: CARD_W,
    h: CARD_H,
    data: new Uint8ClampedArray(CARD_W * CARD_H * 4),
  };
  const ink = suit === 'h' ? 1 : 0;
  blit(card, spritePixels('card_face'), 0, 0);
  blit(card, spritePixels(`rk_${rank}`, ink), 2, 2);
  blit(card, spritePixels(`suit_${suit}`), 2, 12);
  if (rank > 10) blit(card, spritePixels(`rk_big_${rank}`, ink), 10, 8);
  else blit(card, spritePixels(`suit_big_${suit}`), 10, 18);
  return card;
}

/**
 * Copies `src` turned by `deg` (clockwise) about its bottom-centre, which lands on
 * (px, py). Nearest neighbour, so the card keeps hard pixel edges. `tint` paints the
 * silhouette in one colour instead: the drop shadow.
 */
function blitTurned(
  dst: PixelBuffer,
  src: PixelBuffer,
  px: number,
  py: number,
  deg: number,
  tint?: Rgb,
): void {
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const reach = Math.ceil(Math.hypot(src.w / 2, src.h)) + 1;
  for (let y = py - reach; y <= py + 1; y++) {
    for (let x = px - reach; x <= px + reach; x++) {
      const dx = x + 0.5 - px;
      const dy = y + 0.5 - py;
      const sx = Math.floor(dx * cos + dy * sin + src.w / 2);
      const sy = Math.floor(-dx * sin + dy * cos + src.h);
      if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
      const j = (sy * src.w + sx) * 4;
      if ((src.data[j + 3] ?? 0) === 0) continue;
      put(dst, x, y, tint ?? [src.data[j] ?? 0, src.data[j + 1] ?? 0, src.data[j + 2] ?? 0]);
    }
  }
}

function fill(dst: PixelBuffer, x: number, y: number, w: number, h: number, c: Rgb): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(dst, xx, yy, c);
}

/** The rail's rows, top down: a brass bar with a lit edge, as on the table. */
const RAIL: readonly string[] = [BRASS.light, BRASS.base, BRASS.base, BRASS.dark, BRASS.outline];

/** Scene pixels that are always felt and always art: the tests sample them. */
export const ICON_FELT_AT = [1, 8] as const;
export const ICON_ART_AT = [
  [32, 2],
  [30, 14],
  [22, 44],
  [44, 40],
] as const;

/** The 64×64 scene (plus `margin` art pixels of backdrop on every side) at 1 px per art pixel. */
export function renderScene(margin = 0): PixelBuffer {
  const size = ART + margin * 2;
  const img: PixelBuffer = { w: size, h: size, data: new Uint8ClampedArray(size * size * 4) };
  fill(img, 0, 0, size, size, rgb(ICON_BG));

  // The lamp's pool on the cloth, in two steps, so the dark crow has something behind him.
  // It stays inside the scene: the edges are the plain theme colour at any margin.
  const cx = margin + 32;
  const cy = margin + 36;
  const dark = rgb(FELT.dark);
  const base = rgb(FELT.base);
  for (let y = margin; y < margin + ART; y++) {
    for (let x = margin; x < margin + ART; x++) {
      const d = ((x + 0.5 - cx) / 31) ** 2 + ((y + 0.5 - cy) / 29) ** 2;
      if (d < 0.55) put(img, x, y, base);
      else if (d < 1) put(img, x, y, dark);
    }
  }

  // The rail runs edge to edge, margin included, so a masked icon has no stub ends.
  RAIL.forEach((color, i) => fill(img, 0, margin + i, size, 1, rgb(color)));

  // Vig's head faces right; the cards cover him from the bow tie down.
  blit(img, spritePixels('vig_idle'), margin + 11, margin + 7);

  const shade = rgb(FELT.outline);
  const ace = cardPixels(1, 's');
  const jack = cardPixels(11, 'h');
  blitTurned(img, jack, margin + 40, margin + 64, 8, shade);
  blitTurned(img, jack, margin + 41, margin + 63, 8);
  blitTurned(img, ace, margin + 22, margin + 64, -8, shade);
  blitTurned(img, ace, margin + 23, margin + 63, -8);
  return img;
}

/** Nearest-neighbor upscale by an integer factor: keeps the pixel art crisp. */
function upscale(src: PixelBuffer, k: number): PixelBuffer {
  const w = src.w * k;
  const h = src.h * k;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const j = (Math.floor(y / k) * src.w + Math.floor(x / k)) * 4;
      data.set(src.data.subarray(j, j + 4), (y * w + x) * 4);
    }
  }
  return { w, h, data };
}

/** Area-average downscale, for sizes that are not an integer multiple of the art grid. */
function downscale(src: PixelBuffer, size: number): PixelBuffer {
  const data = new Uint8ClampedArray(size * size * 4);
  const f = src.w / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const x0 = x * f;
      const y0 = y * f;
      const acc = [0, 0, 0, 0];
      let total = 0;
      for (let sy = Math.floor(y0); sy < Math.min(src.h, Math.ceil(y0 + f)); sy++) {
        const wy = Math.min(sy + 1, y0 + f) - Math.max(sy, y0);
        for (let sx = Math.floor(x0); sx < Math.min(src.w, Math.ceil(x0 + f)); sx++) {
          const wgt = wy * (Math.min(sx + 1, x0 + f) - Math.max(sx, x0));
          const j = (sy * src.w + sx) * 4;
          for (let c = 0; c < 4; c++) acc[c] = (acc[c] ?? 0) + (src.data[j + c] ?? 0) * wgt;
          total += wgt;
        }
      }
      const i = (y * size + x) * 4;
      for (let c = 0; c < 4; c++) data[i + c] = Math.round((acc[c] ?? 0) / total);
    }
  }
  return { w: size, h: size, data };
}

/** Renders a `size`×`size` opaque RGBA icon. */
export function renderIcon(size: number, style: IconStyle): PixelBuffer {
  const scene = renderScene(MARGIN[style]);
  const big = upscale(scene, Math.max(1, Math.ceil(size / scene.w)));
  return big.w === size ? big : downscale(big, size);
}

/** Launcher and splash art for the native shells, besides the plain `square` icon. */
export type NativeStyle =
  | 'square'
  /** Android legacy round launcher: the maskable art cut to a circle. */
  | 'round'
  /** Android adaptive foreground: the scene inside the 66% safe zone, transparent around it. */
  | 'foreground'
  /** Launch screen, any aspect: the scene small and centred on the background color. */
  | 'splash';

const NATIVE_FILL: Record<'foreground' | 'splash', number> = { foreground: 0.6, splash: 0.4 };

/** Renders a `w`×`h` RGBA launcher icon or splash for the iOS and Android projects. */
export function renderNativeAsset(w: number, h: number, style: NativeStyle): PixelBuffer {
  if (style === 'square') return renderIcon(Math.min(w, h), 'square');
  if (style === 'round') {
    const img = renderIcon(Math.min(w, h), 'maskable');
    const r2 = (img.w / 2) ** 2;
    for (let y = 0; y < img.h; y++) {
      for (let x = 0; x < img.w; x++) {
        if ((x + 0.5 - img.w / 2) ** 2 + (y + 0.5 - img.h / 2) ** 2 > r2)
          img.data[(y * img.w + x) * 4 + 3] = 0;
      }
    }
    return img;
  }
  const out: PixelBuffer = { w, h, data: new Uint8ClampedArray(w * h * 4) };
  if (style === 'splash') {
    const bg = rgb(ICON_BG);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(out, x, y, bg);
  }
  const target = Math.min(w, h) * NATIVE_FILL[style];
  // Whole multiples of the art grid stay crisp; tiny densities fall back to averaging.
  const size = target >= ART ? Math.floor(target / ART) * ART : Math.round(target);
  blit(out, renderIcon(size, 'square'), Math.floor((w - size) / 2), Math.floor((h - size) / 2));
  return out;
}
