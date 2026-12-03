// Chips: the flat bet and the twelve unit chips. The unit chips are one painted disc,
// re-skinned by swapping ramps, with a centre mark for the unit's subject.
import {
  BRASS,
  BURGUNDY,
  CREAM,
  CROW,
  DENIM,
  OKAY,
  STEEL,
  WOOD,
  mix,
  type ColorRamp,
} from '../gfx/palette';
import { defineSprite, gridRows } from '../gfx/sprite';
import { over, paint, rampPal } from './grid';

/** A disc seen from above: outline, a rim with eight inserts, and a flat face for the mark. */
function disc(size: number, faceR: number): string {
  const c = (size - 1) / 2;
  const outer = size / 2;
  return paint(size, size, (x, y) => {
    const dx = x - c;
    const dy = y - c;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > outer - 0.1) return '.';
    if (d > outer - 1.1) return 'o';
    if (d <= faceR) return d > faceR - 1 && dx + dy > 0 ? 'e' : 'f';
    // Inserts sit on the four axes and the four diagonals.
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax < 1 || ay < 1 || Math.abs(ax - ay) < 1) return 'c';
    // Lit from the top-left.
    if (dx + dy < -outer * 0.6) return 'l';
    if (dx + dy > outer * 0.6) return 'd';
    return 'b';
  });
}

defineSprite('chip_bet', {
  palette: { ...rampPal(BURGUNDY), c: CREAM.base, f: BURGUNDY.light, e: BURGUNDY.base },
  frames: [disc(12, 2.6)],
});

function blend(a: ColorRamp, b: ColorRamp, t: number): ColorRamp {
  return {
    outline: mix(a.outline, b.outline, t),
    dark: mix(a.dark, b.dark, t),
    base: mix(a.base, b.base, t),
    light: mix(a.light, b.light, t),
    hot: mix(a.hot, b.hot, t),
  };
}

const TEAL = blend(OKAY, DENIM, 0.5);
const PLUM = blend(BURGUNDY, DENIM, 0.5);
const ROSE = blend(BURGUNDY, CREAM, 0.5);
const SKY = blend(DENIM, CREAM, 0.5);

const MARK_HS = `
m.m.mmm
m.m.m..
mmm.mmm
m.m...m
m.m.mmm`;

const MARK_D = `
mmmm.
mm.mm
mm..m
mm..m
mm..m
mm.mm
mmmm.`;

const MARK_A = `
.mmm.
mm.mm
mm.mm
mmmmm
mm.mm
mm.mm
mm.mm`;

// Soft II is the same subject as Soft I, a step on: the A gets a bar under it.
const MARK_A2 = `
.mmm.
mm.mm
mmmmm
mm.mm
mm.mm
.....
mmmmm`;

const MARK_PAIR_SIDE = `
mmm.mmm
mmm.mmm
mmm.mmm`;

const MARK_PAIR_DIAG = `
mmm....
mmm....
mmm....
.......
....mmm
....mmm
....mmm`;

const MARK_PAIR_STACK = `
mmm
mmm
mmm
...
mmm
mmm
mmm`;

const MARK_BOOK = `
mmm.mmm
m..m..m
m..m..m
m..m..m
mmmmmmm`;

const MARK_PLUS_MINUS = `
..m..
..m..
mmmmm
..m..
..m..
.....
mmmmm`;

const MARK_PLUS = `
..mm..
..mm..
mmmmmm
mmmmmm
..mm..
..mm..`;

const MARK_DIVIDE = `
..mm..
..mm..
......
mmmmmm
......
..mm..
..mm..`;

const MARK_CROWN = `
m..m..m
mm.m.mm
mmmmmmm
mmmmmmm
.......
mmmmmmm`;

interface UnitChip {
  ramp: ColorRamp;
  /** Rim inserts. */
  insert: string;
  /** Pale chips take a light face and a dark mark; the rest the other way round. */
  pale?: boolean;
  mark: string;
}

// In unit order, u1 first. Subjects: src/content/course.ts.
const UNIT_CHIPS: readonly UnitChip[] = [
  { ramp: CREAM, insert: BURGUNDY.base, pale: true, mark: MARK_HS },
  { ramp: DENIM, insert: CREAM.light, mark: MARK_D },
  { ramp: OKAY, insert: CREAM.light, mark: MARK_A },
  { ramp: TEAL, insert: CREAM.light, mark: MARK_A2 },
  { ramp: WOOD, insert: CREAM.light, mark: MARK_PAIR_SIDE },
  { ramp: BURGUNDY, insert: CREAM.light, mark: MARK_PAIR_DIAG },
  { ramp: PLUM, insert: CREAM.light, mark: MARK_PAIR_STACK },
  { ramp: CROW, insert: CREAM.light, mark: MARK_BOOK },
  { ramp: ROSE, insert: CROW.dark, pale: true, mark: MARK_PLUS_MINUS },
  { ramp: SKY, insert: DENIM.dark, pale: true, mark: MARK_PLUS },
  { ramp: CROW, insert: BRASS.base, mark: MARK_DIVIDE },
  { ramp: BRASS, insert: BURGUNDY.base, pale: true, mark: MARK_CROWN },
];

const CHIP = 16;
const BLANK = disc(CHIP, 5);

function withMark(mark: string): string {
  const rows = gridRows(mark);
  const w = (rows[0] as string).length;
  return over(BLANK, mark, Math.floor((CHIP - w) / 2), Math.floor((CHIP - rows.length) / 2));
}

// Frame 1 is the same grid in upper case, which the palette maps to grey.
const GREY = {
  O: STEEL.outline,
  D: STEEL.outline,
  B: STEEL.dark,
  L: STEEL.base,
  C: STEEL.dark,
  F: STEEL.dark,
  E: STEEL.outline,
  M: STEEL.base,
};

UNIT_CHIPS.forEach((u, i) => {
  const grid = withMark(u.mark);
  defineSprite(`chip_u${i + 1}`, {
    palette: {
      ...rampPal(u.ramp),
      c: u.insert,
      f: u.pale ? u.ramp.light : u.ramp.dark,
      e: u.pale ? u.ramp.base : u.ramp.outline,
      m: u.pale ? u.ramp.outline : CREAM.hot,
      ...GREY,
    },
    frames: [grid, grid.toUpperCase()],
  });
});
