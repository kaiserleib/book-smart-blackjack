import { unitOf } from '../../content/course';
import type { Layout } from '../../engine/display';
import { measure } from '../../gfx/font';
import { BRASS, FELT, UI, WOOD } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { WORLD_W, type LessonKind, type LessonSpec } from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';
import {
  computeHudLayout,
  defaultViewport,
  inRect,
  viewportFromLayout,
  type HudLayout,
} from './layout';

export { computeHudLayout, type HudLayout, type HudViewport } from './layout';

/** The progress bar, buffer px: x 6 to 170, inside the 9 px top row. */
export const BAR_X = 6;
export const BAR_RIGHT = 170;
export const BAR_H = 7;
/** Left edges of the strike pips (9 px each). */
export const PIP_X: readonly number[] = [180, 192, 204];
const PIP_HALF = 4;
/** Where BEST starts on the Floor. */
const BEST_X = 96;

export const FILL_EASE = 0.3;
export const FILL_FLASH = 0.15;
export const PIP_FLASH = 0.2;

const KIND_NAMES: Readonly<Record<LessonKind, string>> = {
  open: 'OPEN BOOK',
  peek: 'PEEK',
  test: 'PIT BOSS TEST',
  review: 'DAILY REVIEW',
  floor: 'THE FLOOR',
};
/** " · " between the parts of the lesson's name. The fonts have no middle dot, so it is drawn. */
const SEP_GAP = 4;
const SEP_W = SEP_GAP * 2 + 1;
const NAME_H = 5;

const STREAK_TEXT = { color: UI.text } as const;
const BEST_TEXT = { color: UI.textGold } as const;
const NAME_TEXT = { color: UI.textDim, font: 'small' } as const;
const PIP_EMPTY = { frame: 0 } as const;
const PIP_FULL = { frame: 1 } as const;
const PIP_WHITE = { frame: 1, flash: true } as const;

/** Formats numbers into strings only when they change, so steady frames don't allocate. */
export class NumberText {
  private value = NaN;
  text = '';
  /** How many times the string was rebuilt (for tests). */
  builds = 0;
  constructor(private readonly format: (n: number) => string) {}

  get(n: number): string {
    if (n !== this.value) {
      this.value = n;
      this.text = this.format(n);
      this.builds++;
    }
    return this.text;
  }
}

export const formatStreak = (n: number): string => `STREAK ${Math.max(0, Math.floor(n))}`;
export const formatBest = (n: number): string => `BEST ${Math.max(0, Math.floor(n))}`;

/** The parts of a lesson's name, shown joined by dots: UNIT 1 · STAND OR HIT · OPEN BOOK. */
export function lessonNameParts(spec: LessonSpec): string[] {
  const kind = KIND_NAMES[spec.kind];
  if (spec.kind === 'review' || spec.kind === 'floor') return [kind];
  const unit = unitOf(spec.unit);
  return unit ? [`UNIT ${unit.n}`, unit.title, kind] : [kind];
}

/** How the HUD looks right now, per world. Never part of the sim. */
interface HudState {
  /** Fill fractions 0..1: on screen, where the ease began, and where it is going. */
  shown: number;
  from: number;
  target: number;
  /** Seconds into the ease. */
  t: number;
  /** Seconds of flash left, and the fraction the newly filled part starts at. */
  flashT: number;
  flashFrom: number;
  /** Seconds of white left on each pip. */
  pipT: number[];
  streak: NumberText;
  best: NumberText;
  /** The lesson's name, rebuilt when the spec changes. */
  nameSpec: LessonSpec | null;
  parts: string[];
  partW: number[];
  nameW: number;
}

const states = new WeakMap<World, HudState>();

function fraction(w: World): number {
  const target = w.lesson.spec.target;
  if (target <= 0) return 0;
  const f = w.lesson.counted / target;
  return f < 0 ? 0 : f > 1 ? 1 : f;
}

function snap(s: HudState, w: World): void {
  s.shown = s.from = s.target = fraction(w);
  s.t = FILL_EASE;
  s.flashT = 0;
  s.flashFrom = s.shown;
  for (let i = 0; i < s.pipT.length; i++) s.pipT[i] = 0;
}

function stateOf(w: World): HudState {
  let s = states.get(w);
  if (!s) {
    s = {
      shown: 0,
      from: 0,
      target: 0,
      t: 0,
      flashT: 0,
      flashFrom: 0,
      pipT: [0, 0, 0],
      streak: new NumberText(formatStreak),
      best: new NumberText(formatBest),
      nameSpec: null,
      parts: [],
      partW: [],
      nameW: 0,
    };
    snap(s, w);
    states.set(w, s);
  }
  return s;
}

function init(w: World): void {
  const s = stateOf(w);
  // A lesson can start part-way (`?t=`): show that at once rather than sweeping up to it.
  w.events.on('runStarted', () => snap(s, w));
  w.events.on('lessonProgress', () => {
    s.flashT = FILL_FLASH;
    s.flashFrom = s.shown;
  });
  w.events.on('lifeLost', (e) => {
    const i = w.lesson.maxStrikes - e.livesLeft - 1;
    if (i >= 0 && i < s.pipT.length) s.pipT[i] = PIP_FLASH;
  });
}

const hudSystem: System = {
  name: 'hud',
  update(w, dt) {
    const s = stateOf(w);
    const target = fraction(w);
    if (target !== s.target) {
      s.from = s.shown;
      s.target = target;
      s.t = 0;
    }
    if (s.t < FILL_EASE) {
      s.t = Math.min(FILL_EASE, s.t + dt);
      const k = 1 - s.t / FILL_EASE;
      s.shown = s.target + (s.from - s.target) * k * k;
    }
    if (s.flashT > 0) s.flashT = Math.max(0, s.flashT - dt);
    for (let i = 0; i < s.pipT.length; i++) {
      const t = s.pipT[i] as number;
      if (t > 0) s.pipT[i] = Math.max(0, t - dt);
    }
  },
};

let layout: HudLayout = computeHudLayout(defaultViewport(WORLD_W, 400, 0));

/** main.ts forwards every display layout here (`display.onResize`). */
export function setHudViewport(l: Layout): void {
  layout = computeHudLayout(viewportFromLayout(l));
}

/** True when a tap at logical buffer (x, y) lands on the pause button's hit area. */
export function hudPauseHit(x: number, y: number): boolean {
  return inRect(layout.pauseHit, x, y);
}

/** The layout the HUD is drawing with (for tools, tests and the dev hooks). */
export function hudLayout(): HudLayout {
  return layout;
}

function drawBar(r: Renderer, s: HudState, x: number, y: number, w: number): void {
  r.rect(x, y, w, BAR_H, BRASS.dark);
  const ix = x + 1;
  const iy = y + 1;
  const iw = w - 2;
  const ih = BAR_H - 2;
  r.rect(ix, iy, iw, ih, FELT.outline);
  const fill = Math.round(iw * s.shown);
  if (fill <= 0) return;
  r.rect(ix, iy, fill, ih, BRASS.base);
  r.rect(ix, iy, fill, 1, BRASS.light);
  if (s.flashT > 0) {
    const start = Math.round(iw * s.flashFrom);
    if (fill > start) r.rect(ix + start, iy, fill - start, ih, BRASS.hot);
  }
}

function drawName(r: Renderer, s: HudState, spec: LessonSpec, cx: number, y: number): void {
  if (s.nameSpec !== spec) {
    s.nameSpec = spec;
    s.parts = lessonNameParts(spec);
    s.partW = s.parts.map((p) => measure(p, 'small'));
    s.nameW = s.partW.reduce((a, b) => a + b, 0) + SEP_W * (s.parts.length - 1);
  }
  let x = Math.round(cx - s.nameW / 2);
  for (let i = 0; i < s.parts.length; i++) {
    if (i > 0) {
      r.rect(x + SEP_GAP + 1, y + 3, 1, 1, UI.shadow);
      r.rect(x + SEP_GAP, y + 2, 1, 1, UI.textDim);
      x += SEP_W;
    }
    r.text(s.parts[i] as string, x, y, NAME_TEXT);
    x += s.partW[i] as number;
  }
}

function draw(w: World, r: Renderer): void {
  // A renderer the display layout doesn't describe (gallery, tests): overlay defaults.
  if (layout.height !== r.height || layout.pfTop !== r.offsetY || layout.width !== r.width) {
    layout = computeHudLayout(defaultViewport(r.width, r.height, r.offsetY));
  }
  const l = layout;
  const s = stateOf(w);
  const lesson = w.lesson;

  // The HUD works in buffer coordinates and never shakes.
  const oy = r.offsetY;
  const sx = r.shakeX;
  const sy = r.shakeY;
  r.offsetY = 0;
  r.shakeX = 0;
  r.shakeY = 0;

  if (l.topBand) {
    const b = l.topBandRect;
    r.rect(b.x, b.y, b.w, b.h, WOOD.dark);
    r.rect(b.x, l.pfTop - 1, b.w, 1, BRASS.base);
  }
  if (l.bottomBand) {
    const b = l.bottomBandRect;
    r.rect(b.x, b.y, b.w, b.h, FELT.outline);
    drawName(r, s, lesson.spec, b.x + b.w / 2, b.y + Math.floor((b.h - NAME_H) / 2));
  }

  // A safe-area inset on either side squeezes the row instead of hiding part of it.
  const shift = Math.min(0, l.pauseIcon.x - 3 - (PIP_X[2] as number) - PIP_HALF * 2 - 1);
  const barX = Math.max(BAR_X, l.left);
  if (lesson.spec.target > 0) {
    drawBar(r, s, barX, l.topRowY + 1, BAR_RIGHT + shift - barX);
  } else {
    r.text(s.streak.get(lesson.streak), barX, l.topRowY, STREAK_TEXT);
    r.text(s.best.get(lesson.bestStreak), Math.max(BEST_X, barX + 90), l.topRowY, BEST_TEXT);
  }

  if (lesson.maxStrikes > 0) {
    const filled = lesson.maxStrikes - w.run.lives;
    for (let i = 0; i < PIP_X.length; i++) {
      const opts = i >= filled ? PIP_EMPTY : (s.pipT[i] as number) > 0 ? PIP_WHITE : PIP_FULL;
      r.sprite('icon_strike', (PIP_X[i] as number) + PIP_HALF + shift, l.topRowY + 4, opts);
    }
  }

  r.sprite('icon_pause', l.pauseIcon.x + 4, l.pauseIcon.y + 4);

  r.offsetY = oy;
  r.shakeX = sx;
  r.shakeY = sy;
}

/** Presentation only: reads the world, never writes it. Its system moves only its own timers. */
export const hudModule: GameModule = {
  name: 'hud',
  init,
  systems: [hudSystem],
  layers: [{ name: 'hud', z: 100, draw }],
};
