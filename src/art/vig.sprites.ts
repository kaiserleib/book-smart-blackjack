// Vig: a crow from the chest up behind his counter (docs/art-direction.md → `vig_*`).
// Every pose is the same torso with wing, head and eye patches stamped on with over(),
// so the silhouette holds still when poses swap. All frames are 40×48, anchored at the
// bottom on the counter line; the body runs on below it, so the last row has no outline.
import { BRASS, BURGUNDY, CREAM, CROW, WHITE } from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';
import { over } from './grid';

const PALETTE = {
  // feathers and beak
  o: CROW.outline,
  d: CROW.dark,
  b: CROW.base,
  l: CROW.light,
  h: CROW.hot,
  // vest
  '1': BURGUNDY.outline,
  '2': BURGUNDY.dark,
  '3': BURGUNDY.base,
  '4': BURGUNDY.light,
  // bow tie, buttons, the eye
  '5': BRASS.outline,
  '6': BRASS.dark,
  '7': BRASS.base,
  '8': BRASS.light,
  w: WHITE,
  // the card he deals
  K: CREAM.outline,
  c: CREAM.base,
  C: CREAM.light,
};

interface Patch {
  x: number;
  y: number;
  grid: string;
}

/** The shared body: vest, the chest feathers in its V, two brass buttons. 40×48, no head, no wings. */
const TORSO = `
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  ........................................
  .............14oooooooooo11.............
  ...........11444dbbddddd14411...........
  ..........144444bbdbdddd133431..........
  .........14443334dbbddd13333331.........
  ........144433334bbdddd133333331........
  ........144333334bdbddd133333321........
  ........1433333334bbdd1333333321........
  ........1433333334bddd1333333321........
  ........14333333334bd13333333321........
  ........14333333334bd13333333321........
  ........14333333334dd13333333321........
  ........143333333333333333333321........
  ........143333333333233333333321........
  ........143333333333233333333321........
  ........143333333338233333333321........
  ........143333333333233333333321........
  ........143333333333233333333321........
  ........143333333333233333333321........
  ........143333333338233333333321........
  ........143333333333233333333321........
  ........143333333333233333333321........
  ........143333333333233333333321........
  ........143333333333233333333321........`;

/** Stamped after the head, so a lowered head tucks its chin behind the bow. */
const TIE: Patch = {
  x: 13,
  y: 22,
  grid: `
    .555......555.
    58875.55.57765
    58877555577765
    58877788777765
    58777555577665
    57765.55.56665
    .555......555.`,
};

/** Head in profile with the beak, no eye: every pose stamps one of the EYE_ patches on it. */
const HEAD: Patch = {
  x: 6,
  y: 2,
  grid: `
    ..o............................
    ...oo..........................
    ...oboo..oooooooo..............
    ....olloohhhllllboo............
    oo..olllhllllllllbbo...........
    .ooo.olhlbllbbbbblbbo..........
    ..obolhbbbbbbbbbbbdbo..........
    ..oblllbbbbbbbbbbbbdbo.........
    ...ollblbbbbbbbbbbbloo.........
    ....ollbbbbbbbbbbbblloo........
    ...ollbbbbbbbbbbbbbllldoo......
    ...ollbbbbbbbbbbbbblllllloo....
    ....ollbbbbbbbbbbbdllllllllo...
    ....ollbbbbdbbbbbbdllooooooooo.
    ....obldbbbbbbdbbddddddddddoodo
    .....oblbbdbbbbbdddddoooooo..oo
    .....odbdbbbbdddddddo........oo
    ......obbddddddddddo...........
    .......oobdddddddoo............
    .........oooooooo..............`,
};

/** Wings at rest hang at the sides and run on behind the counter. */
const WING_L: Patch = {
  x: 3,
  y: 27,
  grid: `
    ...ooo...
    ...olbo..
    ..olldo..
    ..ollbdo.
    .ollbddo.
    .ollbddo.
    .olbdbdo.
    .olbdbbdo
    .oldbbbdo
    .oldbbbdo
    ollbbbddo
    ollbbbddo
    olbbbdbdo
    olbbbdbdo
    olbbdbbdo
    .olbdbbdo
    .oldbbddo
    .oldbbddo
    .olbbbdo.
    .olbbbdo.
    .olbbddo.`,
};

const WING_R: Patch = {
  x: 28,
  y: 27,
  grid: `
    ...ooo...
    ..olbo...
    ..olldo..
    .ollbdo..
    .olldbdo.
    .olbdbdo.
    .olbbddo.
    ollbbddo.
    ollbbbdo.
    oldbbbdo.
    olbdbbbdo
    olbdbbbdo
    olbbdbbdo
    olbbdbddo
    olbbbdddo
    olbbbddo.
    oldbbbdo.
    oldbbbdo.
    .oldbbdo.
    .oldbbdo.
    .olbdbdo.`,
};

/** Right wing folded across the vest with a card, then out to the side to lay it down. */
const WING_DEAL_0: Patch = {
  x: 20,
  y: 27,
  grid: `
    ...........ooo....
    ..........ollbo...
    .........olllbbo..
    .........ollbbdo..
    .........olbbddo..
    ..........oldbdo..
    ..........olbbbdo.
    ..........olbbbdo.
    ..........olbdddo.
    KKKKKKK....olbbdo.
    KCCCCCK....olbbdo.
    KCCoCcK...ollbbddo
    KCooocK..olllddddo
    KCCoccKoolllddddo.
    KCccccollldddddoo.
    KCccccolddddooo...
    KKKKKKobddoo......
    .......ooo........`,
};

const WING_DEAL_1: Patch = {
  x: 29,
  y: 27,
  grid: `
    ..ooo......
    .ollbo.....
    olllbbo....
    ollbbdo....
    oldbbbdo...
    .olbbddo...
    .obbbdbdo..
    ..obbdbdo..
    ...olbbbdo.
    ....olbbdo.
    ....obbbdo.
    .....ooooo.
    ....KoblboK
    ....KCodoCK
    ....KCCoCcK
    ....KCooocK
    ....KCCoccK
    ....KCccccK
    ....KCccccK
    ....KKKKKKK`,
};

/** Left wing up beside the head, primaries spread. */
const WING_RAISED: Patch = {
  x: 2,
  y: 9,
  grid: `
    ...oo.....
    o..oo.....
    oo.oo.oo..
    oo.oo.o...
    .oolloo...
    .olbdbo...
    .olbddo...
    .olbdo....
    .olddo....
    .olddo....
    .olbdo....
    .olbdo....
    ollbdo....
    ollbdo....
    olbbdo....
    olbbdo....
    olbbddo...
    .olbdbbo..
    .oldbbdo..
    .oldbbbdo.
    ..olbbddo.
    ..olbbdbdo
    ...olbdddo
    ...obddddo
    ....odddo.
    .....ooo..`,
};

/** Left wing down flat on the felt, across the front of the vest. */
const WING_FLAT: Patch = {
  x: 2,
  y: 28,
  grid: `
    ....oooo.................
    ...olllbo................
    ...ollbdo................
    ..ollbbdo................
    ..ollbbdo................
    ..olbdddo................
    ..oldbddo................
    .ollbbdo.................
    .ollbddo.................
    .olbbddo.................
    olldddo..................
    ollbbdo..................
    olbbbdo..................
    .olbbddooooo.............
    oldddbbllllloooooooooooo.
    ollbbbbbbbddlllllllldooo.
    olbbbbbdddbbbbbbbdddo....
    obdddddbbbbbbbbddbbbdoooo
    .oooooobbbbbdddbbbbdo....
    .......olbddbbbbbbbbdooo.`,
};

/** The frame the wing lands. */
const SLAM_TICKS: Patch = {
  x: 1,
  y: 38,
  grid: `
    h.......................h...
    .h.....................h....
    ............................
    ..........................hh`,
};

/** Right wing straight out, one long primary as the finger. */
const WING_POINT: Patch = {
  x: 28,
  y: 27,
  grid: `
    .......ooooo
    ..ooooolbboo
    .olllllldo..
    ollldddbdo..
    olldbbdddo..
    obbdddddooo.
    .obddooo....
    ..ooo..oo...
    ........o...`,
};

/** Both wings out and up. */
const WING_SHRUG_L: Patch = {
  x: 1,
  y: 20,
  grid: `
    ...o.......
    ...o..o....
    o..o.oo....
    oo.o.oo....
    ololoo.....
    .olbbo.....
    .olbdo.....
    .olbdo.....
    .olbdbooo..
    .oldbbllbo.
    olldbbbdbbo
    .obdbbbdddo
    .oodddddddo
    ...ooodddo.
    ......ooo..`,
};

const WING_SHRUG_R: Patch = {
  x: 28,
  y: 20,
  grid: `
    .......o...
    ....o..o...
    ....oo.o..o
    ....oo.o.oo
    .....oolobo
    .....olbbo.
    .....olbdo.
    .....olddo.
    ..ooollddo.
    .olllllbdo.
    ollldbbbddo
    ollbdbdddo.
    odbdddddoo.
    .obddooo...
    ..ooo......`,
};

/** Eyes cover the same socket, brow included. Rest: flat heavy brow, half a lid. */
const EYE_REST: Patch = {
  x: 18,
  y: 8,
  grid: `
    .ooooooo.
    loooooooo
    .do88w8o.
    .do8oo8o.
    .do7887o.
    ..doooo..`,
};

const EYE_BLINK: Patch = {
  x: 18,
  y: 8,
  grid: `
    .ooooooo.
    loooooooo
    .dobbbbo.
    .dobbbbo.
    .doooooo.
    ..dddd...`,
};

const EYE_GLANCE: Patch = {
  x: 18,
  y: 8,
  grid: `
    .ooooooo.
    loooooooo
    .do8w88o.
    .dooo88o.
    .do7887o.
    ..doooo..`,
};

/** The brow drops a row and the lid with it: unimpressed, not furious. */
const EYE_STERN: Patch = {
  x: 18,
  y: 8,
  grid: `
    .lllllll.
    loooooooo
    .oooooooo
    .do8oo8oo
    .do7887o.
    ..doooo..`,
};

/** Brow lifted clear of the eye (stamped one row higher than the others). */
const EYE_RAISED: Patch = {
  x: 18,
  y: 7,
  grid: `
    .ooooooo.
    looooooo.
    .dbbbbbb.
    .do88w8o.
    .do8oo8o.
    .do7887o.
    ..doooo..`,
};

interface Pose {
  /** Stamped on the torso before the head. */
  wings: readonly Patch[];
  eye: Patch;
  /** Head offset: a nod or a lean drops it a pixel or two. */
  dx?: number;
  dy?: number;
  /** Stamped last, in front of the bow tie. */
  front?: readonly Patch[];
}

function stamp(grid: string, p: Patch, dx = 0, dy = 0): string {
  return over(grid, p.grid, p.x + dx, p.y + dy);
}

function pose(p: Pose): string {
  const dx = p.dx ?? 0;
  const dy = p.dy ?? 0;
  let g = TORSO;
  for (const w of p.wings) g = stamp(g, w);
  g = stamp(g, HEAD, dx, dy);
  g = stamp(g, p.eye, dx, dy);
  g = stamp(g, TIE);
  for (const f of p.front ?? []) g = stamp(g, f);
  return g;
}

const AT_REST = [WING_L, WING_R];

function defineVig(id: string, poses: readonly Pose[]): void {
  defineSprite(id, { palette: PALETTE, anchor: 'bottom', frames: poses.map(pose) });
}

// rest, blink, glance
defineVig('vig_idle', [
  { wings: AT_REST, eye: EYE_REST },
  { wings: AT_REST, eye: EYE_BLINK },
  { wings: AT_REST, eye: EYE_GLANCE },
]);

defineVig('vig_deal', [
  { wings: [WING_L, WING_DEAL_0], eye: EYE_REST },
  { wings: [WING_L, WING_DEAL_1], eye: EYE_GLANCE },
]);

// wing raised, slam, glare. The head sinks as the wing comes down: he is let down, not loud.
defineVig('vig_scold', [
  { wings: [WING_R, WING_RAISED], eye: EYE_STERN },
  { wings: [WING_R], eye: EYE_STERN, dy: 1, front: [WING_FLAT, SLAM_TICKS] },
  { wings: [WING_R], eye: EYE_STERN, dx: 1, dy: 2, front: [WING_FLAT] },
]);

defineVig('vig_nod', [
  { wings: AT_REST, eye: EYE_REST },
  { wings: AT_REST, eye: EYE_BLINK, dy: 2 },
]);

defineVig('vig_point', [{ wings: [WING_L, WING_POINT], eye: EYE_STERN }]);

defineVig('vig_shrug', [{ wings: [WING_SHRUG_L, WING_SHRUG_R], eye: EYE_RAISED, dy: -1 }]);
