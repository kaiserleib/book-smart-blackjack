import { describe, expect, it } from 'vitest';
import { BOOK_ROWS, cellId, CELL_COUNT, INSURANCE_ITEM, rowIndex } from '../../content/book';
import { lessonById } from '../../content/course';
import {
  ACTION_PAST,
  ACTION_VERB,
  fillLine,
  OPEN_LINES,
  VIG_LINE_WIDTH,
  VIG_LINES,
  VIG_MAX_ROWS,
  wrapLine,
} from '../../content/vig';
import { createRng } from '../../engine/rng';
import { measure } from '../../gfx/font';
import type { Action, VigMood } from '../../sim/types';
import { createWorld } from '../../sim/world';
import {
  BUBBLE_PAD_X,
  BUBBLE_RECT,
  bubbleTime,
  holdTime,
  lineLength,
  lineVars,
  openKind,
  pickLine,
  pickTemplate,
  typedChars,
  typeTime,
  vigModule,
  vigView,
} from './index';

const MOODS = Object.keys(VIG_LINES) as VigMood[];
const ACTIONS: Action[] = ['hit', 'stand', 'double', 'split'];
const H16_VS_10 = cellId(rowIndex('H16'), 8);

function attached(lessonId = 'u1-test') {
  const w = createWorld({ seed: 'vig', lessonId });
  vigModule.init?.(w);
  const sfx: string[] = [];
  w.events.on('sfx', (e) => sfx.push(e.id));
  return { w, sfx };
}

describe('pickLine', () => {
  it('fills every placeholder of a scold that has an item', () => {
    const rng = createRng('scold');
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const line = pickLine('scold', { item: H16_VS_10, chosen: 'stand', correct: 'hit' }, rng, []);
      expect(line).not.toContain('{');
      seen.add(line);
    }
    // Every scold line is reachable, and the ones that name things name these.
    expect(seen.size).toBe(VIG_LINES.scold.length);
    const named = [...seen].filter((l) => l.includes('HARD 16'));
    expect(named.length).toBeGreaterThan(5);
    for (const l of named) expect(l).toMatch(/\b10\b/);
    expect([...seen].some((l) => l.includes(`YOU ${ACTION_PAST.stand}`))).toBe(true);
    expect([...seen].some((l) => l.includes(`SAYS ${ACTION_VERB.hit}`))).toBe(true);
  });

  it('spells the ace out', () => {
    const rng = createRng('ace');
    const item = cellId(rowIndex('H16'), 9);
    const lines = Array.from({ length: 200 }, () =>
      pickLine('scold', { item, chosen: 'stand', correct: 'hit' }, rng),
    );
    expect(lines.some((l) => l.includes('AGAINST ACE'))).toBe(true);
    expect(lines.some((l) => /AGAINST A\b(?!CE)/.test(l))).toBe(false);
  });

  it('scolds without an item using lines that need nothing', () => {
    const rng = createRng('bare');
    const plain = VIG_LINES.scold.filter((l) => !l.includes('{'));
    for (let i = 0; i < 100; i++) {
      const line = pickLine('scold', {}, rng);
      expect(line).not.toContain('{');
      expect(plain).toContain(line);
    }
  });

  it('keeps the hand and the upcard out of an insurance scold', () => {
    const rng = createRng('ins');
    for (let i = 0; i < 200; i++) {
      const line = pickLine(
        'scold',
        { item: INSURANCE_ITEM, chosen: 'insure', correct: 'noInsure' },
        rng,
      );
      expect(line).not.toContain('{');
      expect(line).not.toMatch(/AGAINST|\bVS\b|\bON\b/);
    }
  });

  it('signs {n} for count and burn', () => {
    const rng = createRng('n');
    for (const mood of ['count', 'burn'] as const) {
      for (let i = 0; i < 30; i++) {
        expect(pickLine(mood, { n: 4 }, rng)).toContain('+4');
        expect(pickLine(mood, { n: -3 }, rng)).toContain('-3');
        const zero = pickLine(mood, { n: 0 }, rng);
        expect(zero).toMatch(/(^|[ '])0\b/);
        expect(zero).not.toMatch(/[+-]0/);
        expect(zero).not.toContain('{');
      }
    }
  });

  it('opens with the lesson’s own group', () => {
    const want = {
      'u1-open': 'open',
      'u3-test': 'test',
      'u9-peek': 'tags',
      'u10-open': 'running',
      'u11-test': 'true',
      review: 'review',
      floor: 'floor',
    } as const;
    const rng = createRng('open');
    for (const [id, kind] of Object.entries(want)) {
      const spec = lessonById(id);
      expect(spec.id).toBe(id);
      expect(openKind(spec)).toBe(kind);
      for (let i = 0; i < 20; i++) {
        expect(OPEN_LINES[kind]).toContain(pickLine('open', { spec }, rng));
      }
    }
  });

  it('never returns a recent line when the mood has more than three', () => {
    const rng = createRng('recent');
    const ctx = { item: H16_VS_10, chosen: 'stand', correct: 'hit', n: 2 } as const;
    for (const mood of MOODS) {
      if (VIG_LINES[mood].length <= 3) continue;
      const recent: string[] = [];
      for (let i = 0; i < 300; i++) {
        const line = pickLine(mood, ctx, rng, recent);
        expect(recent).not.toContain(line);
        recent.push(line);
        if (recent.length > 3) recent.shift();
      }
    }
  });

  it('goes round a short mood without saying the same line twice running', () => {
    const rng = createRng('short');
    const recent: string[] = [];
    for (let i = 0; i < 60; i++) {
      const line = pickTemplate('strike', {}, rng, recent);
      expect(recent.slice(-2)).not.toContain(line);
      recent.push(line);
      if (recent.length > 3) recent.shift();
    }
    const spec = lessonById('u1-open');
    let last = '';
    for (let i = 0; i < 20; i++) {
      const line = pickTemplate('open', { spec }, rng, [last]);
      expect(line).not.toBe(last);
      last = line;
    }
  });

  it('is decided by the rng alone', () => {
    const run = () => {
      const rng = createRng('same');
      return Array.from({ length: 20 }, () => pickLine('praise', {}, rng));
    };
    expect(run()).toEqual(run());
  });
});

describe('every line fits the bubble', () => {
  const room = BUBBLE_RECT.w - BUBBLE_PAD_X * 2;

  function check(line: string): void {
    const rows = wrapLine(line, VIG_LINE_WIDTH);
    expect(rows.length, line).toBeLessThanOrEqual(VIG_MAX_ROWS);
    for (const row of rows) expect(measure(row), row).toBeLessThanOrEqual(room);
  }

  it('for every cell and every wrong play', () => {
    expect(BOOK_ROWS.length * 10).toBe(CELL_COUNT);
    for (let item = 0; item < CELL_COUNT; item++) {
      for (const chosen of ACTIONS) {
        for (const correct of ACTIONS) {
          if (chosen === correct) continue;
          const vars = lineVars('scold', { item, chosen, correct });
          for (const line of VIG_LINES.scold) check(fillLine(line, vars));
        }
      }
    }
  });

  it('for the other moods', () => {
    const rng = createRng('fit2');
    for (const mood of MOODS) {
      for (const n of [-24, 0, 24]) {
        for (let i = 0; i < 60; i++) {
          check(pickLine(mood, { n, chosen: 'insure', correct: 'noInsure' }, rng));
        }
      }
    }
  });
});

describe('bubble timing', () => {
  it('types on at 60 characters a second', () => {
    expect(typedChars(40, -1)).toBe(0);
    expect(typedChars(40, 0)).toBe(0);
    expect(typedChars(40, 0.5)).toBe(30);
    expect(typedChars(40, 10)).toBe(40);
    let last = 0;
    for (let t = 0; t < 1; t += 1 / 60) {
      const n = typedChars(40, t);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(last).toBe(40);
  });

  it('stays 1.2 s plus 0.05 s a character, at most 5 s', () => {
    expect(holdTime(20)).toBeCloseTo(2.2);
    expect(holdTime(116)).toBe(5);
    expect(bubbleTime(60)).toBeCloseTo(typeTime(60) + 4.2);
    expect(lineLength(['AB', 'CDE'])).toBe(5);
  });
});

describe('vigModule', () => {
  it('has one layer at z 50', () => {
    expect(vigModule.layers?.map((l) => [l.name, l.z])).toEqual([['vig', 50]]);
  });

  it('is idle and silent until told otherwise', () => {
    const { w } = attached();
    const v = vigView(w);
    expect(v.pose).toBe('idle');
    expect(v.speaking).toBe(false);
  });

  it('scolds: the line types on, the pose runs raise, slam, hold, and the bubble closes', () => {
    const { w, sfx } = attached();
    w.time = 3;
    w.events.emit('vigSays', { mood: 'scold', item: H16_VS_10, chosen: 'stand', correct: 'hit' });
    expect(sfx).toEqual(['caw']);
    let v = vigView(w);
    expect(v.pose).toBe('scold');
    expect(v.frame).toBe(0);
    expect(v.speaking).toBe(true);
    expect(v.chars).toBe(0);
    expect(v.rows.length).toBeGreaterThan(0);
    expect(v.rows.length).toBeLessThanOrEqual(VIG_MAX_ROWS);
    expect(v.rows.join(' ')).not.toContain('{');
    const total = lineLength(v.rows);

    w.time = 3.2;
    v = vigView(w);
    expect(v.frame).toBe(1);
    expect(v.chars).toBeGreaterThan(0);
    w.time = 3.4;
    expect(vigView(w).frame).toBe(2);

    w.time = 3 + typeTime(total) + 0.01;
    v = vigView(w);
    expect(v.chars).toBe(total);
    expect(v.speaking).toBe(true);
    expect(v.pose).toBe('scold');

    w.time = 3 + bubbleTime(total) + 0.01;
    v = vigView(w);
    expect(v.speaking).toBe(false);
    expect(v.pose).toBe('idle');
  });

  it('poses for each mood and caws only when he scolds or throws you out', () => {
    const poses: Record<VigMood, string> = {
      open: 'idle',
      scold: 'scold',
      scoldWon: 'scold',
      praise: 'nod',
      console: 'shrug',
      count: 'scold',
      strike: 'scold',
      out: 'point',
      pass: 'nod',
      guilt: 'idle',
      shuffle: 'idle',
      burn: 'idle',
    };
    for (const mood of MOODS) {
      const { w, sfx } = attached();
      w.events.emit('vigSays', { mood, n: 3 });
      const v = vigView(w);
      expect(v.pose, mood).toBe(poses[mood]);
      expect(v.speaking, mood).toBe(true);
      expect(sfx, mood).toEqual(
        mood === 'scold' || mood === 'scoldWon' || mood === 'out' ? ['caw'] : [],
      );
    }
  });

  it('a new line replaces the current one at once', () => {
    const { w } = attached();
    w.events.emit('vigSays', { mood: 'praise' });
    w.time = 0.5;
    const first = vigView(w).rows.join(' ');
    expect(vigView(w).chars).toBeGreaterThan(0);
    w.events.emit('vigSays', { mood: 'console' });
    const v = vigView(w);
    expect(v.rows.join(' ')).not.toBe(first);
    expect(v.chars).toBe(0);
    expect(v.pose).toBe('shrug');
  });

  it('never says one of a mood’s last three lines', () => {
    const { w } = attached();
    const said: string[] = [];
    for (let i = 0; i < 200; i++) {
      w.time = i * 10;
      w.events.emit('vigSays', { mood: 'praise' });
      const line = vigView(w).rows.join(' ');
      expect(said.slice(-3)).not.toContain(line);
      said.push(line);
    }
  });

  it('deals for 0.2 s a card, but not over a fresh scold', () => {
    const { w } = attached();
    const dealt = { to: 'player', hand: 1, index: 0, rank: 5, suit: 's', faceUp: true } as const;
    w.time = 1;
    w.events.emit('cardDealt', dealt);
    expect(vigView(w).pose).toBe('deal');
    w.time = 1.1;
    expect(vigView(w).pose).toBe('deal');
    w.time = 1.21;
    expect(vigView(w).pose).toBe('idle');

    w.time = 2;
    w.events.emit('vigSays', { mood: 'scold' });
    w.time = 2.3;
    w.events.emit('cardDealt', dealt);
    expect(vigView(w).pose).toBe('scold');
    w.time = 3;
    w.events.emit('cardDealt', dealt);
    expect(vigView(w).pose).toBe('deal');
  });

  it('points from the walk-out on, whatever happens next', () => {
    const { w } = attached();
    w.events.emit('vigSays', { mood: 'out' });
    w.time = 2;
    w.events.emit('cardDealt', {
      to: 'dealer',
      hand: 0,
      index: 0,
      rank: 9,
      suit: 'h',
      faceUp: true,
    });
    w.events.emit('vigSays', { mood: 'praise' });
    w.events.emit('runOver', { victory: false });
    w.time = 60;
    expect(vigView(w).pose).toBe('point');
  });

  it('blinks while idle', () => {
    const { w } = attached();
    const frames = new Set<number>();
    for (let t = 0; t < 120; t += 1 / 60) {
      w.time = t;
      const v = vigView(w);
      expect(v.pose).toBe('idle');
      frames.add(v.frame);
    }
    expect([...frames].sort()).toEqual([0, 1, 2]);
  });

  it('does not touch the world’s rng', () => {
    const a = createWorld({ seed: 'rng' });
    const { w } = attached();
    const b = createWorld({ seed: 'rng' });
    vigModule.init?.(b);
    b.events.emit('vigSays', { mood: 'scold' });
    b.time = 30;
    vigView(b);
    expect(b.rng.next()).toBe(a.rng.next());
    expect(w.tick).toBe(0);
  });
});
