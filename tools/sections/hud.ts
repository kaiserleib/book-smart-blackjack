import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { FELT } from '../../src/gfx/palette';
import { createGame, type Game } from '../../src/game/game';
import { hudModule } from '../../src/game/hud';
import { WORLD_W } from '../../src/sim/types';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;
/** Seconds between the stand-in director's hands. */
const HAND_EVERY = 0.7;

interface Case {
  label: string;
  lessonId: string;
  height: number;
  /** One stand-in hand: the section plays the director, since the HUD only reads. */
  hand(game: Game, n: number): void;
}

function countHand(game: Game, n: number): void {
  const l = game.world.lesson;
  l.counted = n % (l.spec.target + 3);
  if (l.counted > l.spec.target) l.counted = l.spec.target;
  game.world.events.emit('lessonProgress', { counted: l.counted, target: l.spec.target });
}

const CASES: readonly Case[] = [
  { label: 'u1-open: the bar', lessonId: 'u1-open', height: 400, hand: countHand },
  {
    label: 'u1-test: strikes',
    lessonId: 'u1-test',
    height: 400,
    hand(game, n) {
      countHand(game, n);
      const w = game.world;
      if (n % 6 !== 5) return;
      w.run.lives = w.run.lives > 0 ? w.run.lives - 1 : w.lesson.maxStrikes;
      if (w.run.lives < w.lesson.maxStrikes) w.events.emit('lifeLost', { livesLeft: w.run.lives });
    },
  },
  {
    label: 'floor: the streak',
    lessonId: 'floor',
    height: 400,
    hand(game, n) {
      const l = game.world.lesson;
      l.streak = n % 14;
      l.bestStreak = Math.max(l.bestStreak, l.streak);
    },
  },
  { label: 'u10-test at 520: bands', lessonId: 'u10-test', height: 520, hand: countHand },
  { label: 'review at 460: bands', lessonId: 'review', height: 460, hand: countHand },
];

// The HUD alone over plain felt, with the section standing in for the director.
registerGallerySection('HUD', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: 'The top row and the bands over plain felt, with the section standing in for the director: a hand every 0.7 s, a strike every sixth.',
    }),
  );
  const grid = el('div', { class: 'grid' });
  for (const c of CASES) {
    const game = createGame({ seed: 'gallery', lessonId: c.lessonId, modules: [hudModule] });
    const { canvas, ctx } = pixelCanvas(WORLD_W, c.height, Math.min(g.zoom, 2));
    const r = new CanvasRenderer(ctx);
    r.offsetY = Math.floor((c.height - 400) / 2);
    let acc = 0;
    let since = 0;
    let n = 0;
    g.animate((dt) => {
      acc = Math.min(acc + dt, 0.1);
      while (acc >= DT) {
        acc -= DT;
        since += DT;
        if (since >= HAND_EVERY) {
          since = 0;
          c.hand(game, ++n);
        }
        game.step(DT);
      }
      r.rect(0, 0, WORLD_W, 400, FELT.base);
      game.render(r, acc / DT);
    });
    grid.append(el('div', { class: 'card' }, canvas, el('div', { class: 'label', text: c.label })));
  }
  root.append(grid);
});
