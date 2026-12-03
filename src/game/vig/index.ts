// Vig at the table: his pose and his speech bubble. Presentation only: it listens for
// `vigSays` and `cardDealt`, picks lines with its own rng, and never writes the world.
import { fillLine, VIG_LINE_WIDTH, VIG_MAX_ROWS, wrapLine } from '../../content/vig';
import { createRng, type Rng } from '../../engine/rng';
import type { Renderer, SpriteOpts } from '../../gfx/renderer';
import type { VigMood } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';
import { bubbleTime, drawBubble, lineLength, typedChars } from './bubble';
import { lineVars, pickTemplate, RECENT_LINES, type LineContext } from './lines';

export {
  BUBBLE_PAD_X,
  BUBBLE_PAD_Y,
  BUBBLE_ROW_H,
  BUBBLE_TAIL_Y,
  bubbleTime,
  drawBubble,
  holdTime,
  lineLength,
  typedChars,
  typeTime,
} from './bubble';
export { lineVars, openKind, pickLine, pickTemplate, signed, type LineContext } from './lines';

export type VigPose = 'idle' | 'deal' | 'scold' | 'nod' | 'point' | 'shrug';

/** Where the sprite is drawn: centre x, and the counter line its bottom edge sits on. */
export const VIG_POS = { x: 28, y: 70 } as const;
export const BUBBLE_RECT = { x: 54, y: 20, w: 180, h: 46 } as const;

const SPRITE: Readonly<Record<VigPose, string>> = {
  idle: 'vig_idle',
  deal: 'vig_deal',
  scold: 'vig_scold',
  nod: 'vig_nod',
  point: 'vig_point',
  shrug: 'vig_shrug',
};

/** The pose a mood puts him in; the moods not listed leave him as he is. */
const MOOD_POSE: Readonly<Partial<Record<VigMood, VigPose>>> = {
  scold: 'scold',
  scoldWon: 'scold',
  count: 'scold',
  strike: 'scold',
  praise: 'nod',
  pass: 'nod',
  console: 'shrug',
  out: 'point',
};

const CAWS: ReadonlySet<VigMood> = new Set<VigMood>(['scold', 'scoldWon', 'out']);

// Seconds.
const DEAL_TIME = 0.2;
const DEAL_REACH = 0.07;
const SCOLD_RAISE = 0.15;
const SCOLD_SLAM = 0.12;
const NOD_STEP = 0.2;
const NOD_TIME = NOD_STEP * 4;
/** A reaction this young is not cut short by the next card. */
const REACT_LOCK = 0.8;
const BLINK_MIN = 2;
const BLINK_MAX = 5;
const BLINK_TIME = 0.12;
const GLANCE_TIME = 0.8;
const GLANCE_CHANCE = 0.2;

interface VigState {
  rng: Rng;
  recent: Partial<Record<VigMood, string[]>>;
  /** The line on show, wrapped; `lineEnd` is when its bubble closes (-1: nothing said yet). */
  rows: string[];
  chars: number;
  lineStart: number;
  lineEnd: number;
  pose: VigPose;
  poseStart: number;
  poseEnd: number;
  /** Idle: the blink or glance under way and when the next one starts. */
  idleFrame: number;
  idleUntil: number;
  idleNext: number;
}

const states = new WeakMap<World, VigState>();

function stateOf(w: World): VigState {
  let s = states.get(w);
  if (!s) {
    const rng = createRng(w.run.seed + '#vig');
    s = {
      rng,
      recent: {},
      rows: [],
      chars: 0,
      lineStart: 0,
      lineEnd: -1,
      pose: 'idle',
      poseStart: 0,
      poseEnd: 0,
      idleFrame: 0,
      idleUntil: 0,
      idleNext: w.time + rng.range(BLINK_MIN, BLINK_MAX),
    };
    states.set(w, s);
  }
  return s;
}

function setPose(s: VigState, pose: VigPose, start: number, end: number): void {
  s.pose = pose;
  s.poseStart = start;
  s.poseEnd = end;
}

function say(w: World, s: VigState, mood: VigMood, ctx: LineContext): void {
  const recent = (s.recent[mood] ??= []);
  const template = pickTemplate(mood, ctx, s.rng, recent);
  recent.push(template);
  if (recent.length > RECENT_LINES) recent.shift();

  s.rows = wrapLine(fillLine(template, lineVars(mood, ctx)), VIG_LINE_WIDTH);
  if (s.rows.length > VIG_MAX_ROWS) s.rows.length = VIG_MAX_ROWS;
  s.chars = lineLength(s.rows);
  s.lineStart = w.time;
  s.lineEnd = w.time + bubbleTime(s.chars);

  // Once he has pointed at the door he keeps pointing: the run is over.
  if (s.pose === 'point') return;
  const pose = MOOD_POSE[mood];
  if (pose === 'point') setPose(s, pose, w.time, Infinity);
  else if (pose === 'nod') setPose(s, pose, w.time, w.time + NOD_TIME);
  else if (pose) setPose(s, pose, w.time, s.lineEnd);
}

function init(w: World): void {
  const s = stateOf(w);
  const ctx: LineContext = {};
  w.events.on('vigSays', (p) => {
    ctx.spec = w.lesson.spec;
    ctx.item = p.item;
    ctx.chosen = p.chosen;
    ctx.correct = p.correct;
    ctx.n = p.n;
    say(w, s, p.mood, ctx);
    if (CAWS.has(p.mood)) w.events.emit('sfx', { id: 'caw' });
  });
  w.events.on('cardDealt', () => {
    if (s.pose === 'point') return;
    const reacting = s.pose !== 'idle' && s.pose !== 'deal' && w.time < s.poseEnd;
    if (reacting && w.time - s.poseStart < REACT_LOCK) return;
    setPose(s, 'deal', w.time, w.time + DEAL_TIME);
  });
}

function idleFrame(s: VigState, time: number): number {
  while (time >= s.idleNext) {
    const glance = s.rng.chance(GLANCE_CHANCE);
    s.idleFrame = glance ? 2 : 1;
    s.idleUntil = s.idleNext + (glance ? GLANCE_TIME : BLINK_TIME);
    s.idleNext = s.idleUntil + s.rng.range(BLINK_MIN, BLINK_MAX);
  }
  return time < s.idleUntil ? s.idleFrame : 0;
}

function frameOf(s: VigState, pose: VigPose, time: number): number {
  const t = time - s.poseStart;
  switch (pose) {
    case 'idle':
      return idleFrame(s, time);
    case 'deal':
      return t < DEAL_REACH ? 0 : 1;
    case 'scold':
      return t < SCOLD_RAISE ? 0 : t < SCOLD_RAISE + SCOLD_SLAM ? 1 : 2;
    case 'nod':
      return Math.floor(t / NOD_STEP) % 2 === 0 ? 1 : 0;
    default:
      return 0;
  }
}

export interface VigView {
  pose: VigPose;
  frame: number;
  /** The wrapped line; empty before he has spoken. */
  rows: readonly string[];
  /** Characters of `rows` typed so far. */
  chars: number;
  /** The bubble is on screen. */
  speaking: boolean;
}

const view: VigView = { pose: 'idle', frame: 0, rows: [], chars: 0, speaking: false };

/**
 * What Vig is doing at `w.time`. The object is reused: read it, don't keep it.
 * A world the module was never attached to gets an idle Vig.
 */
export function vigView(w: World): VigView {
  const s = stateOf(w);
  const pose = w.time < s.poseEnd ? s.pose : 'idle';
  view.pose = pose;
  view.frame = frameOf(s, pose, w.time);
  view.rows = s.rows;
  view.speaking = s.lineEnd >= 0 && w.time < s.lineEnd;
  view.chars = view.speaking ? typedChars(s.chars, w.time - s.lineStart) : 0;
  return view;
}

const spriteOpts: SpriteOpts = { frame: 0 };

/** One frame of a pose, standing on the counter line at (x, y): x is his centre, y his bottom edge. */
export function drawVig(r: Renderer, pose: VigPose, frame: number, x: number, y: number): void {
  spriteOpts.frame = frame;
  r.sprite(SPRITE[pose], x, y, spriteOpts);
}

function draw(w: World, r: Renderer): void {
  const v = vigView(w);
  drawVig(r, v.pose, v.frame, VIG_POS.x, VIG_POS.y);
  if (v.speaking) {
    const b = BUBBLE_RECT;
    drawBubble(r, v.rows, b.x, b.y, b.w, b.h, v.chars);
  }
}

export const vigModule: GameModule = {
  name: 'vig',
  init,
  layers: [{ name: 'vig', z: 50, draw }],
};
