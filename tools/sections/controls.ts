import '../../src/art';
import { TIMING } from '../../src/content/timing';
import { ACTION_RECTS, BOOK_ZONE, choiceAt, controlsModule } from '../../src/game/controls';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { FELT } from '../../src/gfx/palette';
import { setTable } from '../../src/sim/fixtures';
import { ACTIONS, WORLD_H, WORLD_W, type Action, type PromptKind } from '../../src/sim/types';
import { createWorld, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

// The strip shown: the bottom of the book zone down to the bottom of the playfield.
const TOP = 296;
const H = WORLD_H - TOP;

const HARD_16 = { dealer: [10, 7], hands: [[10, 6]] } as const;
const EIGHTS = { dealer: [10, 7], hands: [[8, 8]] } as const;

function prompt(w: World, kind: PromptKind, options: number[], answer: number, chosen = -1): void {
  Object.assign(w.prompt, { open: true, kind, options, answer, chosen, t: 0, answeredT: 0 });
}

function wrongFeedback(w: World): void {
  const correct = setTable(w, EIGHTS);
  const chosen = ACTIONS.find((a) => a !== correct) as Action;
  w.table.phase = 'feedback';
  for (const a of ACTIONS) w.table.legal[a] = false;
  w.table.last = { item: w.table.item, chosen, correct, right: false, hand: 0 };
}

const COUNT = [1, 2, 3, 4, 5];

const STATES: [string, (w: World) => void, ((w: World, t: number) => void)?][] = [
  ['player: all four legal (8-8)', (w) => void setTable(w, EIGHTS)],
  ['player: hit, stand, double (16)', (w) => void setTable(w, HARD_16)],
  [
    'player: only hit and stand (three cards)',
    (w) => void setTable(w, { dealer: [10, 7], hands: [[10, 4, 2]] }),
  ],
  ['idle: all dim', () => {}],
  [
    'feedback, wrong: the right one pulses (loops every 3 s)',
    wrongFeedback,
    (w, t) => {
      w.table.phaseT = t % 3;
    },
  ],
  [
    `feedback, wrong: after ${TIMING.feedbackWrongMin} s`,
    wrongFeedback,
    (w) => void (w.table.phaseT = 2),
  ],
  ['count check: waiting', (w) => prompt(w, 'running', COUNT, 4)],
  ['count check: answered right', (w) => prompt(w, 'running', COUNT, 4, 3)],
  ['count check: answered wrong', (w) => prompt(w, 'true', [-3, -2, -1, 0, 1], -2, 3)],
  ['count check: timed out', (w) => prompt(w, 'true', [-3, -2, -1, 0, 1], -2, -2)],
  ['tag: waiting', (w) => prompt(w, 'tag', [-1, 0, 1], 1)],
  ['tag: answered wrong', (w) => prompt(w, 'tag', [-1, 0, 1], 1, 1)],
  ['insurance', (w) => void setTable(w, { dealer: [1, 7], hands: [[10, 6]], phase: 'insurance' })],
];

registerGallerySection('Controls', (root, g) => {
  const layer = controlsModule.layers?.[0];
  if (!layer) return;
  const zoom = Math.min(g.zoom, 2);
  const grid = el('div', { class: 'grid' });
  const views: {
    w: World;
    ctx: CanvasRenderingContext2D;
    r: CanvasRenderer;
    tick?: (w: World, t: number) => void;
  }[] = [];

  for (const [title, setup, tick] of STATES) {
    const w = createWorld();
    setup(w);
    const { canvas, ctx } = pixelCanvas(WORLD_W, H, zoom, FELT.dark);
    const r = new CanvasRenderer(ctx);
    r.offsetY = -TOP;
    const out = el('p', { text: 'press: (nothing yet)' });
    // Press anywhere to see what `choiceAt` makes of it (and the pressed look).
    canvas.addEventListener('pointerdown', (e) => {
      const b = canvas.getBoundingClientRect();
      const x = Math.floor(((e.clientX - b.left) / b.width) * WORLD_W);
      const y = Math.floor(((e.clientY - b.top) / b.height) * H) + TOP;
      out.textContent = `press (${x}, ${y}): ${choiceAt(w, x, y) ?? 'null'}`;
    });
    grid.append(el('div', { class: 'card' }, el('h3', { text: title }), canvas, out));
    views.push({ w, ctx, r, tick });
  }
  root.append(
    el('p', {
      text: `Playfield y ${TOP}–${WORLD_H}. The faint line is the bottom of the book zone (y ${BOOK_ZONE.y + BOOK_ZONE.h}); the buttons start at y ${ACTION_RECTS.hit.y}.`,
    }),
    grid,
  );

  g.animate((_dt, t) => {
    for (const v of views) {
      v.w.time = t;
      v.tick?.(v.w, t);
      v.ctx.fillStyle = FELT.dark;
      v.ctx.fillRect(0, 0, WORLD_W, H);
      v.r.rect(0, BOOK_ZONE.y + BOOK_ZONE.h, WORLD_W, 1, FELT.base);
      layer.draw(v.w, v.r, 0);
    }
  });
});
