import { attachAudio } from '../audio';
import { lessonById } from '../content/course';
import { TIMING } from '../content/timing';
import { flags } from '../debug/flags';
import { randomSeedString } from '../engine/rng';
import type { Scene, ScenePointer } from '../engine/scene';
import { choiceAt, choiceForKey } from '../game/controls';
import { createGame, type Game } from '../game/game';
import { hudLayout, hudPauseHit } from '../game/hud';
import { cashOut, startRun, summarize } from '../game/lesson';
import { reviewSpec } from '../game/srs';
import type { Renderer } from '../gfx/renderer';
import { input } from '../input';
import { getSave, recordLesson } from '../meta';
import type { Choice } from '../sim/types';
import type { World } from '../sim/world';
import { flow, today, type ResultsData } from './flow';

export interface GameSceneData {
  /** Lesson id from `content/course.ts`; default the first lesson. */
  lessonId?: string;
  /** Default: `?seed=`, else a fresh random seed, so no two lessons deal alike. */
  seed?: string;
  /** Start with this many hands already counted ("jump to moment", `?t=`). */
  startT?: number;
}

/**
 * Owns one lesson: a `Game` from launch until the lesson ends or the player leaves.
 * Pause and results are overlays pushed over this scene; it doesn't update while one
 * is up, which is what pauses the sim.
 */
export class GameScene implements Scene {
  /** The lesson in progress, also while an overlay is on top of it (dev hooks, lifecycle). */
  static current: GameScene | null = null;
  private game: Game | null = null;
  private data: GameSceneData = {};
  private detachAudio: (() => void) | null = null;
  private detachKeys: (() => void) | null = null;
  // Requests are acted on after the tick's systems, never mid-tick.
  private pauseWanted = false;
  /** The press waiting for the next tick. One per tick: a second press replaces it. */
  private choice: Choice | null = null;
  /** Set once the lesson is in the save: at `runOver`, or when the player leaves it. */
  private results: ResultsData | null = null;
  private recorded = false;
  private today = 0;
  private overT = 0;

  get world(): World | null {
    return this.game?.world ?? null;
  }

  /** What RESTART and RETRY relaunch: the same lesson, dealt afresh. */
  get relaunch(): GameSceneData {
    return { lessonId: this.data.lessonId };
  }

  enter(data?: unknown): void {
    this.data = (data ?? {}) as GameSceneData;
    const save = getSave();
    this.today = today();
    this.game = createGame({
      seed: this.data.seed ?? flags.seed ?? randomSeedString(),
      god: flags.god,
      lessonId: this.data.lessonId,
      // Daily Review's rows and length come from what the player has learned so far.
      spec:
        lessonById(this.data.lessonId).kind === 'review'
          ? reviewSpec(save.memory, save.progress.lessons, this.today)
          : undefined,
      memory: save.memory,
      today: this.today,
    });
    const w = this.game.world;
    GameScene.current = this;
    this.detachAudio = attachAudio(w.events);
    this.pauseWanted = false;
    this.choice = null;
    this.results = null;
    this.recorded = false;
    w.events.on('pauseRequested', () => {
      this.pauseWanted = true;
    });
    w.events.on('runOver', (e) => {
      if (this.recorded) return;
      // Saved right away: a closed tab mustn't lose the lesson.
      const summary = summarize(w, e.victory);
      this.recorded = true;
      this.results = {
        launch: this.relaunch,
        summary,
        record: recordLesson(summary, w.memory, this.today),
        misses: w.lesson.misses.slice(),
        kind: w.lesson.spec.kind,
        unit: w.lesson.spec.unit,
      };
      this.overT = e.victory ? TIMING.overVictory : TIMING.overWalkedOut;
    });
    startRun(w, this.data.startT ?? 0);
    this.detachKeys = this.bindKeys();
  }

  exit(): void {
    if (GameScene.current === this) GameScene.current = null;
    this.detachKeys?.();
    this.detachKeys = null;
    this.detachAudio?.();
    this.detachAudio = null;
    this.game?.world.events.clear();
    this.game = null;
  }

  /** The lesson has no end of its own: the pause menu offers CASH OUT instead of QUIT. */
  get endless(): boolean {
    return this.world?.lesson.spec.kind === 'floor';
  }

  /** Banks an unfinished lesson: memory, XP and answer counts are kept, completion is not. */
  private abandon(): void {
    const w = this.world;
    if (!w || this.recorded) return;
    this.recorded = true;
    recordLesson(summarize(w, false), w.memory, this.today);
  }

  /** Leaves the lesson for the course. What was learned so far is kept. */
  quit(): void {
    this.abandon();
    flow.course();
  }

  /** Deals the same lesson afresh. What was learned so far is kept. */
  restart(): void {
    const again = this.relaunch;
    this.abandon();
    flow.launch(again);
  }

  /**
   * The Floor's way out: ends the run as finished, and the results follow. False with
   * nothing answered yet: there is nothing to cash, and the caller should `quit()` instead.
   */
  cashOut(): boolean {
    const w = this.world;
    return w !== null && cashOut(w);
  }

  /** Opens the pause overlay now (page hidden: no tick will run until it is back). */
  pauseNow(): void {
    this.pauseWanted = false;
    if (!this.game || this.recorded) return;
    flow.pause(this);
  }

  /**
   * Queues a press for the next tick, as a tap on that button would (the `__game.press`
   * dev hook: the autopilot, e2e). Ignored under an overlay and once the lesson is over.
   */
  press(choice: Choice): void {
    if (this.recorded || flow.top() !== this) return;
    this.choice = choice;
  }

  onPointer(e: ScenePointer): void {
    const w = this.world;
    if (e.type !== 'down' || this.recorded || !w) return;
    if (hudPauseHit(e.x, e.y)) {
      this.pauseWanted = true;
      return;
    }
    // Buttons are laid out in playfield coordinates; the pointer arrives in buffer ones.
    const c = choiceAt(w, e.x, e.y - hudLayout().pfTop);
    if (c) this.choice = c;
  }

  private bindKeys(): () => void {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      // Only while this scene is on top: the pause menu has its own keys.
      if (flow.top() !== this) return;
      const c = choiceForKey(e.code);
      if (c) this.choice = c;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }

  update(dt: number): void {
    const game = this.game;
    if (!game) return;
    // There is no input module in this game: the scene hands the press to the sim.
    game.world.input.choice = this.choice;
    this.choice = null;
    if (input.consumePause()) this.pauseWanted = true;
    game.step(dt);
    if (this.results) {
      this.pauseWanted = false;
      if (this.overT <= 0) return;
      this.overT -= dt;
      if (this.overT <= 0) flow.results(this.results);
    } else if (this.pauseWanted) {
      this.pauseNow();
    }
  }

  render(r: Renderer, alpha: number): void {
    const game = this.game;
    if (!game) return;
    r.ctx.fillStyle = '#000';
    r.ctx.fillRect(0, 0, r.width, r.height);
    game.render(r, alpha);
  }
}
