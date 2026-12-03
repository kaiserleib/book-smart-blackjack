import { describe, expect, it, vi, type Mock } from 'vitest';
import type { ScenePointer } from '../engine/scene';
import { bookAction, cellId, itemName, rowIndex } from '../content/book';
import { GUILT_LINES, VIG_LINES, ACTION_VERB } from '../content/vig';
import { XP } from '../content/xp';
import type { LessonSummary } from '../game/lesson';
import {
  applyLesson,
  chipsEarned,
  COURSE_LESSON_IDS,
  createDefaultSave,
  dayNumber,
  lessonState,
  nextLesson,
  TEST_UNIT_IDS,
} from '../meta';
import {
  CARD_H,
  CARD_W,
  CARD_X,
  courseCards,
  courseItems,
  courseNav,
  scrollToShow,
} from '../scenes/CourseScene';
import { pauseLabel } from '../scenes/PauseOverlay';
import { greeting, greetingKind, rankLine } from '../scenes/TitleScene';
import type { Miss } from '../sim/types';
import { CREAM, INK, isSnesColor, UI } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { debugSave } from './debugSaves';
import {
  BANDS_ALERT,
  BANDS_BRASS,
  BANDS_CREAM,
  BANDS_CYAN,
  BANDS_GOLD,
  BANDS_PINK,
  dim,
  drawBackdrop,
  drawButton,
  drawPanel,
  drawPipRow,
  drawSelectBar,
  type ButtonTone,
} from './draw';
import { wasdNav } from './keys';
import { logoLines, logoWidth } from './logo';
import { hitTest, Menu, navTarget, type MenuItem } from './menu';
import {
  bonusLines,
  closingLines,
  countUp,
  formatScore,
  MAX_MISSES,
  missesThatFit,
  outcomeOf,
  resultsModel,
  type ResultsInput,
} from './results';
import { pipCount, pipTotal, SETTINGS_ROWS, SLIDERS, snapSetting, stepSetting } from './settings';

const item = (id: string, x: number, y: number, w = 100, h = 20): MenuItem => ({ id, x, y, w, h });
const list = [item('a', 20, 10), item('b', 20, 40), item('c', 20, 70)];
const grid = [
  item('tl', 0, 0, 50, 50),
  item('tr', 60, 0, 50, 50),
  item('bl', 0, 60, 50, 50),
  item('br', 60, 60, 50, 50),
];

function ptr(
  type: ScenePointer['type'],
  x: number,
  y: number,
  id = 1,
  pointerType = 'touch',
): ScenePointer {
  return { type, x, y, id, pointerType };
}

describe('hitTest', () => {
  it('finds the item under the point', () => {
    expect(hitTest(list, 50, 45, 1)).toBe(1);
    expect(hitTest(list, 50, 35, 1)).toBe(-1);
  });

  it('grows small items to the minimum tap size, nearest centre winning', () => {
    const small = [item('x', 0, 0, 10, 10), item('y', 0, 30, 10, 10)];
    expect(hitTest(small, 5, 13, 22)).toBe(0);
    expect(hitTest(small, 5, 27, 22)).toBe(1);
    expect(hitTest(small, 5, 13, 1)).toBe(-1);
  });

  it('prefers the item the point is really inside over a grown neighbour', () => {
    const rows = [item('x', 0, 0, 100, 20), item('y', 0, 20, 100, 20)];
    expect(hitTest(rows, 50, 19, 44)).toBe(0);
    expect(hitTest(rows, 50, 21, 44)).toBe(1);
  });
});

describe('navTarget', () => {
  it('moves through a list and wraps vertically', () => {
    expect(navTarget(list, 0, 0, 1)).toBe(1);
    expect(navTarget(list, 2, 0, 1)).toBe(0);
    expect(navTarget(list, 0, 0, -1)).toBe(2);
  });

  it('moves spatially in a grid without wrapping sideways', () => {
    expect(navTarget(grid, 0, 1, 0)).toBe(1);
    expect(navTarget(grid, 0, 0, 1)).toBe(2);
    expect(navTarget(grid, 3, -1, 0)).toBe(2);
    expect(navTarget(grid, 1, 1, 0)).toBe(-1);
  });
});

describe('Menu', () => {
  it('activates on release over the pressed item only', () => {
    const activate = vi.fn();
    const m = new Menu({ activate });
    m.setItems(list.map((i) => ({ ...i })));
    m.pointer(ptr('down', 50, 45));
    expect(m.focus).toBe(1);
    m.pointer(ptr('up', 50, 75));
    expect(activate).not.toHaveBeenCalled();
    m.pointer(ptr('down', 50, 45));
    m.pointer(ptr('up', 50, 46));
    expect(activate).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  });

  it('drops a press that is cancelled (a swipe took it over)', () => {
    const activate = vi.fn();
    const m = new Menu({ activate });
    m.setItems(list.map((i) => ({ ...i })));
    m.pointer(ptr('down', 50, 45));
    m.pointer(ptr('cancel', 50, 45));
    m.pointer(ptr('up', 50, 45));
    expect(activate).not.toHaveBeenCalled();
    expect(m.pressed).toBe(-1);
  });

  it('hover focuses with a mouse but not with touch', () => {
    const moved = vi.fn();
    const m = new Menu({ activate: () => {}, moved });
    m.setItems(list.map((i) => ({ ...i })));
    m.pointer(ptr('move', 50, 75, 1, 'touch'));
    expect(m.focus).toBe(0);
    m.pointer(ptr('move', 50, 75, 1, 'mouse'));
    expect(m.focus).toBe(2);
    expect(moved).toHaveBeenCalledTimes(1);
  });

  it('keyboard: arrows move focus and confirm activates the focused item', () => {
    const activate = vi.fn();
    const m = new Menu({ activate });
    m.setItems(list.map((i) => ({ ...i })));
    m.nav(0, 1);
    m.nav(0, 1);
    m.confirm();
    expect(activate).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }));
  });

  it('routes left/right on sliders to adjust and drags to drag', () => {
    const adjust = vi.fn();
    const drag = vi.fn();
    const activate = vi.fn();
    const m = new Menu({ activate, adjust, drag });
    m.setItems([{ ...item('vol', 0, 0), slider: true }, item('done', 0, 30)]);
    m.nav(1, 0);
    expect(adjust).toHaveBeenCalledWith(expect.objectContaining({ id: 'vol' }), 1);
    m.pointer(ptr('down', 30, 10));
    m.pointer(ptr('move', 60, 12));
    m.pointer(ptr('up', 60, 12));
    expect(drag.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      [30, true],
      [60, false],
    ]);
    expect(activate).not.toHaveBeenCalled();
  });

  it('keeps focus on the same id across setItems', () => {
    const m = new Menu({ activate: () => {} });
    m.setItems(list.map((i) => ({ ...i })));
    m.focusId('c');
    m.setItems([item('c', 0, 0), item('a', 0, 30)]);
    expect(m.focused?.id).toBe('c');
  });
});

describe('logo', () => {
  it('gives the last word its own line', () => {
    expect(logoLines('TWO WORDS')).toEqual(['TWO', 'WORDS']);
    expect(logoLines('ONE TWO THREE')).toEqual(['ONE TWO', 'THREE']);
    expect(logoLines('  SOLO ')).toEqual(['SOLO']);
    expect(logoLines().length).toBeGreaterThan(0);
  });

  it('fits the screen with a margin', () => {
    expect(logoWidth()).toBeLessThanOrEqual(220);
  });
});

describe('theme', () => {
  it('keeps every key the UI ramp had', () => {
    for (const k of [
      'windowTop',
      'windowBottom',
      'border',
      'borderOuter',
      'borderShade',
      'text',
      'textDim',
      'textGold',
      'textDebug',
      'textPink',
      'textCyan',
      'cursor',
      'select',
      'barBack',
      'barFill',
      'barHigh',
      'barWarn',
      'shadow',
    ]) {
      expect(UI, k).toHaveProperty(k);
    }
  });

  it('heading bands are four palette colours each', () => {
    for (const bands of [
      BANDS_GOLD,
      BANDS_CYAN,
      BANDS_PINK,
      BANDS_BRASS,
      BANDS_CREAM,
      BANDS_ALERT,
    ]) {
      expect(bands).toHaveLength(4);
      for (const c of bands) expect(isSnesColor(c)).toBe(true);
    }
  });

  function fakeRenderer(): Renderer & { rect: Mock; text: Mock; sprite: Mock } {
    return {
      ctx: {
        globalAlpha: 1,
        fillStyle: '',
        fillRect: vi.fn(),
      } as unknown as CanvasRenderingContext2D,
      width: 240,
      height: 400,
      offsetY: 0,
      shakeX: 0,
      shakeY: 0,
      rect: vi.fn(),
      text: vi.fn(),
      sprite: vi.fn(),
      circle: vi.fn(),
    };
  }
  const TONES: ButtonTone[] = ['wood', 'hit', 'stand', 'double', 'split', 'alert'];
  const it0 = item('a', 20, 10, 100, 24);

  it('draws a button in every tone and state', () => {
    for (const tone of TONES) {
      for (const focused of [false, true]) {
        for (const pressed of [false, true]) {
          for (const disabled of [false, true]) {
            const r = fakeRenderer();
            drawButton(r, it0, 'GO', { focused, pressed, disabled, tone, t: 0 });
            drawButton(r, it0, 'VOL', { focused, pressed, disabled, tone, t: 0, value: 'ON' });
            drawPipRow(r, it0, 'VOL', 2, 5, { focused, pressed, disabled, tone, t: 0 });
            expect(r.text).toHaveBeenCalled();
            expect(r.ctx.globalAlpha).toBe(1);
            // The cursor marks focus, except on a disabled button.
            expect(r.sprite.mock.calls.length > 0).toBe(focused && !disabled);
          }
        }
      }
    }
  });

  it('labels the cream and brass faces in unshadowed ink, the rest in cream', () => {
    for (const tone of TONES) {
      const r = fakeRenderer();
      let seen: { color?: string; shadow?: boolean } = {};
      r.text.mockImplementation((_s: string, _x: number, _y: number, o: typeof seen) => {
        seen = { ...o };
      });
      drawButton(r, it0, 'GO', { focused: false, tone, t: 0 });
      const ink = tone === 'hit' || tone === 'split';
      expect(seen.color, tone).toBe(ink ? INK : CREAM.light);
      expect(seen.shadow, tone).toBe(!ink);
    }
  });

  it('drops the label 1 px when pressed', () => {
    const ys = [false, true].map((pressed) => {
      const r = fakeRenderer();
      drawButton(r, it0, 'GO', { focused: false, pressed, t: 0 });
      return r.text.mock.calls[0]?.[2] as number;
    });
    expect((ys[1] as number) - (ys[0] as number)).toBe(1);
  });

  it('draws the backdrop, a panel and the select bar at any buffer height', () => {
    for (const h of [400, 520]) {
      const r = { ...fakeRenderer(), height: h };
      drawBackdrop(r, 12.3);
      drawPanel(r, 10, 10, 100, 60);
      drawSelectBar(r, 10, 10, 100, 20, 1);
      dim(r);
      expect(r.rect).toHaveBeenCalled();
    }
  });
});

describe('results', () => {
  it('counts up with an ease-out and lands exactly', () => {
    expect(countUp(1000, 0, 1)).toBe(0);
    expect(countUp(1000, 0.5, 1)).toBeGreaterThan(500);
    expect(countUp(1000, 1, 1)).toBe(1000);
    expect(countUp(1000, 5, 0)).toBe(1000);
  });

  it('formats scores with thousands separators', () => {
    expect(formatScore(0)).toBe('0');
    expect(formatScore(999)).toBe('999');
    expect(formatScore(12345.9)).toBe('12,345');
    expect(formatScore(1234567)).toBe('1,234,567');
    expect(formatScore(-5)).toBe('0');
  });
});

describe('debug saves', () => {
  it('fresh is a new player; mid and all have progress', () => {
    expect(debugSave('fresh')).toEqual(createDefaultSave());
    expect(nextLesson(debugSave('fresh'))).toBe('u1-open');
    expect(nextLesson(debugSave('mid'))).toBe('u4-peek');
    expect(debugSave('mid').streak.lastDay).toBe(dayNumber() - 1);
    const all = debugSave('all');
    expect(COURSE_LESSON_IDS.every((id) => lessonState(all, id) === 'done')).toBe(true);
    expect(all.streak.lastDay).toBe(dayNumber());
  });
});

describe('settings', () => {
  const music = SLIDERS[0] as (typeof SLIDERS)[number];

  it('volumes have five steps', () => {
    expect(pipTotal(music)).toBe(5);
    expect(pipTotal(SLIDERS[1] as (typeof SLIDERS)[number])).toBe(5);
  });

  it('snaps and clamps slider values', () => {
    expect(snapSetting(music, 0.6 + 0.2)).toBe(0.8);
    expect(snapSetting(music, 1.2)).toBe(1);
    expect(snapSetting(music, -1)).toBe(0);
  });

  it('steps an off-grid value to the next grid line, not past it', () => {
    expect(stepSetting(music, 0.7, 1)).toBe(0.8);
    expect(stepSetting(music, 0.7, -1)).toBe(0.6);
    expect(stepSetting(music, 0.8, 1)).toBe(1);
    expect(stepSetting(music, 1, 1)).toBe(1);
    expect(stepSetting(music, 0.2, -1)).toBe(0);
    expect(stepSetting(music, 0, -1)).toBe(0);
  });

  it('lights pips for a value', () => {
    expect(pipCount(music, 0)).toBe(0);
    expect(pipCount(music, 0.05)).toBe(1);
    expect(pipCount(music, 0.6)).toBe(3);
    expect(pipCount(music, 1)).toBe(5);
  });
});

describe('settings rows', () => {
  it('has music, sound, haptics, privacy and reset, and nothing about a stick', () => {
    expect(SETTINGS_ROWS.map((r) => r.id)).toEqual([
      'musicVolume',
      'sfxVolume',
      'haptics',
      'privacy',
      'reset',
    ]);
    const words = [...SETTINGS_ROWS.map((r) => r.id), ...SLIDERS.map((d) => d.label)].join(' ');
    expect(words.toLowerCase()).not.toContain('stick');
  });
});

describe('title', () => {
  it('picks the greeting group by days missed', () => {
    expect(greetingKind(null)).toBe('fresh');
    expect(greetingKind(0)).toBe('today');
    expect(greetingKind(1)).toBe('yesterday');
    for (const d of [2, 3, 6]) expect(greetingKind(d)).toBe('days');
    for (const d of [7, 8, 400]) expect(greetingKind(d)).toBe('week');
  });

  it('greets with a line of that group, with the days filled in', () => {
    expect(GUILT_LINES.fresh).toContain(greeting(null));
    expect(GUILT_LINES.today).toContain(greeting(0, () => 1));
    expect(GUILT_LINES.week).toContain(greeting(30, (n) => n - 1));
    for (let i = 0; i < GUILT_LINES.days.length; i++) {
      const line = greeting(4, () => i);
      expect(line).not.toContain('{');
      expect(line).toContain('4 DAYS');
    }
    // An index out of range can't pick nothing.
    expect(GUILT_LINES.fresh).toContain(greeting(null, () => 99));
  });

  it('names the rank with the XP', () => {
    expect(rankLine(0)).toBe('TOURIST 0 XP');
    expect(rankLine(1400)).toBe('REGULAR 1,400 XP');
    expect(rankLine(23000)).toBe('LEGEND 23,000 XP');
  });
});

describe('course', () => {
  const today = dayNumber();
  const states = (id: Parameters<typeof debugSave>[0]): Record<string, string> =>
    Object.fromEntries(courseItems(debugSave(id), today).map((i) => [i.id, i.state]));

  it('fresh: only the first lesson is open, and there is no Daily Review yet', () => {
    const items = courseItems(debugSave('fresh'), today);
    expect(items.map((i) => i.id)).toEqual(COURSE_LESSON_IDS);
    expect(items.filter((i) => i.state !== 'locked')).toEqual([
      { id: 'u1-open', state: 'available' },
    ]);
    expect(courseCards(debugSave('fresh'), today).every((c) => !c.chipEarned)).toBe(true);
  });

  it('mid: three units done, unit 4 under way, Daily Review on top with cells due', () => {
    const save = debugSave('mid');
    const s = states('mid');
    expect(courseItems(save, today)[0]).toEqual({ id: 'review', state: 'available' });
    for (const id of ['u1-open', 'u1-peek', 'u1-test', 'u3-test', 'u4-open']) {
      expect(s[id], id).toBe('done');
    }
    expect(s['u4-peek']).toBe('available');
    expect(s['u4-peek']).toBe(lessonState(save, nextLesson(save)));
    for (const id of ['u4-test', 'u5-open', 'u12-open', 'floor']) {
      if (id in s) expect(s[id], id).toBe('locked');
    }
    const cards = courseCards(save, today);
    expect(cards[0]?.unit).toBe(0);
    expect(cards[0]?.due).toBeGreaterThan(0);
    expect(cards.filter((c) => c.chipEarned).map((c) => `u${c.unit}`)).toEqual(chipsEarned(save));
    // A day later more has come due, never less.
    expect(courseCards(save, today + 30)[0]?.due).toBeGreaterThanOrEqual(cards[0]?.due ?? 0);
  });

  it('all: everything done and every chip earned', () => {
    const save = debugSave('all');
    const items = courseItems(save, today);
    expect(items.filter((i) => i.id !== 'review').every((i) => i.state === 'done')).toBe(true);
    const cards = courseCards(save, today).filter((c) => c.unit > 0);
    expect(cards).toHaveLength(12);
    expect(cards.every((c) => c.chipEarned)).toBe(true);
    expect(chipsEarned(save)).toHaveLength(TEST_UNIT_IDS.length + 1);
    expect(nextLesson(save)).toBe('floor');
  });

  it('lays the cards out without overlap, buttons inside their card', () => {
    const cards = courseCards(debugSave('mid'), today);
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i] as (typeof cards)[number];
      if (c.unit > 0) expect(c.h).toBe(CARD_H);
      const next = cards[i + 1];
      if (next) expect(next.y).toBeGreaterThanOrEqual(c.y + c.h);
      expect(c.buttons).toHaveLength(c.unit === 0 || c.unit === 12 ? 1 : 3);
      for (const b of c.buttons) {
        // 7 px to the left of each button for the cursor.
        expect(b.x).toBeGreaterThanOrEqual(7);
        expect(b.x + b.w).toBeLessThanOrEqual(CARD_W - 4);
        expect(b.y + b.h).toBeLessThanOrEqual(c.h - 2);
      }
      for (let j = 1; j < c.buttons.length; j++) {
        const a = c.buttons[j - 1] as (typeof c.buttons)[number];
        expect((c.buttons[j] as typeof a).x - (a.x + a.w)).toBeGreaterThanOrEqual(7);
      }
    }
    expect(CARD_X + CARD_W).toBeLessThanOrEqual(240);
  });

  it('keyboard: up and down change card, left and right stay inside it', () => {
    const cards = courseCards(debugSave('mid'), today);
    const back = cards.length;
    expect(courseNav(cards, 1, 2, 0, 1)).toEqual({ row: 2, col: 2 });
    expect(courseNav(cards, 1, 2, 0, -1)).toEqual({ row: 0, col: 0 });
    expect(courseNav(cards, 0, 0, 0, -1)).toEqual({ row: 0, col: 0 });
    expect(courseNav(cards, 1, 0, 1, 0)).toEqual({ row: 1, col: 1 });
    expect(courseNav(cards, 1, 2, 1, 0)).toEqual({ row: 1, col: 2 });
    expect(courseNav(cards, 1, 0, -1, 0)).toEqual({ row: 1, col: 0 });
    // The Floor has one button; BACK is the row after the last card.
    expect(courseNav(cards, back - 2, 2, 0, 1)).toEqual({ row: back - 1, col: 0 });
    expect(courseNav(cards, back - 1, 0, 0, 1)).toEqual({ row: back, col: 0 });
    expect(courseNav(cards, back, 0, 0, 1)).toEqual({ row: back, col: 0 });
    expect(courseNav(cards, back, 0, 0, -1)).toEqual({ row: back - 1, col: 0 });
  });

  it('scrolls only as far as it takes to show a card', () => {
    const cards = courseCards(debugSave('fresh'), today);
    const first = cards[0] as (typeof cards)[number];
    const last = cards[11] as (typeof cards)[number];
    expect(scrollToShow(0, first, 300)).toBe(0);
    expect(scrollToShow(200, first, 300)).toBe(0);
    const down = scrollToShow(0, last, 300);
    expect(last.y - down).toBeGreaterThanOrEqual(0);
    expect(last.y + last.h - down).toBeLessThanOrEqual(300);
    expect(scrollToShow(down, last, 300)).toBe(down);
  });
});

describe('results model', () => {
  const today = dayNumber();
  const base: LessonSummary = {
    lessonId: 'u4-test',
    completed: true,
    walkedOut: false,
    decisions: 25,
    right: 25,
    checks: 0,
    checksRight: 0,
    xp: 250,
    promoted: 9,
    bestStreak: 25,
  };
  // Right plays come from the book, here as everywhere.
  const missOn = (row: string, col: number): Miss => {
    const item = cellId(rowIndex(row), col);
    const correct = bookAction(item, true);
    return { item, chosen: correct === 'hit' ? 'stand' : 'hit', correct };
  };
  function input(
    saveId: Parameters<typeof debugSave>[0],
    over: Partial<LessonSummary>,
    kind: ResultsInput['kind'],
    misses: Miss[] = [],
  ): ResultsInput {
    const save = debugSave(saveId);
    const summary = { ...base, ...over };
    const { record } = applyLesson(save, summary, save.memory, today);
    return { summary, record, misses, kind, unit: 4 };
  }

  it('a flawless first pass of the day shows every bonus, the chip and the streak', () => {
    const d = input('mid', { xp: 600 }, 'test');
    const m = resultsModel(d);
    expect(m.outcome).toBe('passed');
    expect(m.title).toBe('PASSED');
    expect(m.accuracy).toBe('100%');
    expect(m.accuracyDetail).toBe('25/25');
    expect(m.checks).toBeNull();
    expect(m.xp).toBe(600);
    expect(m.bonuses).toEqual([
      `+${XP.lessonDone} DONE`,
      `+${XP.testPassed} PASSED`,
      `+${XP.flawless} FLAWLESS`,
      `+${XP.firstOfDay} FIRST TODAY`,
    ]);
    expect(d.record.bonus).toBe(XP.lessonDone + XP.testPassed + XP.flawless + XP.firstOfDay);
    expect(m.movedUp).toBe('9 CELLS MOVED UP');
    expect(m.streak).toBe(4);
    expect(m.streakGrew).toBe(true);
    expect(m.rankUp).toBe('GRINDER');
    expect(m.chip).toBe('chip_u4');
    expect(m.misses).toEqual([]);
    expect(VIG_LINES.pass).toContain(m.vig);
  });

  it('a plain lesson gets LESSON DONE, its misses by name, and no talk of passing', () => {
    const misses = [missOn('H16', 8), missOn('S18', 0)];
    const d = input(
      'all',
      { lessonId: 'u4-peek', right: 23, promoted: 1, checks: 5, checksRight: 4 },
      'peek',
      misses,
    );
    const m = resultsModel(d, (n) => n - 1);
    expect(m.title).toBe('LESSON DONE');
    expect(m.accuracy).toBe('92%');
    expect(m.checks).toBe('4/5');
    // Already played today, already done, not flawless: only the lesson bonus.
    expect(m.bonuses).toEqual([`+${XP.lessonDone} DONE`]);
    expect(m.movedUp).toBe('1 CELL MOVED UP');
    expect(m.streakGrew).toBe(false);
    expect(m.rankUp).toBeNull();
    expect(m.chip).toBeNull();
    expect(m.misses).toEqual(misses.map((x) => `${itemName(x.item)}: ${ACTION_VERB[x.correct]}`));
    for (const line of closingLines('done')) expect(line).not.toMatch(/PASS|CHIP/);
    expect(closingLines('done')).toContain(m.vig);
  });

  it('a walk-out has no bonus and closes on a scold that needs no hand', () => {
    const d = input(
      'mid',
      { completed: false, walkedOut: true, decisions: 14, right: 11, xp: 110, promoted: 0 },
      'test',
      Array.from({ length: 9 }, (_, i) => missOn('H12', i)),
    );
    for (let i = 0; i < closingLines('walkedOut').length; i++) {
      const m = resultsModel(d, () => i);
      expect(m.title).toBe('WALKED OUT');
      expect(m.accuracy).toBe('79%');
      expect(m.bonuses).toEqual([]);
      expect(m.movedUp).toBeNull();
      expect(m.chip).toBeNull();
      expect(m.streakGrew).toBe(false);
      expect(m.misses).toHaveLength(MAX_MISSES);
      expect(VIG_LINES.scold).toContain(m.vig);
      expect(m.vig).not.toContain('{');
    }
  });

  it('cashing out of the Floor is CASHED OUT, with its count checks', () => {
    const d = input(
      'all',
      { lessonId: 'floor', decisions: 61, right: 58, checks: 12, checksRight: 10, promoted: 0 },
      'floor',
    );
    const m = resultsModel(d);
    expect(m.title).toBe('CASHED OUT');
    expect(m.outcome).toBe('cashedOut');
    expect(m.checks).toBe('10/12');
    expect(m.accuracy).toBe('95%');
    expect(m.bonuses).toEqual([`+${XP.lessonDone} DONE`]);
  });

  it('the tag drill has no decisions to take a percentage of', () => {
    const m = resultsModel(input('all', { lessonId: 'u9-open', decisions: 0, right: 0 }, 'open'));
    expect(m.accuracy).toBeNull();
  });

  it('names the outcome, and a lesson left unfinished is neither a pass nor a walk-out', () => {
    expect(outcomeOf(base, 'test')).toBe('passed');
    expect(outcomeOf(base, 'review')).toBe('done');
    expect(outcomeOf({ ...base, completed: false }, 'test')).toBe('left');
    expect(closingLines('left')).toEqual([]);
  });

  it('falls back to one honest line if the bonus parts stop adding up', () => {
    const d = input('mid', {}, 'test');
    expect(bonusLines({ ...d, record: { ...d.record, bonus: 7 } })).toEqual(['+7 BONUS']);
    expect(bonusLines({ ...d, record: { ...d.record, bonus: 0 } })).toEqual([]);
  });

  it('drops misses, and only misses, when the screen is short', () => {
    expect(missesThatFit(6, 200, 9, 400)).toBe(6);
    expect(missesThatFit(6, 370, 9, 396)).toBe(2);
    expect(missesThatFit(6, 400, 9, 396)).toBe(0);
    expect(missesThatFit(0, 100, 9, 396)).toBe(0);
  });
});

describe('pause', () => {
  it('says CASH OUT instead of QUIT on the Floor', () => {
    expect(pauseLabel('quit', false)).toBe('QUIT');
    expect(pauseLabel('quit', true)).toBe('CASH OUT');
    expect(pauseLabel('resume', true)).toBe('RESUME');
  });
});

describe('keys', () => {
  it('maps WASD to nav directions', () => {
    expect(wasdNav('KeyW')).toEqual([0, -1]);
    expect(wasdNav('KeyD')).toEqual([1, 0]);
    expect(wasdNav('KeyQ')).toBeNull();
  });
});
