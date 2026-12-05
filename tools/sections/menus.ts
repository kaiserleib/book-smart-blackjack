import '../../src/art';
import { bookAction, cellId, rowIndex } from '../../src/content/book';
import { LESSONS } from '../../src/content/course';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { ALERT, BURGUNDY, FELT, OKAY } from '../../src/gfx/palette';
import type { Renderer } from '../../src/gfx/renderer';
import type { LessonSummary } from '../../src/game/lesson';
import { applyLesson, dayNumber, type SaveData } from '../../src/meta';
import { drawBar } from '../../src/gfx/ui';
import { introPages } from '../../src/content/intro';
import { CourseScene } from '../../src/scenes/CourseScene';
import { IntroScene } from '../../src/scenes/IntroScene';
import type { ResultsData } from '../../src/scenes/flow';
import { ResultsOverlay } from '../../src/scenes/ResultsOverlay';
import { SettingsOverlay } from '../../src/scenes/SettingsOverlay';
import { TitleScene } from '../../src/scenes/TitleScene';
import {
  BANDS_ALERT,
  BANDS_BRASS,
  BANDS_CREAM,
  DIM,
  drawBackdrop,
  drawBigText,
  drawButton,
  drawLogo,
  drawPanel,
  debugSave,
  drawPipRow,
  GOLD,
  rampBands,
  TEXT,
  type ButtonTone,
  type MenuItem,
} from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const TONES: readonly ButtonTone[] = ['wood', 'hit', 'stand', 'double', 'split', 'alert'];
const STATES = ['REST', 'FOCUS', 'PRESS', 'OFF'] as const;

function box(x: number, y: number, w: number, h: number): MenuItem {
  return { id: '', x, y, w, h };
}

/** Backdrop, logo, a panel with each heading band, a bar, and the two settings rows. */
function drawKit(r: Renderer, t: number): void {
  drawBackdrop(r, t);
  drawLogo(r, 120, 20);
  drawPanel(r, 12, 100, 216, 150);
  drawBigText(r, 'BRASS', 66, 110, 2, BANDS_BRASS);
  drawBigText(r, 'CREAM', 174, 110, 2, BANDS_CREAM);
  drawBigText(r, 'BURGUNDY', 66, 132, 2, rampBands(BURGUNDY));
  drawBigText(r, 'ALERT', 174, 132, 2, BANDS_ALERT);
  r.text('TEXT', 24, 158, { color: TEXT });
  r.text('DIM', 70, 158, { color: DIM });
  r.text('GOLD', 108, 158, { color: GOLD });
  drawBar(r, 156, 158, 60, 7, (t * 12) % 60, 60);
  drawPipRow(r, box(20, 174, 200, 22), 'MUSIC', 3, 5, { focused: false, t });
  drawPipRow(r, box(20, 198, 200, 22), 'SOUND', 4, 5, { focused: true, t });
  drawButton(r, box(20, 222, 200, 22), 'HAPTICS', { focused: false, t, value: 'ON' });
  drawPanel(r, 12, 262, 104, 60, ALERT);
  r.text('ACCENT: ALERT', 64, 270, { align: 'center', color: DIM });
  drawButton(r, box(22, 288, 84, 22), 'BARE', { focused: false, t, bare: true });
  drawPanel(r, 124, 262, 104, 60, OKAY);
  r.text('ACCENT: OKAY', 176, 270, { align: 'center', color: DIM });
  drawButton(r, box(134, 288, 84, 22), 'BARE', { focused: true, t, bare: true });
}

/** Every tone (rows) in every state (columns), on the felt and on a panel. */
function drawButtons(r: Renderer, t: number): void {
  drawBackdrop(r, t);
  const bw = 52;
  const colX = (c: number): number => 10 + c * (bw + 5);
  STATES.forEach((s, c) => r.text(s, colX(c) + bw / 2, 14, { align: 'center', color: DIM }));
  const grid = (y0: number, bh: number): void => {
    TONES.forEach((tone, row) => {
      STATES.forEach((_, c) => {
        drawButton(r, box(colX(c), y0 + row * (bh + 4), bw, bh), tone.toUpperCase(), {
          focused: c === 1,
          pressed: c === 2,
          disabled: c === 3,
          tone,
          t,
        });
      });
    });
  };
  grid(28, 24);
  drawPanel(r, 2, 200, 236, 194);
  grid(210, 26);
}

/** A miss on a real cell: the right play is looked up in the book, never written here. */
function miss(row: string, col: number): ResultsData['misses'][number] {
  const item = cellId(rowIndex(row), col);
  const correct = bookAction(item, true);
  return { item, chosen: correct === 'hit' ? 'stand' : 'hit', correct };
}

/** A results screen for `lessonId` as the save would record it. */
function results(
  save: SaveData,
  lessonId: string,
  over: Partial<LessonSummary>,
  misses: ResultsData['misses'],
): Scene {
  const spec = LESSONS[lessonId];
  const summary: LessonSummary = {
    lessonId,
    completed: true,
    walkedOut: false,
    decisions: 25,
    right: 25,
    checks: 0,
    checksRight: 0,
    xp: 250,
    promoted: 9,
    bestStreak: 25,
    ...over,
  };
  const { record } = applyLesson(save, summary, save.memory, dayNumber());
  const scene = new ResultsOverlay();
  scene.enter({
    launch: { lessonId },
    summary,
    record,
    misses,
    kind: spec?.kind ?? 'open',
    unit: spec?.unit ?? 0,
  } satisfies ResultsData);
  return scene;
}

function entered(scene: Scene, data: unknown): Scene {
  scene.enter(data);
  return scene;
}

// The theme kit, then the menu screens drawn by the real scenes (display only: nothing
// here takes input).
registerGallerySection('Menus', (root, g) => {
  const saves = { fresh: debugSave('fresh'), mid: debugSave('mid'), all: debugSave('all') };
  const SIX = [
    miss('H16', 8),
    miss('H12', 0),
    miss('S18', 7),
    miss('P9', 5),
    miss('H11', 9),
    miss('PA', 4),
  ];
  const screens: [string, Scene][] = [
    ['Title: new player', entered(new TitleScene(), { save: saves.fresh })],
    ['Title: mid', entered(new TitleScene(), { save: saves.mid })],
    ...introPages().map((p, page): [string, Scene] => [
      `Intro ${page + 1}: ${p.title}`,
      entered(new IntroScene(), { page }),
    ]),
    ['Course: fresh', entered(new CourseScene(), { save: saves.fresh })],
    ['Course: mid', entered(new CourseScene(), { save: saves.mid })],
    ['Course: all', entered(new CourseScene(), { save: saves.all })],
    ['Settings', new SettingsOverlay()],
    // u4-test on the mid save: every bonus, a chip, and the rank moves.
    ['Results: passed, flawless', results(saves.mid, 'u4-test', { xp: 520 }, [])],
    [
      'Results: lesson done, with misses',
      results(saves.mid, 'u4-peek', { decisions: 24, right: 18, xp: 78, promoted: 5 }, SIX),
    ],
    [
      'Results: walked out',
      results(
        saves.mid,
        'u4-test',
        { completed: false, walkedOut: true, decisions: 14, right: 11, xp: 110, promoted: 2 },
        SIX.slice(0, 3),
      ),
    ],
    [
      'Results: cashed out',
      results(
        saves.all,
        'floor',
        { decisions: 61, right: 58, checks: 12, checksRight: 10, xp: 730, promoted: 0 },
        SIX.slice(3, 5),
      ),
    ],
  ];
  const zoom = Math.min(g.zoom, 2);
  const grid = el('div', { class: 'grid' });
  const kits = (
    [
      ['Backdrop, logo, panel', drawKit],
      ['Buttons: every tone and state', drawButtons],
    ] as const
  ).map(([name, draw]) => {
    const c = pixelCanvas(240, 400, zoom, FELT.dark);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { draw, r: new CanvasRenderer(c.ctx) };
  });
  const views = screens.map(([name, scene]) => {
    const c = pixelCanvas(240, 400, zoom, FELT.dark);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { scene, c, r: new CanvasRenderer(c.ctx) };
  });
  root.append(grid);
  g.animate((dt, t) => {
    for (const k of kits) k.draw(k.r, t);
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      // Overlays draw over a frozen game; stand in for it with plain felt.
      v.c.ctx.fillStyle = FELT.base;
      v.c.ctx.fillRect(0, 0, 240, 400);
      v.scene.render(v.r, 1);
    }
  });
});
