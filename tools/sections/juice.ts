import '../../src/art';
import { INSURANCE_ITEM } from '../../src/content/book';
import { lessonById } from '../../src/content/course';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { drawCard } from '../../src/gfx/cards';
import { fxModule } from '../../src/gfx/fx';
import { BRASS, FELT, WOOD } from '../../src/gfx/palette';
import { createGame } from '../../src/game/game';
import { BET_Y, DEALER_X, DEALER_Y, HAND_Y, handX, juiceModule } from '../../src/game/juice';
import type { GameModule } from '../../src/game/module';
import { setTable, type TableFixture } from '../../src/sim/fixtures';
import { WORLD_H, WORLD_W, type Card } from '../../src/sim/types';
import type { World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;
const ITEM = 84;

const ONE_HAND: TableFixture = { dealer: [10, 6], hands: [[10, 6]] };
const SPLIT: TableFixture = {
  dealer: [1, 6],
  hands: [
    [8, 3],
    [8, 5, 2],
  ],
};

// A stand-in for the table view (T12): just enough felt, cards and chips to aim at.
const fixtureTable: GameModule = {
  name: 'fixtureTable',
  layers: [
    {
      name: 'fixtureTable',
      z: 0,
      draw(w, r) {
        r.rect(-4, -4, WORLD_W + 8, WORLD_H + 8, FELT.dark);
        r.rect(6, 5, 164, 5, FELT.outline);
        r.rect(6, 5, 164, 5, BRASS.base);
        r.rect(0, 226, WORLD_W, 80, WOOD.dark);
        r.rect(0, 310, WORLD_W, 90, FELT.base);
        const t = w.table;
        t.dealer.forEach((c: Card, i) => {
          const x = DEALER_X + (i - (t.dealer.length - 1) / 2) * 26;
          drawCard(r, c, x, DEALER_Y, { faceUp: i !== 1 || !t.holeHidden });
        });
        t.hands.forEach((h, i) => {
          const hx = handX(i, t.hands.length);
          const n = h.cards.length;
          h.cards.forEach((c, k) => {
            drawCard(r, c, hx + (k - (n - 1) / 2) * 16, HAND_Y + (k - (n - 1) / 2) * 3);
          });
          r.sprite('chip_bet', hx, BET_Y);
        });
      },
    },
  ],
};

type Fire = (w: World) => void;

function graded(right: boolean, hand: number, insurance = false): Fire {
  return (w) =>
    w.events.emit('decisionGraded', {
      item: insurance ? INSURANCE_ITEM : ITEM,
      hand,
      chosen: insurance ? 'insure' : 'stand',
      correct: insurance ? (right ? 'insure' : 'noInsure') : right ? 'stand' : 'hit',
      right,
    });
}

/** The gallery owns this world, so it may set the lesson the way the director would. */
function endLesson(w: World, test: boolean): void {
  w.lesson.spec = lessonById(test ? 'u1-test' : 'u1-open');
  w.lesson.decisions = w.lesson.right = 20;
  w.events.emit('runOver', { victory: true });
}

const ACTIONS: readonly (readonly [string, Fire])[] = [
  ['new hand', (w) => (setTable(w, ONE_HAND), w.events.emit('handStarted', { item: ITEM }))],
  ['new split hand', (w) => (setTable(w, SPLIT), w.events.emit('handStarted', { item: ITEM }))],
  ['right', graded(true, 0)],
  ['right (hand 2)', graded(true, 1)],
  ['right (insurance)', graded(true, 0, true)],
  ['wrong', graded(false, 0)],
  ['wrong (hand 2)', graded(false, 1)],
  ['wrong (insurance)', graded(false, 0, true)],
  ['win', (w) => w.events.emit('handSettled', { hand: 0, result: 'win', net: 1 })],
  ['blackjack', (w) => w.events.emit('handSettled', { hand: 0, result: 'blackjack', net: 1.5 })],
  ['win (hand 2)', (w) => w.events.emit('handSettled', { hand: 1, result: 'win', net: 1 })],
  ['walked out', (w) => w.events.emit('walkedOut', {})],
  ['lesson passed', (w) => endLesson(w, false)],
  ['perfect test', (w) => endLesson(w, true)],
  [
    'mastered',
    (w) => w.events.emit('itemGraded', { item: ITEM, right: true, credit: true, from: 4, to: 5 }),
  ],
  ['reset', (w) => (setTable(w, ONE_HAND), w.events.emit('runStarted', { time: 0 }))],
];

registerGallerySection('Juice', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: 'The juice module over a stand-in table, with the fx module attached. Stamps and payout chips stay until "new hand"; the spotlight stays until "reset". Hitstop and haptics are not felt here.',
    }),
  );
  const game = createGame({
    seed: 'gallery',
    lessonId: 'u1-open',
    modules: [fixtureTable, fxModule, juiceModule],
  });
  const w = game.world;
  setTable(w, ONE_HAND);

  const bar = el('div', { class: 'grid' });
  ACTIONS.forEach(([name, fire]) => {
    const b = el('button', { text: name });
    b.addEventListener('click', () => fire(w));
    bar.append(b);
  });

  // The pops last a tenth of a second: slow motion is the only way to see them land.
  let speed = 1;
  const slow = el('button', { text: 'slow motion: off' });
  slow.addEventListener('click', () => {
    speed = speed === 1 ? 0.1 : 1;
    slow.textContent = `slow motion: ${speed === 1 ? 'off' : 'on'}`;
  });
  bar.append(slow);

  const { canvas, ctx } = pixelCanvas(WORLD_W, WORLD_H, Math.min(g.zoom, 2), FELT.dark);
  const r = new CanvasRenderer(ctx);
  let acc = 0;
  g.animate((dt) => {
    acc = Math.min(acc + dt * speed, 0.1);
    while (acc >= DT) {
      acc -= DT;
      game.step(DT);
    }
    game.render(r, acc / DT);
  });
  root.append(bar, canvas);
});
