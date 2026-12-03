import { INSURANCE_ITEM } from '../../src/content/book';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { Fx } from '../../src/gfx/fx';
import { FELT } from '../../src/gfx/palette';
import { setTable } from '../../src/sim/fixtures';
import { WORLD_H, WORLD_W } from '../../src/sim/types';
import { createWorld, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;

/** Each button fires the events a gameplay module would; `n` counts presses to vary them. */
const ONE_HAND = { dealer: [10, 6], hands: [[10, 6]] } as const;
const SPLIT = {
  dealer: [1, 6],
  hands: [
    [8, 3],
    [8, 5],
  ],
} as const;
const RIGHT = { item: 84, hand: 0, chosen: 'hit', correct: 'hit', right: true } as const;
const WRONG = { item: 84, hand: 0, chosen: 'stand', correct: 'hit', right: false } as const;

/** Each button fires the events a gameplay module would; `n` counts presses to vary them. */
const ACTIONS: readonly (readonly [string, (w: World, n: number) => void])[] = [
  [
    'right',
    (w, n) => {
      setTable(w, ONE_HAND);
      w.events.emit('decisionGraded', RIGHT);
      w.events.emit('scoreChanged', { score: 0, delta: [2, 5, 10][n % 3]!, x: 120, y: 160 });
    },
  ],
  [
    'right (split, hand 2)',
    (w) => {
      setTable(w, SPLIT);
      w.events.emit('decisionGraded', { ...RIGHT, hand: 1 });
    },
  ],
  [
    'wrong',
    (w) => {
      setTable(w, ONE_HAND);
      w.events.emit('decisionGraded', WRONG);
      // The juice module's part, so the shards are seen with the shake they come with.
      w.events.emit('shake', { mag: 3, dur: 0.25 });
    },
  ],
  [
    'wrong (insurance)',
    (w) => {
      setTable(w, SPLIT);
      w.events.emit('decisionGraded', { ...WRONG, item: INSURANCE_ITEM });
      w.events.emit('shake', { mag: 3, dur: 0.25 });
    },
  ],
  ['shake', (w) => w.events.emit('shake', { mag: 3, dur: 0.5 })],
  ['toast', (w, n) => w.events.emit('toast', { text: `TOAST ${n + 1}` })],
];

registerGallerySection('FX', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: 'Every fx reaction, fired by hand: brass ring and sparks at the hand for a right decision, alert shards for a wrong one (at the dealer for insurance). Shake moves the whole playfield; toasts stay put. Stamps, ticks and the rest are in the Juice section.',
    }),
  );
  const w = createWorld({ seed: 'gallery' });
  // Hitstop and haptics are left out: the gallery has no loop to freeze.
  const fx = new Fx({ haptic: () => {}, hitstop: () => {} });
  fx.attach(w);

  const bar = el('div', { class: 'grid' });
  ACTIONS.forEach(([name, fire]) => {
    let n = 0;
    const b = el('button', { text: name });
    b.addEventListener('click', () => fire(w, n++));
    bar.append(b);
  });

  const { canvas, ctx } = pixelCanvas(WORLD_W, WORLD_H, g.zoom, FELT.dark);
  const r = new CanvasRenderer(ctx);
  let acc = 0;
  g.animate((dt) => {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      acc -= DT;
      w.time += DT;
      fx.update(DT);
    }
    ctx.fillStyle = FELT.dark;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    r.shakeX = fx.shake.x;
    r.shakeY = fx.shake.y;
    // Faint lattice so the shake can be seen.
    for (let y = 28; y < WORLD_H; y += 48) r.rect(0, y, WORLD_W, 1, FELT.base);
    for (let x = 0; x < WORLD_W; x += 40) r.rect(x, 0, 1, WORLD_H, FELT.base);
    fx.draw(r, acc / DT);
    r.shakeX = 0;
    r.shakeY = 0;
    fx.drawOverlay(r);
  });
  root.append(bar, canvas);
});
