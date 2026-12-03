// HUD and menu icons.
import { ALERT, BRASS, CHROME, CROW, OKAY, ORANGE, PINK, STEEL, WHITE, WOOD } from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';
import { rampPal } from './grid';

defineSprite('icon_life', {
  palette: rampPal(PINK, WHITE),
  frames: [
    `
    .oo.oo.
    olhobbo
    ohlbbbo
    obbbbdo
    .obbdo.
    ..odo..
    ...o...`,
  ],
});

defineSprite('icon_pause', {
  palette: rampPal(CHROME, WHITE),
  frames: [
    `
    ooo.ooo
    ohl.ohl
    olb.olb
    olb.olb
    olb.olb
    obd.obd
    ooo.ooo`,
  ],
});

// Tick and cross are authored 7×7; the auto-outline brings them to 9×9.
defineSprite('icon_tick', {
  palette: rampPal(OKAY),
  outline: OKAY.outline,
  frames: [
    `
    .....hl
    ....hlb
    ...hlb.
    hl.lbb.
    lbhlb..
    .bbb...
    ..b....`,
  ],
});

defineSprite('icon_cross', {
  palette: rampPal(ALERT),
  outline: ALERT.outline,
  frames: [
    `
    ll...ll
    lbl.lbb
    .lblbb.
    ..lbb..
    .lbbbd.
    lbb.bbd
    bb...dd`,
  ],
});

// Frame 0 is an empty socket (upper-case chars, CROW); frame 1 is the strike, filled red.
defineSprite('icon_strike', {
  palette: {
    ...rampPal(ALERT),
    O: CROW.outline,
    D: CROW.dark,
    B: CROW.base,
  },
  frames: [
    `
    ..OOOOO..
    .OOOOOOO.
    OOOODDDOO
    OOODDDDDO
    OODDDDDDO
    OODDDDDBO
    OODDDDBBO
    .OODBBBO.
    ..OOOOO..`,
    `
    ..ooooo..
    .oollbbo.
    oolhlbbbo
    olhlbbbbo
    ollbbbbbo
    obbbbbbdo
    obbbbbddo
    .obbbddo.
    ..ooooo..`,
  ],
});

defineSprite('icon_flame', {
  palette: { o: WOOD.outline, r: ORANGE.base, d: ORANGE.dark, y: BRASS.light, w: BRASS.hot },
  frames: [
    `
    ....o....
    ...oro...
    ...orro..
    ..orrro..
    .oorryro.
    .orryyro.
    orryyyrdo
    orrywyydo
    odrywwydo
    .odywydo.
    ..ooooo..`,
    `
    .....o...
    ....oro..
    ...orro..
    ..orrro..
    ..orryroo
    .orryyrro
    orryyyrdo
    oryywyydo
    odrwwyydo
    .odywydo.
    ..ooooo..`,
  ],
});

defineSprite('icon_lock', {
  palette: { ...rampPal(BRASS), s: STEEL.light, S: STEEL.base, k: BRASS.outline },
  frames: [
    `
    ..sss..
    .s...S.
    .s...S.
    ooooooo
    ohlllbo
    olbkbbo
    olbkbdo
    obbbddo
    ooooooo`,
  ],
});
