// Persistent save format. Pure data + validation; no I/O.
import { ITEM_COUNT } from '../content/book';
import { LESSONS, UNITS } from '../content/course';
import { SRS } from '../content/srs';
import type { Memory } from '../sim/types';

export const SAVE_VERSION = 2;

export interface Settings {
  /** Volume 0..1. */
  musicVolume: number;
  /** Volume 0..1. */
  sfxVolume: number;
  haptics: boolean;
}

export interface Progress {
  /** Ids of finished lessons, in course order (`review` is never listed). */
  lessons: string[];
  /** Ids of units whose test is passed, in course order. */
  tests: string[];
  xp: number;
  /** Longest run of right answers on the Floor. */
  floorBest: number;
}

export interface Streak {
  current: number;
  best: number;
  /** Day number of the last finished lesson; 0 for a new player. */
  lastDay: number;
}

export interface SaveStats {
  /** Lessons finished (replays count). */
  lessons: number;
  decisions: number;
  right: number;
  /** Count checks answered. */
  checks: number;
  checksRight: number;
}

export interface SaveData {
  version: number;
  settings: Settings;
  /** One entry per item (length ITEM_COUNT). Copy it (`copyMemory`) before changing it. */
  memory: Memory;
  progress: Progress;
  streak: Streak;
  stats: SaveStats;
  /** The player has been through (or skipped) the intro. True for anyone with a finished lesson. */
  introSeen: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  musicVolume: 0.7,
  sfxVolume: 0.8,
  haptics: true,
});

/** Lessons that can be finished, in course order (the Floor last). */
export const COURSE_LESSON_IDS: readonly string[] = UNITS.flatMap((u) => u.lessons);
/** Units that have a test, in course order. */
export const TEST_UNIT_IDS: readonly string[] = UNITS.filter((u) =>
  u.lessons.some((id) => LESSONS[id]?.kind === 'test'),
).map((u) => u.id);

export function createDefaultSave(): SaveData {
  return normalize({});
}

export class SaveFormatError extends Error {}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function count(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

function clamped(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

/** Unknown fields (the scaffold's stick settings among them) are dropped. */
export function normalizeSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  const d = DEFAULT_SETTINGS;
  return {
    musicVolume: clamped(s.musicVolume, d.musicVolume, 0, 1),
    sfxVolume: clamped(s.sfxVolume, d.sfxVolume, 0, 1),
    haptics: typeof s.haptics === 'boolean' ? s.haptics : d.haptics,
  };
}

function counts(v: unknown, max: number): number[] {
  const src: unknown[] = Array.isArray(v) ? v : [];
  const out = new Array<number>(ITEM_COUNT);
  for (let i = 0; i < ITEM_COUNT; i++) out[i] = Math.min(max, count(src[i], 0));
  return out;
}

/** A valid, independent Memory from anything: arrays padded or cut to ITEM_COUNT. */
export function normalizeMemory(v: unknown): Memory {
  const m = isObj(v) ? v : {};
  return {
    strength: counts(m.strength, SRS.maxStrength),
    due: counts(m.due, Infinity),
    seen: counts(m.seen, Infinity),
    wrong: counts(m.wrong, Infinity),
  };
}

/** The members of `known` found in `v`, in `known`'s order: unknown ids and repeats drop out. */
function idList(v: unknown, known: readonly string[]): string[] {
  const src: unknown[] = Array.isArray(v) ? v : [];
  return known.filter((id) => src.includes(id));
}

export function normalizeProgress(v: unknown): Progress {
  const p = isObj(v) ? v : {};
  const lessons = new Set(idList(p.lessons, COURSE_LESSON_IDS));
  const tests = new Set(idList(p.tests, TEST_UNIT_IDS));
  // A finished test is a passed test and the other way round, so unlocks can't disagree.
  for (const u of TEST_UNIT_IDS) {
    const testId = `${u}-test`;
    if (lessons.has(testId)) tests.add(u);
    else if (tests.has(u)) lessons.add(testId);
  }
  return {
    lessons: COURSE_LESSON_IDS.filter((id) => lessons.has(id)),
    tests: TEST_UNIT_IDS.filter((id) => tests.has(id)),
    xp: count(p.xp, 0),
    floorBest: count(p.floorBest, 0),
  };
}

/** Coerces any object into a valid SaveData: bad fields defaulted, unknown fields dropped. */
export function normalize(raw: unknown): SaveData {
  const r = isObj(raw) ? raw : {};
  const streak = isObj(r.streak) ? r.streak : {};
  const stats = isObj(r.stats) ? r.stats : {};
  const current = count(streak.current, 0);
  const decisions = count(stats.decisions, 0);
  const checks = count(stats.checks, 0);
  const progress = normalizeProgress(r.progress);
  return {
    version: SAVE_VERSION,
    settings: normalizeSettings(r.settings),
    memory: normalizeMemory(r.memory),
    // A v1 (scaffold) save has only `highScore` and `runs` here, which are not read:
    // it loads as a new player who keeps their settings.
    progress,
    streak: {
      current,
      best: Math.max(current, count(streak.best, 0)),
      lastDay: count(streak.lastDay, 0),
    },
    stats: {
      lessons: count(stats.lessons, 0),
      decisions,
      right: Math.min(decisions, count(stats.right, 0)),
      checks,
      checksRight: Math.min(checks, count(stats.checksRight, 0)),
    },
    // Saves from before the intro existed: whoever has finished a lesson doesn't need it.
    introSeen: r.introSeen === true || progress.lessons.length > 0,
  };
}

/**
 * Parses a stored blob. Throws SaveFormatError on invalid JSON or a non-object;
 * the caller treats that as corruption. Anything else is repaired field by field.
 */
export function parseSave(json: string): SaveData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    throw new SaveFormatError(`Invalid JSON: ${(e as Error).message}`);
  }
  if (!isObj(raw)) throw new SaveFormatError('Not a save object');
  if (typeof raw.version === 'number' && raw.version > SAVE_VERSION) {
    // A newer build wrote this; keep what we understand rather than wiping progress.
    console.warn(`Save version ${raw.version} read by a v${SAVE_VERSION} build`);
  }
  return normalize(raw);
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}
