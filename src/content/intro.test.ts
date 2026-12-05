import { describe, expect, it } from 'vitest';
import { BOOK_ROWS, bookAction, codeOf, ROW_COUNT, rowOfCell } from './book';
import { LESSONS, UNITS } from './course';
import {
  bookUnitCount,
  INTRO_BODY_ROWS,
  INTRO_BODY_WIDTH,
  INTRO_LESSONS,
  INTRO_PAGE_COUNT,
  INTRO_PLAYS,
  introExample,
  introPages,
  introVars,
} from './intro';
import { ACTION_VERB, VIG_LINE_WIDTH, VIG_MAX_ROWS, wrapLine } from './vig';

const pages = introPages();

describe('intro pages', () => {
  it('covers the game, basic strategy, the book, grading and the plan', () => {
    expect(pages).toHaveLength(INTRO_PAGE_COUNT);
    expect(pages.map((p) => p.id)).toEqual([
      'game',
      'plays',
      'strategy',
      'book',
      'graded',
      'plan',
      'memory',
    ]);
    expect(new Set(pages.map((p) => p.figure)).size).toBe(pages.length);
  });

  it.each(pages)("$id: Vig's line fits his bubble", (p) => {
    const rows = wrapLine(p.says);
    expect(rows.length).toBeLessThanOrEqual(VIG_MAX_ROWS);
    for (const row of rows) expect(row.length).toBeLessThanOrEqual(VIG_LINE_WIDTH);
  });

  it.each(pages)('$id: the body fits the panel', (p) => {
    const rows = p.body.flatMap((b, i) => [
      ...(i > 0 ? [''] : []),
      ...wrapLine(b, INTRO_BODY_WIDTH),
    ]);
    expect(rows.length).toBeLessThanOrEqual(INTRO_BODY_ROWS);
    for (const row of rows) expect(row.length).toBeLessThanOrEqual(INTRO_BODY_WIDTH);
  });

  it.each(pages)('$id: upper case, every placeholder filled', (p) => {
    for (const text of [p.title, p.says, ...p.body]) {
      expect(text).toBe(text.toUpperCase());
      expect(text).not.toMatch(/[{}]/);
    }
  });

  it('the title fits the screen at double size', () => {
    for (const p of pages) expect(p.title.length).toBeLessThanOrEqual(18);
  });
});

describe('the example hand', () => {
  const ex = introExample();

  it('is a hand from the first unit, so the chart page can ring it', () => {
    expect(UNITS[0]?.rows).toContain(rowOfCell(ex.cell));
  });

  it('gets its play from the book', () => {
    expect(ex.action).toBe(bookAction(ex.cell, true));
    // A plain hit or stand: nothing the first unit has not taught.
    expect(['H', 'S']).toContain(codeOf(ex.cell));
    const vars = introVars();
    expect(vars.play).toBe(ACTION_VERB[ex.action]);
    expect(vars.hand).toBe(BOOK_ROWS[rowOfCell(ex.cell)]?.name);
    expect(pages.find((p) => p.id === 'strategy')?.body.join(' ')).toContain(
      `${vars.hand} AGAINST A ${vars.up}: ${vars.play}.`,
    );
  });
});

describe('the course numbers', () => {
  it('counts the units that teach the chart', () => {
    const n = bookUnitCount();
    expect(n).toBeGreaterThan(0);
    expect(UNITS.slice(0, n).every((u) => u.mode === 'hands')).toBe(true);
    expect(UNITS[n]?.mode).not.toBe('hands');
    // The last of them is the whole book.
    expect(UNITS[n - 1]?.rows).toHaveLength(ROW_COUNT);
    expect(introVars().units).toBe(n);
  });

  it("quotes the first lesson's length and the chart's size", () => {
    expect(introVars().hands).toBe(LESSONS['u1-open']?.target);
    expect(introVars().rows).toBe(ROW_COUNT);
  });

  it('describes the four plays and the three lessons of a unit', () => {
    expect(INTRO_PLAYS.map((p) => p.action)).toEqual(['hit', 'stand', 'double', 'split']);
    for (const p of INTRO_PLAYS) expect(p.label).toBe(ACTION_VERB[p.action]);
    const kinds = (UNITS[0]?.lessons ?? []).map((id) => LESSONS[id]?.kind);
    expect(INTRO_LESSONS.map((l) => l.kind)).toEqual(kinds);
  });
});
