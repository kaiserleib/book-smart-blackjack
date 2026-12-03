import { describe, expect, it } from 'vitest';
import { decksLeft } from '../../content/rules';
import { TIMING } from '../../content/timing';
import { ALERT, BRASS, CREAM, OKAY } from '../../gfx/palette';
import type { Renderer, SpriteOpts, TextOpts } from '../../gfx/renderer';
import { card, setTable } from '../../sim/fixtures';
import type { Hand, HandResult } from '../../sim/types';
import { createWorld, type World } from '../../sim/world';
import { buildShoe, totalText } from '../cards';
import { cardSlotX, cardSlotY, dealerCardX, FLIP_TIME, tableviewModule } from './index';
import {
  CHIP_Y,
  DEALER_Y,
  SHOE_MOUTH_X,
  SHOE_MOUTH_Y,
  TAG_X,
  TAG_Y,
  TOTAL_Y,
  UNDERLINE_Y,
} from './layout';

interface Rec {
  sprites: { id: string; x: number; y: number }[];
  texts: { str: string; x: number; y: number; color?: string }[];
  rects: { x: number; y: number; w: number; h: number; color: string }[];
}

function recorder(): { r: Renderer; rec: Rec } {
  const rec: Rec = { sprites: [], texts: [], rects: [] };
  const r: Renderer = {
    // No canvas: the module must draw through the primitives alone.
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    sprite(id: string, x: number, y: number, _opts?: SpriteOpts) {
      rec.sprites.push({ id, x, y });
    },
    rect(x, y, w, h, color) {
      rec.rects.push({ x, y, w, h, color });
    },
    text(str: string, x: number, y: number, opts?: TextOpts) {
      rec.texts.push({ str, x, y, color: opts?.color });
    },
    circle() {},
  };
  return { r, rec };
}

const layers = [...(tableviewModule.layers ?? [])].sort((a, b) => a.z - b.z);

function draw(w: World): Rec {
  const { r, rec } = recorder();
  for (const layer of layers) layer.draw(w, r, 0);
  return rec;
}

const faces = (rec: Rec) => rec.sprites.filter((s) => s.id === 'card_face');
const backs = (rec: Rec) => rec.sprites.filter((s) => s.id === 'card_back');
const strings = (rec: Rec) => rec.texts.map((t) => t.str);

function live(lessonId = 'u1-open'): World {
  const w = createWorld({ lessonId });
  tableviewModule.init?.(w);
  return w;
}

describe('tableview layers', () => {
  it('has the three layers at the contract z', () => {
    expect(tableviewModule.layers?.map((l) => [l.name, l.z])).toEqual([
      ['table', 0],
      ['trays', 10],
      ['cards', 40],
    ]);
  });

  it('draws an empty table without throwing: felt, tray and shoe, no cards', () => {
    const rec = draw(createWorld());
    expect(rec.rects.length).toBeGreaterThan(0);
    expect(rec.sprites.map((s) => s.id)).toEqual(['table_tray', 'table_shoe']);
    expect(rec.texts).toEqual([]);
  });

  it('tints the felt in a test', () => {
    const plain = draw(createWorld({ lessonId: 'u1-open' })).rects.map((r) => r.color);
    const test = draw(createWorld({ lessonId: 'u1-test' })).rects.map((r) => r.color);
    expect(test.length).toBe(plain.length);
    expect(test).not.toEqual(plain);
  });

  it('draws a fresh deal: three faces, the hole card face down, the player total only', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 6], hands: [[10, 6]] });
    const rec = draw(w);
    expect(faces(rec)).toHaveLength(3);
    expect(backs(rec)).toEqual([{ id: 'card_back', x: dealerCardX(1, 2), y: DEALER_Y }]);
    expect(faces(rec)[0]).toMatchObject({ x: dealerCardX(0, 2), y: DEALER_Y });
    expect(faces(rec)[1]).toMatchObject({ x: cardSlotX(0, 1, 0, 2), y: cardSlotY(0, 2) });
    expect(faces(rec)[2]).toMatchObject({ x: cardSlotX(0, 1, 1, 2), y: cardSlotY(1, 2) });
    expect(rec.texts).toEqual([
      {
        str: totalText((w.table.hands[0] as Hand).cards),
        x: 120,
        y: TOTAL_Y,
        color: CREAM.light,
      },
    ]);
    expect(rec.sprites.filter((s) => s.id === 'chip_bet')).toEqual([
      { id: 'chip_bet', x: 120, y: CHIP_Y },
    ]);
  });

  it('shows the dealer total once the hole card is up', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 6, 4], hands: [[10, 8]], phase: 'dealer' });
    const rec = draw(w);
    expect(backs(rec)).toHaveLength(0);
    expect(faces(rec)).toHaveLength(5);
    expect(strings(rec)).toContain(totalText(w.table.dealer));
  });

  it('draws every card of a long hand and both hands of a split', () => {
    const w = createWorld();
    setTable(w, {
      dealer: [2, 3, 1, 2, 4, 5],
      hands: [
        [8, 2, 1, 3],
        [8, 3],
      ],
      phase: 'dealer',
    });
    expect(faces(draw(w))).toHaveLength(12);
  });

  it('underlines the active hand after a split, and stacks a doubled bet', () => {
    const w = createWorld();
    setTable(w, {
      dealer: [6, 10],
      hands: [
        [8, 3, 9],
        [8, 2],
      ],
      active: 1,
    });
    (w.table.hands[0] as Hand).doubled = true;
    const rec = draw(w);
    const lines = rec.rects.filter((r) => r.y === UNDERLINE_Y && r.color === BRASS.light);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.color).toBe(BRASS.light);
    expect(Math.abs((lines[0]?.x ?? 0) + (lines[0]?.w ?? 0) / 2 - 174)).toBeLessThanOrEqual(1);
    const chips = rec.sprites.filter((s) => s.id === 'chip_bet');
    expect(chips.filter((c) => c.x === 66)).toHaveLength(2);
    expect(chips.filter((c) => c.x === 174)).toHaveLength(1);
  });

  it('replaces the total with the result, in its colour', () => {
    const cases: [HandResult, string, string][] = [
      ['win', 'WIN', OKAY.light],
      ['blackjack', 'BLACKJACK', BRASS.light],
      ['push', 'PUSH', CREAM.base],
      ['lose', 'LOSE', CREAM.dark],
      ['bust', 'BUST', CREAM.dark],
    ];
    for (const [result, str, color] of cases) {
      const w = createWorld();
      setTable(w, { dealer: [10, 7], hands: [[10, 8]], phase: 'settle' });
      (w.table.hands[0] as Hand).result = result;
      const rec = draw(w);
      expect(rec.texts.find((t) => t.y === TOTAL_Y)).toEqual({ str, x: 120, y: TOTAL_Y, color });
    }
  });

  it('never writes the world', () => {
    const w = live('u11-open');
    w.table.shoe = buildShoe();
    w.table.shoePos = 100;
    setTable(w, { dealer: [10, 6], hands: [[10, 6]] });
    const before = JSON.stringify([w.table, w.lesson, w.prompt, w.run, w.time, w.tick]);
    const seed = w.rng.fork('probe').next();
    draw(w);
    expect(JSON.stringify([w.table, w.lesson, w.prompt, w.run, w.time, w.tick])).toBe(before);
    expect(w.rng.fork('probe').next()).toBe(seed);
  });
});

describe('discard tray', () => {
  it('draws no stack on a fresh shoe and a taller one as cards go', () => {
    const w = createWorld();
    w.table.shoe = buildShoe();
    const stack = () =>
      draw(w)
        .rects.filter((r) => r.color === CREAM.base && r.w === 16)
        .map((r) => r.h);
    expect(stack()).toEqual([]);
    w.table.shoePos = 78;
    const quarter = stack()[0] as number;
    w.table.shoePos = 234;
    const most = stack()[0] as number;
    expect(quarter).toBeGreaterThan(0);
    expect(most).toBeGreaterThan(quarter * 2);
    expect(most).toBeLessThanOrEqual(23);
  });

  it('marks each whole deck', () => {
    const w = createWorld();
    w.table.shoe = buildShoe();
    w.table.shoePos = 3 * 52 + 10;
    const marks = draw(w).rects.filter((r) => r.color === CREAM.dark && r.w === 16 && r.h === 1);
    expect(marks).toHaveLength(3);
  });
});

describe('count readout', () => {
  it('shows the signed running count when the book is open in a counting lesson', () => {
    const w = createWorld({ lessonId: 'u10-open' });
    w.table.runningCount = 3;
    expect(strings(draw(w))).toEqual(['COUNT +3']);
    w.table.runningCount = -2;
    expect(strings(draw(w))).toEqual(['COUNT -2']);
    w.table.runningCount = 0;
    expect(strings(draw(w))).toEqual(['COUNT 0']);
  });

  it('adds the decks left in true-count lessons', () => {
    const w = createWorld({ lessonId: 'u11-open' });
    w.table.shoe = buildShoe();
    w.table.shoePos = 78;
    w.table.runningCount = 5;
    const decks = decksLeft(w.table.shoe.length - w.table.shoePos).toFixed(1);
    expect(strings(draw(w))).toEqual([`COUNT +5  DECKS ${decks}`]);
  });

  it('is hidden when the book is shut, and in strategy lessons', () => {
    expect(draw(createWorld({ lessonId: 'u10-test' })).texts).toEqual([]);
    expect(draw(createWorld({ lessonId: 'u1-open' })).texts).toEqual([]);
  });
});

describe('tag drill', () => {
  function tagWorld(t: number, limit: number): World {
    const w = createWorld({ lessonId: 'u9-open' });
    Object.assign(w.prompt, { open: true, kind: 'tag', card: card(12, 1), t, limit });
    return w;
  }

  it('draws the card in the middle of the player zone', () => {
    const rec = draw(tagWorld(1, 0));
    expect(faces(rec)).toEqual([{ id: 'card_face', x: TAG_X, y: TAG_Y }]);
    // No limit, no bar.
    expect(rec.rects.filter((r) => r.color === BRASS.base && r.h === 3)).toEqual([]);
  });

  it('drains a brass bar that turns red in the last second', () => {
    const bar = (w: World) =>
      draw(w).rects.find((r) => r.h === 3 && (r.color === BRASS.base || r.color === ALERT.base));
    const early = bar(tagWorld(1, 4));
    const late = bar(tagWorld(3.5, 4));
    expect(early?.color).toBe(BRASS.base);
    expect(late?.color).toBe(ALERT.base);
    expect(late?.w).toBeLessThan(early?.w ?? 0);
    expect(bar(tagWorld(9, 4))).toBeUndefined();
  });

  it('draws nothing for a closed prompt or a count check', () => {
    const w = tagWorld(1, 4);
    w.prompt.open = false;
    expect(faces(draw(w))).toEqual([]);
    w.prompt.open = true;
    w.prompt.kind = 'running';
    expect(faces(draw(w))).toEqual([]);
  });
});

describe('animation from events', () => {
  const dealt = (w: World, to: 'player' | 'dealer', index: number, faceUp = true) =>
    w.events.emit('cardDealt', { to, hand: 0, index, rank: 10, suit: 's', faceUp });

  it('slides a dealt card from the shoe to its slot and lands it with a 1 px bounce', () => {
    const w = live();
    setTable(w, { dealer: [10], hands: [[10]], phase: 'deal' });
    w.time = 2;
    dealt(w, 'player', 0);
    const at = () => faces(draw(w))[1];
    expect(at()).toMatchObject({ x: SHOE_MOUTH_X, y: SHOE_MOUTH_Y });
    w.time = 2 + TIMING.cardSlide / 2;
    const mid = at();
    expect(mid?.x).toBeLessThan(SHOE_MOUTH_X);
    expect(mid?.x).toBeGreaterThan(120);
    // Ease-out: more than half way there at half time.
    expect(mid?.x).toBeLessThan((SHOE_MOUTH_X + 120) / 2);
    w.time = 2 + TIMING.cardSlide + 0.01;
    expect(at()).toMatchObject({ x: 120, y: cardSlotY(0, 1) + 1 });
    w.time = 3;
    expect(at()).toMatchObject({ x: 120, y: cardSlotY(0, 1) });
  });

  it('draws a card with no remembered arrival in place', () => {
    const w = live();
    w.time = 0;
    setTable(w, { dealer: [10, 6], hands: [[10, 6]] });
    expect(faces(draw(w))[2]).toMatchObject({ x: cardSlotX(0, 1, 1, 2), y: cardSlotY(1, 2) });
  });

  it('forgets arrivals when the next hand starts', () => {
    const w = live();
    setTable(w, { dealer: [10], hands: [[10]], phase: 'deal' });
    w.time = 2;
    dealt(w, 'dealer', 0);
    w.events.emit('handStarted', { item: -1 });
    expect(faces(draw(w))[0]).toMatchObject({ x: dealerCardX(0, 1), y: DEALER_Y });
  });

  it('flips the hole card over 0.2 s, changing face at the middle', () => {
    const w = live();
    setTable(w, { dealer: [10, 6], hands: [[10, 8]], phase: 'dealer' });
    w.time = 5;
    w.events.emit('holeRevealed', { rank: 6, suit: 'd' });
    w.time = 5 + FLIP_TIME * 0.25;
    let rec = draw(w);
    expect(backs(rec)).toHaveLength(1);
    expect(strings(rec)).not.toContain(totalText(w.table.dealer));
    w.time = 5 + FLIP_TIME * 0.75;
    rec = draw(w);
    expect(backs(rec)).toHaveLength(0);
    expect(strings(rec)).toContain(totalText(w.table.dealer));
  });

  it('slides a split pair apart from where the cards lay', () => {
    const w = live();
    setTable(w, { dealer: [6, 10], hands: [[8], [8]], phase: 'deal' });
    w.time = 4;
    w.events.emit('handSplit', {});
    const pair = () => faces(draw(w)).slice(1);
    expect(pair()).toMatchObject([
      { x: cardSlotX(0, 1, 0, 2), y: cardSlotY(0, 2) },
      { x: cardSlotX(0, 1, 1, 2), y: cardSlotY(1, 2) },
    ]);
    w.time = 4.5;
    expect(pair()).toMatchObject([
      { x: 66, y: 172 },
      { x: 174, y: 172 },
    ]);
  });

  it('keeps separate state for separate worlds', () => {
    const a = live();
    const b = live();
    setTable(a, { dealer: [10], hands: [[10]], phase: 'deal' });
    setTable(b, { dealer: [10], hands: [[10]], phase: 'deal' });
    a.time = b.time = 2;
    dealt(a, 'player', 0);
    expect(faces(draw(a))[1]).toMatchObject({ x: SHOE_MOUTH_X });
    expect(faces(draw(b))[1]).toMatchObject({ x: 120 });
  });
});
