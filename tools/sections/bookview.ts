import '../../src/art';
import { INSURANCE_ITEM } from '../../src/content/book';
import { BOOK_ZONE_H, BOOK_ZONE_Y, bookviewModule } from '../../src/game/bookview';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { FELT } from '../../src/gfx/palette';
import { setTable, type TableFixture } from '../../src/sim/fixtures';
import { ACTIONS, WORLD_W, type Action } from '../../src/sim/types';
import { createWorld, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const layer = bookviewModule.layers![0]!;

function world(lessonId: string, f?: TableFixture): World {
  const w = createWorld({ lessonId });
  bookviewModule.init?.(w);
  if (f) setTable(w, f);
  return w;
}

/** The fixture's hand, just played wrong: the table is showing the feedback. */
function mistake(lessonId: string, f: TableFixture): World {
  const w = world(lessonId);
  const correct = setTable(w, f);
  const item = w.table.item;
  setTable(w, { ...f, phase: 'feedback' });
  const chosen = ACTIONS.find((a) => a !== correct) as Action;
  w.table.last = { item, chosen, correct, right: false, hand: 0 };
  return w;
}

function insuranceMistake(): World {
  const w = world('u4-test', { dealer: [1, 9], hands: [[10, 7]], phase: 'feedback' });
  w.table.last = {
    item: INSURANCE_ITEM,
    chosen: 'insure',
    correct: 'noInsure',
    right: false,
    hand: 0,
  };
  return w;
}

function open(w: World): World {
  w.lesson.bookOpen = true;
  return w;
}

registerGallerySection('Book panel', (root, g) => {
  const zoom = Math.min(g.zoom, 2);
  const live: { w: World; ctx: CanvasRenderingContext2D; r: CanvasRenderer }[] = [];
  const grid = el('div', { class: 'grid' });
  const add = (title: string, w: World): World => {
    const { canvas, ctx } = pixelCanvas(WORLD_W, BOOK_ZONE_H, zoom, FELT.base);
    const r = new CanvasRenderer(ctx);
    // Only the Book row of the playfield is on this canvas.
    r.offsetY = -BOOK_ZONE_Y;
    live.push({ w, ctx, r });
    grid.append(el('div', { class: 'card' }, el('h3', { text: title }), canvas));
    return w;
  };

  add(
    'unit 1 open: hard 16 against a ten',
    world('u1-open', { dealer: [10, 7], hands: [[10, 6]] }),
  );
  add('unit 1 open: nothing pending, no ring', world('u1-open'));
  add('unit 8 open: windowed on soft 18', world('u8-open', { dealer: [9, 7], hands: [[1, 7]] }));
  add(
    'unit 8 open: windowed on a pair of 8s',
    world('u8-open', { dealer: [10, 7], hands: [[8, 8]] }),
  );
  add(
    'mistake in a test (unit 1, six rows cut to five)',
    mistake('u1-test', { dealer: [7, 10], hands: [[10, 6]] }),
  );
  add(
    'mistake in a test (unit 2: double)',
    mistake('u2-test', { dealer: [6, 10], hands: [[6, 5]] }),
  );
  add(
    'mistake in a test (unit 5: split)',
    mistake('u5-test', { dealer: [10, 10], hands: [[8, 8]] }),
  );
  add(
    'mistake in a counting test (unit 10: stand)',
    mistake('u10-test', { dealer: [6, 10], hands: [[10, 3]] }),
  );
  add('peek lesson, shut', world('u1-peek'));
  add('test, shut', world('u1-test'));
  add(
    'insurance pending, book open',
    world('u4-open', { dealer: [1, 9], hands: [[10, 7]], phase: 'insurance' }),
  );
  add('insurance mistake in a test', insuranceMistake());
  add('tags, open', world('u9-open'));
  add('tags test, shut', world('u9-test'));
  add('running count, open', open(world('u10-peek')));
  add('true count, open', open(world('u11-peek')));
  const toggler = add(
    'peek lesson: the book opens and shuts every 2 s (the slide)',
    world('u1-peek', { dealer: [10, 7], hands: [[10, 6]] }),
  );
  root.append(
    el('p', {
      class: 'label',
      text: `The Book row of the table (y ${BOOK_ZONE_Y}–${BOOK_ZONE_Y + BOOK_ZONE_H}) on felt, one canvas per case.`,
    }),
    grid,
  );

  let wasOpen = false;
  g.animate((_dt, t) => {
    const nowOpen = Math.floor(t / 2) % 2 === 1;
    if (nowOpen !== wasOpen) {
      wasOpen = nowOpen;
      toggler.time = t;
      toggler.lesson.bookOpen = nowOpen;
      toggler.events.emit('bookToggled', { open: nowOpen, peek: false });
    }
    for (const v of live) {
      v.w.time = t;
      v.ctx.fillStyle = FELT.base;
      v.ctx.fillRect(0, 0, WORLD_W, BOOK_ZONE_H);
      layer.draw(v.w, v.r, 1);
    }
  });
});
