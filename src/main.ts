import './art';
import { installAudio, setMuted } from './audio';
import { flags } from './debug/flags';
import { DebugOverlay } from './debug/overlay';
import { Display } from './engine/display';
import { Loop } from './engine/loop';
import { SceneManager } from './engine/scene';
import { ACTION_RECTS, BOOK_ZONE, INSURANCE_RECTS, optionRect, type Rect } from './game/controls';
import { hintChoice } from './game/hint';
import { hudLayout, setHudViewport } from './game/hud';
import { CanvasRenderer } from './gfx/canvasRenderer';
import { setHitstopSink } from './gfx/fx';
import { attachInput, input } from './input';
import { getSettings, onSaveChange } from './meta';
import { platform, requestPersistentStorage } from './platform';
import { registerServiceWorker, selectPlatform } from './platform/select';
import { flow, initFlow } from './scenes/flow';
import { ACTIONS, type Choice } from './sim/types';
import { GameScene } from './scenes/GameScene';
import { applySettings, bindWasdNav, isUiScene, MenuScene, setMinHitSize } from './ui';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('#game canvas missing');

const display = new Display(canvas, flags.h);
const renderer = new CanvasRenderer(display.ctx);
display.onResize((l) => {
  renderer.offsetY = l.playfieldOffsetY;
  setHudViewport(l);
  // Menu tap targets stay at least 44 CSS px on every display.
  setMinHitSize((44 * l.dpr * l.logicalW) / l.destW);
});

const scenes = new SceneManager();
attachInput(display);
input.onPointer = (e) => scenes.pointer(e);
initFlow(scenes);
// Menu keys go to whichever scene is on top; GameScene takes pause via `pauseRequested`.
input.onUi = (e) => {
  const top = scenes.top;
  if (isUiScene(top)) top.onUi(e);
};
bindWasdNav((dx, dy) => {
  const top = scenes.top;
  if (isUiScene(top)) top.onUi({ kind: 'nav', dx, dy });
});

const perf = new DebugOverlay();
const currentWorld = () => GameScene.current?.world ?? null;

// The dev hooks contract (docs/tech-stack.md → "Dev hooks"): e2e, store screenshots
// and ad capture drive the game through these, so keep their names and shapes.
if (import.meta.env.DEV) {
  const hooks = window as unknown as { __scene: unknown; __game: unknown };
  /** Logical buffer px → the CSS px to click. */
  const css = (v: number, dest: number): number => {
    const l = display.layout;
    return (dest + v * l.scale) / l.dpr;
  };
  hooks.__scene = {
    name: (): string => scenes.top?.constructor.name ?? '',
    depth: (): number => scenes.depth,
    items: () => {
      const top = scenes.top;
      if (!(top instanceof MenuScene)) return [];
      const l = display.layout;
      return top.menuItems().map(({ id, x, y, w, h }) => ({
        id,
        x,
        y,
        w,
        h,
        cssX: css(x + w / 2, l.destX),
        cssY: css(y + h / 2, l.destY),
      }));
    },
    flow,
  };
  hooks.__game = {
    /** The run's world, also while a pause or results overlay is on top of it; null in menus. */
    get world() {
      return currentWorld();
    },
    /** Queues a press on the lesson in progress, as a tap would; nothing in menus. */
    press: (choice: Choice): void => GameScene.current?.press(choice),
    /** The right press at this moment (see `hintChoice`), or null. */
    hint: (): Choice | null => {
      const w = currentWorld();
      return w ? hintChoice(w) : null;
    },
    /**
     * What a tap can press right now: the prompt's options, or the insurance pair, or the
     * four actions (`enabled` when legal), and the book zone. Rects in buffer px, with the
     * CSS-px centre to tap and the CSS-px size. `[]` in menus.
     */
    buttons: () => {
      const w = currentWorld();
      if (!w) return [];
      const l = display.layout;
      const top = hudLayout().pfTop;
      const k = l.scale / l.dpr;
      const out: object[] = [];
      const add = (id: Choice, r: Rect, enabled: boolean): void => {
        out.push({
          id,
          enabled,
          x: r.x,
          y: r.y + top,
          w: r.w,
          h: r.h,
          cssX: css(r.x + r.w / 2, l.destX),
          cssY: css(r.y + top + r.h / 2, l.destY),
          cssW: r.w * k,
          cssH: r.h * k,
        });
      };
      const p = w.prompt;
      const t = w.table;
      if (p.open) {
        const n = Math.min(p.options.length, 5);
        for (let i = 0; i < n; i++) add(`opt${i}` as Choice, optionRect(i, n), p.chosen === -1);
      } else if (t.phase === 'insurance') {
        add('insure', INSURANCE_RECTS.insure, true);
        add('noInsure', INSURANCE_RECTS.noInsure, true);
      } else {
        for (const a of ACTIONS) add(a, ACTION_RECTS[a], t.phase === 'player' && t.legal[a]);
      }
      add('book', BOOK_ZONE, true);
      return out;
    },
    /** CSS-px centre of the HUD's pause button. */
    pause: () => {
      const l = display.layout;
      const hit = hudLayout().pauseHit;
      return { cssX: css(hit.x + hit.w / 2, l.destX), cssY: css(hit.y + hit.h / 2, l.destY) };
    },
  };
}
if (flags.perf) {
  (window as unknown as { __perf: unknown }).__perf = Object.assign(
    () => perf.stats(currentWorld()),
    { reset: () => perf.reset() },
  );
}

const loop = new Loop({
  update(dt) {
    const t0 = performance.now();
    scenes.update(dt);
    input.endTick();
    perf.recordTick(performance.now() - t0);
  },
  render(alpha) {
    const t0 = performance.now();
    scenes.render(renderer, alpha);
    if (flags.debug) perf.draw(renderer, currentWorld());
    display.present();
    const now = performance.now();
    perf.recordFrame(now - t0, now);
  },
});

setHitstopSink((s) => loop.hitstop(s));

// Native shell: swap in Capacitor services before anything subscribes to the platform.
await selectPlatform();
// Fires on load and on every change, so saved volumes reach the mixer before any sound.
onSaveChange((save) => applySettings(save.settings));
applySettings(getSettings());

// Page hidden on the web, App.pause in the native shell: a run in progress gets the pause menu.
platform.lifecycle.onPause(() => {
  const top = scenes.top;
  if (top instanceof GameScene) top.pauseNow();
});
if (platform.kind === 'native') {
  platform.lifecycle.onPause(() => loop.pause());
  platform.lifecycle.onResume(() => syncLifecycle());
} else {
  // localStorage is best-effort storage; this lowers the odds of the save being evicted.
  void requestPersistentStorage();
}

// Pause whenever the page is hidden; resume() discards the elapsed time.
function syncLifecycle(): void {
  if (document.visibilityState === 'hidden') loop.pause();
  else if (loop.paused) loop.resume();
}
document.addEventListener('visibilitychange', syncLifecycle);
window.addEventListener('pagehide', () => loop.pause());
window.addEventListener('pageshow', syncLifecycle);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Unlocks audio on the first gesture and suspends it with the page lifecycle.
installAudio();
if (flags.mute) setMuted(true);

// BootScene loads the save, then goes to the title (or straight into a run: `?sandbox`, `?t=`).
flow.boot();
loop.start();
registerServiceWorker();
