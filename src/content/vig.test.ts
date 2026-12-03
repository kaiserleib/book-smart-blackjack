import { describe, expect, it } from 'vitest';
import '../art/vig.sprites';
import { FONT_UI } from '../gfx/font';
import { getSpriteEntry } from '../gfx/sprite';
import type { GridSpriteEntry } from '../gfx/sprite';
import type { VigMood } from '../sim/types';
import {
  ACTION_PAST,
  ACTION_VERB,
  fillLine,
  GUILT_LINES,
  OPEN_LINES,
  VIG_LINE_WIDTH,
  VIG_LINES,
  VIG_MAX_ROWS,
  wrapLine,
} from './vig';

const MIN_COUNT: Record<VigMood, number> = {
  open: 8,
  scold: 16,
  scoldWon: 6,
  praise: 8,
  console: 6,
  count: 4,
  strike: 3,
  out: 3,
  pass: 6,
  guilt: 8,
  shuffle: 3,
  burn: 3,
};

const ALLOWED: Record<VigMood, readonly string[]> = {
  open: [],
  scold: ['hand', 'up', 'did', 'should'],
  scoldWon: [],
  praise: [],
  console: [],
  count: ['n'],
  strike: [],
  out: [],
  pass: [],
  guilt: ['n'],
  shuffle: [],
  burn: ['n'],
};

// The longest value each placeholder can take.
const LONGEST = {
  hand: 'HARD 17 OR MORE',
  up: '10',
  did: 'TOOK INSURANCE',
  should: 'TAKE INSURANCE',
  n: '-12',
};

const MOODS = Object.keys(VIG_LINES) as VigMood[];
const ALL = MOODS.flatMap((mood) => VIG_LINES[mood].map((line) => ({ mood, line })));

function placeholders(line: string): string[] {
  return [...line.matchAll(/\{(\w*)\}/g)].map((m) => m[1] as string);
}

describe('VIG_LINES', () => {
  it('has every mood, each with at least its count', () => {
    expect(MOODS.sort()).toEqual(Object.keys(MIN_COUNT).sort());
    for (const mood of MOODS) {
      expect(VIG_LINES[mood].length, mood).toBeGreaterThanOrEqual(MIN_COUNT[mood]);
    }
    expect(ALL.length).toBeGreaterThanOrEqual(68);
  });

  it('wraps every line into the bubble with the longest fills', () => {
    // An upcard may also be spelled out, so that has to fit too.
    for (const up of [LONGEST.up, 'ACE']) {
      for (const { mood, line } of ALL) {
        const rows = wrapLine(fillLine(line, { ...LONGEST, up }));
        expect(rows.length, `${mood}: ${line}`).toBeLessThanOrEqual(VIG_MAX_ROWS);
        for (const row of rows) {
          expect(row.length, `${mood}: ${line}`).toBeLessThanOrEqual(VIG_LINE_WIDTH);
        }
      }
    }
  });

  it('is upper case, in characters the ui font has', () => {
    for (const { mood, line } of ALL) {
      const text = line.replace(/\{\w+\}/g, '');
      expect(text, mood).toBe(text.toUpperCase());
      for (const ch of text) {
        const code = ch.charCodeAt(0);
        const has = ch === ' ' || (code < 128 ? !!FONT_UI.ascii[code] : FONT_UI.extra.has(code));
        expect(has, `"${ch}" in ${mood}: ${line}`).toBe(true);
      }
    }
    for (const word of [...Object.values(ACTION_PAST), ...Object.values(ACTION_VERB)]) {
      expect(word).toMatch(/^[A-Z ]+$/);
    }
  });

  it('uses only the placeholders its mood is given', () => {
    for (const { mood, line } of ALL) {
      for (const p of placeholders(line)) {
        expect(ALLOWED[mood], `${mood}: ${line}`).toContain(p);
      }
      expect(fillLine(line, LONGEST), `${mood}: ${line}`).not.toMatch(/[{}]/);
    }
    for (const mood of ['count', 'burn'] as const) {
      for (const line of VIG_LINES[mood]) expect(placeholders(line), line).toContain('n');
    }
  });

  it('names the hand in about two thirds of the scolds', () => {
    const withVars = VIG_LINES.scold.filter((l) => placeholders(l).length > 0).length;
    const share = withVars / VIG_LINES.scold.length;
    expect(share).toBeGreaterThanOrEqual(0.55);
    expect(share).toBeLessThanOrEqual(0.8);
  });

  it('never repeats a line', () => {
    const lines = ALL.map((l) => l.line);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

describe('grouped lines', () => {
  it('guilt is grouped by days away, at least 2 each, and concatenated', () => {
    const order = ['fresh', 'today', 'yesterday', 'days', 'week'] as const;
    expect(Object.keys(GUILT_LINES)).toEqual([...order]);
    for (const k of order) expect(GUILT_LINES[k].length, k).toBeGreaterThanOrEqual(2);
    expect(VIG_LINES.guilt).toEqual(order.flatMap((k) => GUILT_LINES[k]));
    for (const line of GUILT_LINES.days) expect(placeholders(line), line).toContain('n');
    for (const k of ['fresh', 'today', 'yesterday', 'week'] as const) {
      for (const line of GUILT_LINES[k]) expect(placeholders(line), line).toEqual([]);
    }
  });

  it('open is grouped by lesson kind, at least 1 each, and concatenated', () => {
    const order = ['open', 'peek', 'test', 'review', 'floor', 'tags', 'running', 'true'] as const;
    expect(Object.keys(OPEN_LINES)).toEqual([...order]);
    for (const k of order) expect(OPEN_LINES[k].length, k).toBeGreaterThanOrEqual(1);
    expect(VIG_LINES.open).toEqual(order.flatMap((k) => OPEN_LINES[k]));
  });
});

describe('fillLine', () => {
  it('fills known placeholders, repeated ones too, and leaves the rest', () => {
    expect(fillLine('{n} DAYS. {n}. {up}', { n: 3 })).toBe('3 DAYS. 3. {up}');
    expect(fillLine('YOU {did}.', { did: ACTION_PAST.stand })).toBe('YOU STOOD.');
    expect(fillLine("COUNT'S {n}.", { n: -4 })).toBe("COUNT'S -4.");
    expect(fillLine('{toString}', {})).toBe('{toString}');
  });
});

describe('wrapLine', () => {
  it('wraps greedily at word breaks', () => {
    expect(wrapLine('AAA BBB CCC', 7)).toEqual(['AAA BBB', 'CCC']);
    expect(wrapLine('AAA BBB CCC', 6)).toEqual(['AAA', 'BBB', 'CCC']);
    expect(wrapLine('SHORT')).toEqual(['SHORT']);
    expect(wrapLine('')).toEqual([]);
    expect(wrapLine('  A   B  ', 3)).toEqual(['A B']);
  });

  it('defaults to the bubble width and breaks a word that cannot fit', () => {
    const rows = wrapLine('X'.repeat(29) + ' Y');
    expect(rows).toEqual(['X'.repeat(29), 'Y']);
    expect(wrapLine('ABCDEFG HI', 3)).toEqual(['ABC', 'DEF', 'G', 'HI']);
  });
});

describe('vig sprites', () => {
  const FRAMES: Record<string, number> = {
    vig_idle: 3,
    vig_deal: 2,
    vig_scold: 3,
    vig_nod: 2,
    vig_point: 1,
    vig_shrug: 1,
  };

  it('has all six poses at 40×48, bottom-anchored, with the right frame counts', () => {
    for (const [id, frames] of Object.entries(FRAMES)) {
      const e = getSpriteEntry(id);
      expect(e, id).toBeDefined();
      expect(e?.frameCount, id).toBe(frames);
      expect([e?.w, e?.h], id).toEqual([40, 48]);
      expect(e?.anchor, id).toBe('bottom');
    }
  });

  it('stands on the counter line in every frame, so poses swap without jumping', () => {
    for (const id of Object.keys(FRAMES)) {
      const e = getSpriteEntry(id) as GridSpriteEntry;
      for (const px of e.pixels) {
        let opaque = 0;
        for (let x = 0; x < px.w; x++) if (px.data[((px.h - 1) * px.w + x) * 4 + 3]) opaque++;
        // The vest alone is 24 px wide on the last row.
        expect(opaque, id).toBeGreaterThanOrEqual(24);
      }
    }
  });
});
