import '../../src/art';
import { hiLo } from '../../src/content/rules';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { buildShoe } from '../../src/game/cards';
import { tableviewModule } from '../../src/game/tableview';
import { card, hand, setTable, type TableFixture } from '../../src/sim/fixtures';
import type { Card, Hand, HandResult } from '../../src/sim/types';
import { WORLD_W } from '../../src/sim/types';
import { createWorld, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

// The window shown: from just above the rail to just under the bet chips, so both
// neighbours' edges (Vig's zone ends at y 74, the book's starts at y 226) are in view.
const VIEW_TOP = 60;
const VIEW_BOTTOM = 232;
const VIEW_H = VIEW_BOTTOM - VIEW_TOP;

const LAYERS = [...(tableviewModule.layers ?? [])].sort((a, b) => a.z - b.z);

function view(zoom: number): { canvas: HTMLCanvasElement; r: CanvasRenderer } {
  const { canvas, ctx } = pixelCanvas(WORLD_W, VIEW_H, zoom);
  const r = new CanvasRenderer(ctx);
  r.offsetY = -VIEW_TOP;
  return { canvas, r };
}

function render(w: World, r: CanvasRenderer): void {
  for (const layer of LAYERS) layer.draw(w, r, 0);
}

/** A world with a part-used shoe, so the tray has a stack in it. */
function world(lessonId: string, used: number): World {
  const w = createWorld({ lessonId });
  w.table.shoe = buildShoe();
  w.table.shoePos = used;
  return w;
}

function fixture(lessonId: string, used: number, f: TableFixture): World {
  const w = world(lessonId, used);
  setTable(w, f);
  return w;
}

function settled(f: TableFixture, results: readonly HandResult[], used = 150): World {
  const w = fixture('u1-peek', used, { ...f, phase: 'settle' });
  w.table.hands.forEach((h, i) => (h.result = results[i] ?? null));
  return w;
}

function states(): [string, World][] {
  const doubled = fixture('u3-peek', 120, { dealer: [6, 9], hands: [[6, 5, 10]], phase: 'dealer' });
  doubled.table.hands.forEach((h) => (h.doubled = true));

  const splitDoubled = fixture('u7-peek', 200, {
    dealer: [6, 10],
    hands: [
      [8, 3, 9],
      [8, 2],
    ],
    active: 1,
  });
  (splitDoubled.table.hands[0] as Hand).doubled = true;

  const running = fixture('u10-open', 96, { dealer: [5, 10], hands: [[4, 6, 3]] });
  const trueCount = fixture('u11-open', 182, { dealer: [10, 7], hands: [[2, 3, 5, 6]] });
  trueCount.table.runningCount = -7;

  const tag = world('u9-open', 40);
  Object.assign(tag.prompt, { open: true, kind: 'tag', card: card(12, 1), t: 1.3, limit: 4 });
  const tagLate = world('u9-test', 70);
  Object.assign(tagLate.prompt, { open: true, kind: 'tag', card: card(5, 0), t: 2.4, limit: 3 });

  return [
    ['fresh deal, hole hidden', fixture('u1-open', 8, { dealer: [1, 13], hands: [[9, 7]] })],
    ['hard 16 v 10, deciding', fixture('u1-peek', 60, { dealer: [10, 4], hands: [[10, 6]] })],
    [
      'six-card dealer hand',
      fixture('u2-peek', 230, { dealer: [2, 3, 1, 2, 4, 5], hands: [[10, 8]], phase: 'dealer' }),
    ],
    [
      'eight dealer cards, seven player cards',
      fixture('u2-peek', 312, {
        dealer: [1, 1, 2, 1, 2, 1, 3, 6],
        hands: [[1, 2, 1, 3, 1, 2, 4]],
        phase: 'dealer',
      }),
    ],
    [
      'split, second hand active',
      fixture('u7-peek', 104, {
        dealer: [6, 10],
        hands: [
          [8, 10],
          [8, 3],
        ],
        active: 1,
      }),
    ],
    ['split: first hand doubled', splitDoubled],
    ['doubled', doubled],
    ['settled: win', settled({ dealer: [10, 8], hands: [[10, 9]] }, ['win'])],
    ['settled: lose', settled({ dealer: [10, 10], hands: [[10, 8]] }, ['lose'])],
    [
      'settled: bust',
      settled({ dealer: [10, 5], hands: [[10, 6, 8]], holeHidden: true }, ['bust']),
    ],
    ['settled: push', settled({ dealer: [9, 10], hands: [[10, 9]] }, ['push'])],
    ['settled: blackjack', settled({ dealer: [9, 8], hands: [[1, 13]] }, ['blackjack'])],
    [
      'settled split: win and lose',
      settled(
        {
          dealer: [9, 10],
          hands: [
            [8, 3, 10],
            [8, 10],
          ],
        },
        ['win', 'lose'],
      ),
    ],
    ['count readout: running', running],
    ['count readout: true, negative', trueCount],
    ['tag card, 4 s limit', tag],
    ['tag card, last second, test felt', tagLate],
    ['a test: tinted felt', fixture('u1-test', 30, { dealer: [7, 10], hands: [[10, 2]] })],
    ['empty table, fresh shoe', world('u1-open', 0)],
  ];
}

// --- The live replay: a script that does what the table module will do. ---

interface Step {
  /** Seconds to wait before this step. */
  wait: number;
  run(w: World): void;
}

function deal(w: World, to: 'player' | 'dealer', handIndex: number, rank: number, faceUp = true) {
  const t = w.table;
  const c: Card = card(rank, t.shoePos);
  const cards = to === 'dealer' ? t.dealer : (t.hands[handIndex] as Hand).cards;
  cards.push(c);
  t.shoePos++;
  if (faceUp) t.runningCount += hiLo(rank);
  w.events.emit('cardDealt', {
    to,
    hand: to === 'dealer' ? 0 : handIndex,
    index: cards.length - 1,
    rank: c.rank,
    suit: c.suit,
    faceUp,
  });
}

function start(w: World): void {
  const t = w.table;
  t.dealer = [];
  t.hands = [hand([])];
  t.active = 0;
  t.holeHidden = true;
  t.phase = 'deal';
  w.events.emit('handStarted', { item: -1 });
}

function reveal(w: World): void {
  const t = w.table;
  const hole = t.dealer[1] as Card;
  t.phase = 'dealer';
  t.holeHidden = false;
  t.runningCount += hiLo(hole.rank);
  w.events.emit('holeRevealed', { rank: hole.rank, suit: hole.suit });
}

function settle(w: World, results: readonly HandResult[]): void {
  w.table.phase = 'settle';
  w.table.hands.forEach((h, i) => {
    h.result = results[i] ?? null;
    w.events.emit('handSettled', { hand: i, result: h.result ?? 'push', net: 0 });
  });
}

const GAP = 0.18;
const SCRIPT: readonly Step[] = [
  // A pair of eights against a six: split, double the first, stand on the second.
  { wait: 0.6, run: start },
  { wait: GAP, run: (w) => deal(w, 'player', 0, 8) },
  { wait: GAP, run: (w) => deal(w, 'dealer', 0, 6) },
  { wait: GAP, run: (w) => deal(w, 'player', 0, 8) },
  { wait: GAP, run: (w) => deal(w, 'dealer', 0, 10, false) },
  { wait: GAP, run: (w) => (w.table.phase = 'player') },
  {
    wait: 0.9,
    run: (w) => {
      const [a, b] = (w.table.hands[0] as Hand).cards as [Card, Card];
      w.table.hands = [hand([], { fromSplit: true }), hand([], { fromSplit: true })];
      (w.table.hands[0] as Hand).cards.push(a);
      (w.table.hands[1] as Hand).cards.push(b);
      w.events.emit('handSplit', {});
    },
  },
  { wait: 0.3, run: (w) => deal(w, 'player', 0, 3) },
  {
    wait: 0.8,
    run: (w) => {
      (w.table.hands[0] as Hand).doubled = true;
      deal(w, 'player', 0, 10);
    },
  },
  {
    wait: 0.5,
    run: (w) => {
      w.table.active = 1;
      deal(w, 'player', 1, 10);
    },
  },
  { wait: 0.8, run: reveal },
  { wait: 0.5, run: (w) => deal(w, 'dealer', 0, 13) },
  { wait: 0.5, run: (w) => settle(w, ['win', 'win']) },
  // Sixteen against a two, hit to 21; the dealer needs seven cards to get to 17.
  { wait: 1.6, run: start },
  { wait: GAP, run: (w) => deal(w, 'player', 0, 10) },
  { wait: GAP, run: (w) => deal(w, 'dealer', 0, 2) },
  { wait: GAP, run: (w) => deal(w, 'player', 0, 6) },
  { wait: GAP, run: (w) => deal(w, 'dealer', 0, 3, false) },
  { wait: GAP, run: (w) => (w.table.phase = 'player') },
  { wait: 0.8, run: (w) => deal(w, 'player', 0, 5) },
  { wait: 0.7, run: reveal },
  { wait: 0.4, run: (w) => deal(w, 'dealer', 0, 2) },
  { wait: 0.4, run: (w) => deal(w, 'dealer', 0, 2) },
  { wait: 0.4, run: (w) => deal(w, 'dealer', 0, 3) },
  { wait: 0.4, run: (w) => deal(w, 'dealer', 0, 1) },
  { wait: 0.4, run: (w) => deal(w, 'dealer', 0, 4) },
  { wait: 0.5, run: (w) => settle(w, ['win']) },
  // A natural against a ten that turns over a nine.
  { wait: 1.6, run: start },
  { wait: GAP, run: (w) => deal(w, 'player', 0, 1) },
  { wait: GAP, run: (w) => deal(w, 'dealer', 0, 10) },
  { wait: GAP, run: (w) => deal(w, 'player', 0, 12) },
  { wait: GAP, run: (w) => deal(w, 'dealer', 0, 9, false) },
  { wait: 0.8, run: reveal },
  { wait: 0.5, run: (w) => settle(w, ['blackjack']) },
  { wait: 1.2, run: () => {} },
];

registerGallerySection('Table view', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: `Playfield y ${VIEW_TOP}–${VIEW_BOTTOM}: the rail at y 70, the dealer zone, the player zone down to the bet chips. Fixture states first, then a scripted replay that emits the table's events so the slides, the flip and the split can be seen.`,
    }),
  );

  const grid = el('div', { class: 'grid' });
  for (const [title, w] of states()) {
    const v = view(g.zoom);
    render(w, v.r);
    grid.append(el('div', { class: 'card' }, el('h3', { text: title }), v.canvas));
  }
  root.append(grid);

  // Unit 11: a true-count lesson with the book open, so the readout runs too.
  const w = world('u11-open', 130);
  tableviewModule.init?.(w);
  const live = view(Math.max(2, g.zoom));
  let step = 0;
  let wait = (SCRIPT[0] as Step).wait;
  g.animate((dt) => {
    const d = Math.min(dt, 0.1);
    w.time += d;
    wait -= d;
    while (wait <= 0) {
      (SCRIPT[step] as Step).run(w);
      step = (step + 1) % SCRIPT.length;
      // Loop on a fresh shoe before the tray overflows.
      if (step === 0 && w.table.shoePos > 250) {
        w.table.shoePos = 0;
        w.table.runningCount = 0;
      }
      wait += (SCRIPT[step] as Step).wait;
    }
    render(w, live.r);
  });
  root.append(
    el('div', { class: 'card' }, el('h3', { text: 'live: scripted rounds' }), live.canvas),
  );
});
