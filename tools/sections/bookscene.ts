import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { FELT } from '../../src/gfx/palette';
import { dayNumber } from '../../src/meta';
import { BookScene, WAVE_TIME } from '../../src/scenes/BookScene';
import { StatsScene } from '../../src/scenes/StatsScene';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const SAVES = ['fresh', 'mid', 'all'] as const;
/** The Book reopens this often, so the wave can be watched. */
const REPLAY = WAVE_TIME + 3.4;

// The Book and Stats screens drawn by the real scenes for each debug save (display only:
// nothing here takes input).
registerGallerySection('Book and Stats screens', (root, g) => {
  const today = dayNumber();
  const zoom = Math.min(g.zoom, 2);
  const grid = el('div', { class: 'grid' });
  const views: { make: () => Scene; scene: Scene; r: CanvasRenderer }[] = [];
  const add = (name: string, make: () => Scene): void => {
    const c = pixelCanvas(240, 400, zoom, FELT.dark);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    views.push({ make, scene: make(), r: new CanvasRenderer(c.ctx) });
  };
  for (const id of SAVES) {
    const save = debugSave(id, today);
    add(`Book, strength: ${id}`, () => new BookScene(save));
    add(`Book, answers: ${id}`, () => new BookScene(save, 'answers'));
    add(`Stats: ${id}`, () => new StatsScene(save, today));
  }
  root.append(grid);
  let age = 0;
  g.animate((dt) => {
    age += dt;
    const replay = age >= REPLAY;
    if (replay) age = 0;
    for (const v of views) {
      if (replay) v.scene = v.make();
      v.scene.update(Math.min(dt, 0.05));
      v.scene.render(v.r, 1);
    }
  });
});
