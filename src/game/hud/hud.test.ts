import { describe, expect, it } from 'vitest';
import { PLAYFIELD_H } from '../../engine/display';
import { BRASS, FELT, WOOD } from '../../gfx/palette';
import type { Renderer, SpriteOpts, TextOpts } from '../../gfx/renderer';
import { createWorld, type World } from '../../sim/world';
import {
  BAR_H,
  BAR_RIGHT,
  BAR_X,
  FILL_EASE,
  FILL_FLASH,
  formatStreak,
  hudLayout,
  hudModule,
  lessonNameParts,
  NumberText,
  PIP_FLASH,
  PIP_X,
} from './index';
import { BAND_MIN, computeHudLayout, defaultViewport, inRect, PAUSE_HIT_CSS } from './layout';

describe('HUD layout', () => {
  it('overlays the playfield when there is no room for bands', () => {
    const l = computeHudLayout(defaultViewport(240, PLAYFIELD_H, 0));
    expect(l.topBand).toBe(false);
    expect(l.bottomBand).toBe(false);
    expect(l.topRowY).toBeGreaterThanOrEqual(0);
    expect(l.bottomRowY).toBeLessThan(PLAYFIELD_H);
  });

  it('uses bands once they are tall enough', () => {
    const l = computeHudLayout(defaultViewport(240, PLAYFIELD_H + BAND_MIN * 2, BAND_MIN));
    expect(l.topBand).toBe(true);
    expect(l.bottomBand).toBe(true);
    expect(l.topRowY).toBeLessThan(l.pfTop);
    expect(l.bottomRowY).toBeGreaterThanOrEqual(l.pfBottom);
  });

  it('keeps the pause target at 44 CSS px and inside the buffer', () => {
    const v = defaultViewport(240, 480, 40);
    const l = computeHudLayout(v);
    expect(l.pauseHit.w).toBeGreaterThanOrEqual(Math.floor(PAUSE_HIT_CSS * v.logicalPerCss));
    expect(l.pauseHit.x + l.pauseHit.w).toBeLessThanOrEqual(240);
    expect(l.pauseHit.y).toBeGreaterThanOrEqual(0);
    expect(inRect(l.pauseHit, l.pauseIcon.x + 2, l.pauseIcon.y + 2)).toBe(true);
  });

  it('moves the rows inside the safe area', () => {
    const v = defaultViewport(240, 400, 0);
    v.safe.top = 12;
    v.safe.right = 10;
    const l = computeHudLayout(v);
    expect(l.topRowY).toBeGreaterThanOrEqual(12);
    expect(l.right).toBeLessThanOrEqual(230);
  });
});

describe('NumberText', () => {
  it('rebuilds the string only when the number changes', () => {
    const t = new NumberText(formatStreak);
    expect(t.get(12)).toBe('STREAK 12');
    t.get(12);
    t.get(12);
    expect(t.builds).toBe(1);
    expect(t.get(13)).toBe('STREAK 13');
    expect(t.builds).toBe(2);
  });
});

interface RectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}
interface SpriteCall {
  id: string;
  x: number;
  y: number;
  frame: number;
  flash: boolean;
}
interface TextCall {
  str: string;
  x: number;
  y: number;
  font: string;
}

/** Records what the HUD draws. */
class FakeRenderer implements Renderer {
  readonly ctx = null as unknown as CanvasRenderingContext2D;
  readonly width = 240;
  offsetY: number;
  shakeX = 0;
  shakeY = 0;
  rects: RectCall[] = [];
  sprites: SpriteCall[] = [];
  texts: TextCall[] = [];
  constructor(readonly height = PLAYFIELD_H) {
    this.offsetY = Math.floor((height - PLAYFIELD_H) / 2);
  }
  sprite(id: string, x: number, y: number, opts?: SpriteOpts): void {
    this.sprites.push({ id, x, y, frame: opts?.frame ?? 0, flash: opts?.flash ?? false });
  }
  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.rects.push({ x, y, w, h, color });
  }
  text(str: string, x: number, y: number, opts?: TextOpts): void {
    this.texts.push({ str, x, y, font: opts?.font ?? 'ui' });
  }
  circle(): void {}
}

const DT = 1 / 60;
const INNER_W = BAR_RIGHT - BAR_X - 2;

function setup(lessonId: string): World {
  const w = createWorld({ lessonId });
  hudModule.init?.(w);
  return w;
}

function step(w: World, seconds: number): void {
  // One tick over, so a timer of exactly `seconds` has run out whatever the rounding.
  const n = Math.round(seconds / DT) + 1;
  for (let i = 0; i < n; i++) hudModule.systems?.[0]?.update(w, DT);
}

function render(w: World, height = PLAYFIELD_H): FakeRenderer {
  const r = new FakeRenderer(height);
  hudModule.layers?.[0]?.draw(w, r, 0);
  return r;
}

const fillOf = (r: FakeRenderer): RectCall | undefined =>
  r.rects.find((c) => c.color === BRASS.base && c.h === BAR_H - 2);

/** As the director does: count a hand and say so. */
function count(w: World, n: number): void {
  w.lesson.counted = n;
  w.events.emit('lessonProgress', { counted: n, target: w.lesson.spec.target });
}

describe('HUD progress bar', () => {
  it('draws the frame and track from x 6 to x 170 and no fill at zero', () => {
    const r = render(setup('u1-open'));
    const y = hudLayout().topRowY + 1;
    expect(r.rects).toContainEqual({
      x: BAR_X,
      y,
      w: BAR_RIGHT - BAR_X,
      h: BAR_H,
      color: BRASS.dark,
    });
    expect(r.rects).toContainEqual({
      x: BAR_X + 1,
      y: y + 1,
      w: INNER_W,
      h: BAR_H - 2,
      color: FELT.outline,
    });
    expect(fillOf(r)).toBeUndefined();
    expect(r.texts).toEqual([]);
  });

  it('fills to half and to full once the ease has run', () => {
    const w = setup('u1-open');
    const target = w.lesson.spec.target;
    count(w, target / 2);
    step(w, FILL_EASE);
    let r = render(w);
    expect(fillOf(r)?.w).toBe(INNER_W / 2);
    expect(fillOf(r)?.x).toBe(BAR_X + 1);
    expect(r.rects.some((c) => c.color === BRASS.light && c.h === 1)).toBe(true);

    count(w, target);
    step(w, FILL_EASE);
    r = render(w);
    expect(fillOf(r)?.w).toBe(INNER_W);
  });

  it('eases toward its value and flashes the newly filled part', () => {
    const w = setup('u1-open');
    count(w, w.lesson.spec.target / 2);
    step(w, FILL_EASE / 3);
    const r = render(w);
    const fill = fillOf(r)?.w ?? 0;
    expect(fill).toBeGreaterThan(0);
    expect(fill).toBeLessThan(INNER_W / 2);
    const hot = r.rects.find((c) => c.color === BRASS.hot);
    expect(hot).toMatchObject({ x: BAR_X + 1, w: fill });

    step(w, FILL_FLASH);
    expect(render(w).rects.some((c) => c.color === BRASS.hot)).toBe(false);
  });

  it('shows a lesson started part-way at once', () => {
    const w = setup('u1-open');
    w.lesson.counted = w.lesson.spec.target / 2;
    w.events.emit('runStarted', { time: w.lesson.counted });
    expect(fillOf(render(w))?.w).toBe(INNER_W / 2);
  });

  it('never writes the world', () => {
    const w = setup('u1-test');
    count(w, 3);
    const before = JSON.stringify([w.lesson, w.run, w.table, w.prompt, w.phase]);
    step(w, 0.5);
    render(w);
    expect(JSON.stringify([w.lesson, w.run, w.table, w.prompt, w.phase])).toBe(before);
  });
});

describe('HUD on the Floor', () => {
  it('shows the streak and the best instead of the bar', () => {
    const w = setup('floor');
    w.lesson.streak = 12;
    w.lesson.bestStreak = 30;
    const r = render(w);
    expect(r.rects.some((c) => c.color === BRASS.dark)).toBe(false);
    const y = hudLayout().topRowY;
    expect(r.texts).toContainEqual({ str: 'STREAK 12', x: BAR_X, y, font: 'ui' });
    expect(r.texts.find((t) => t.str === 'BEST 30')).toMatchObject({ y, font: 'ui' });
    expect(r.sprites.some((s) => s.id === 'icon_strike')).toBe(false);
  });
});

describe('HUD strikes', () => {
  const pips = (r: FakeRenderer): SpriteCall[] => r.sprites.filter((s) => s.id === 'icon_strike');

  it('has no pips outside a test', () => {
    expect(pips(render(setup('u1-open')))).toEqual([]);
    expect(pips(render(setup('u1-peek')))).toEqual([]);
  });

  it('shows three pips in a test, filled from the left as strikes land', () => {
    const w = setup('u1-test');
    let p = pips(render(w));
    expect(p.map((s) => s.x)).toEqual(PIP_X.map((x) => x + 4));
    expect(p.map((s) => s.frame)).toEqual([0, 0, 0]);

    w.run.lives = 1;
    p = pips(render(w));
    expect(p.map((s) => s.frame)).toEqual([1, 1, 0]);
    expect(p.some((s) => s.flash)).toBe(false);
  });

  it('flashes a pip white when it fills', () => {
    const w = setup('u1-test');
    w.run.lives = 2;
    w.events.emit('lifeLost', { livesLeft: 2 });
    expect(pips(render(w)).map((s) => s.flash)).toEqual([true, false, false]);
    step(w, PIP_FLASH);
    expect(pips(render(w)).map((s) => s.flash)).toEqual([false, false, false]);
  });
});

describe('HUD pause and bands', () => {
  it('draws the pause sprite at pauseIcon', () => {
    const r = render(setup('u1-open'));
    const icon = hudLayout().pauseIcon;
    expect(r.sprites).toContainEqual({
      id: 'icon_pause',
      x: icon.x + 4,
      y: icon.y + 4,
      frame: 0,
      flash: false,
    });
  });

  it('draws no bands and no name on a short screen', () => {
    const r = render(setup('u1-open'));
    expect(r.rects.some((c) => c.color === WOOD.dark)).toBe(false);
    expect(r.texts).toEqual([]);
  });

  it('fills the bands on a tall screen and names the lesson in the bottom one', () => {
    const r = render(setup('u1-open'), 520);
    const l = hudLayout();
    expect(r.rects).toContainEqual({ x: 0, y: 0, w: 240, h: l.pfTop, color: WOOD.dark });
    expect(r.rects).toContainEqual({ x: 0, y: l.pfTop - 1, w: 240, h: 1, color: BRASS.base });
    expect(r.rects).toContainEqual({
      x: 0,
      y: l.pfBottom,
      w: 240,
      h: 520 - l.pfBottom,
      color: FELT.outline,
    });
    const name = r.texts.filter((t) => t.font === 'small');
    expect(name.map((t) => t.str)).toEqual(['UNIT 1', 'STAND OR HIT', 'OPEN BOOK']);
    for (const t of name) expect(t.y).toBeGreaterThanOrEqual(l.pfBottom);
    expect((name[0] as TextCall).x).toBeGreaterThan(0);
    // The renderer is left as it was found.
    expect(r.offsetY).toBe(l.pfTop);
  });

  it('names every kind of lesson', () => {
    const parts = (id: string): string[] =>
      lessonNameParts(createWorld({ lessonId: id }).lesson.spec);
    expect(parts('u2-peek')).toEqual(['UNIT 2', 'DOUBLING DOWN', 'PEEK']);
    expect(parts('u3-test')).toEqual(['UNIT 3', 'SOFT HANDS I', 'PIT BOSS TEST']);
    expect(parts('review')).toEqual(['DAILY REVIEW']);
    expect(parts('floor')).toEqual(['THE FLOOR']);
  });
});
