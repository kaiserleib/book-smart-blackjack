import { describe, expect, it, vi } from 'vitest';
import { ITEM_COUNT } from '../content/book';
import { SRS } from '../content/srs';
import {
  COURSE_LESSON_IDS,
  createDefaultSave,
  DEFAULT_SETTINGS,
  normalize,
  normalizeMemory,
  parseSave,
  SAVE_VERSION,
  SaveFormatError,
  serializeSave,
  TEST_UNIT_IDS,
} from './schema';

describe('defaults', () => {
  it('start with default settings, an empty memory and no progress', () => {
    const s = createDefaultSave();
    expect(s.version).toBe(2);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
    for (const key of ['strength', 'due', 'seen', 'wrong'] as const) {
      expect(s.memory[key]).toHaveLength(ITEM_COUNT);
      expect(s.memory[key].every((v) => v === 0)).toBe(true);
    }
    expect(s.progress).toEqual({ lessons: [], tests: [], xp: 0, floorBest: 0 });
    expect(s.streak).toEqual({ current: 0, best: 0, lastDay: 0 });
    expect(s.stats).toEqual({ lessons: 0, decisions: 0, right: 0, checks: 0, checksRight: 0 });
    expect(s.introSeen).toBe(false);
  });

  it('keeps introSeen, and grants it to a save that already has a finished lesson', () => {
    expect(normalize({ introSeen: true }).introSeen).toBe(true);
    expect(normalize({ introSeen: 'yes' }).introSeen).toBe(false);
    // A save from before the intro existed.
    expect(normalize({ progress: { lessons: ['u1-open'] } }).introSeen).toBe(true);
  });

  it('hands out independent objects', () => {
    const a = createDefaultSave();
    a.settings.musicVolume = 0;
    a.memory.strength[0] = 3;
    a.progress.lessons.push('u1-open');
    expect(createDefaultSave()).toEqual(normalize({}));
    expect(createDefaultSave().settings.musicVolume).toBe(DEFAULT_SETTINGS.musicVolume);
  });

  it('knows the course: 34 lessons that can be finished, 11 tests', () => {
    expect(COURSE_LESSON_IDS).toHaveLength(34);
    expect(COURSE_LESSON_IDS).not.toContain('review');
    expect(COURSE_LESSON_IDS.at(-1)).toBe('floor');
    expect(TEST_UNIT_IDS).toEqual(Array.from({ length: 11 }, (_, i) => `u${i + 1}`));
  });
});

describe('normalize', () => {
  it('round-trips a valid save', () => {
    const s = createDefaultSave();
    s.settings.haptics = false;
    s.memory.strength[3] = 5;
    s.memory.due[3] = 20650;
    s.memory.seen[3] = 9;
    s.memory.wrong[3] = 2;
    s.progress = {
      lessons: ['u1-open', 'u1-peek', 'u1-test', 'u2-open'],
      tests: ['u1'],
      xp: 1230,
      floorBest: 12,
    };
    s.streak = { current: 3, best: 8, lastDay: 20640 };
    s.stats = { lessons: 7, decisions: 150, right: 120, checks: 10, checksRight: 6 };
    s.introSeen = true;
    expect(normalize(JSON.parse(serializeSave(s)))).toEqual(s);
  });

  it('turns anything that is not an object into defaults', () => {
    for (const v of [null, 5, 'x', [], undefined])
      expect(normalize(v)).toEqual(createDefaultSave());
  });

  it('repairs settings field by field, keeps the good ones and drops the stick fields', () => {
    const s = normalize({
      settings: {
        musicVolume: 7,
        sfxVolume: 'loud',
        haptics: false,
        stickOpacity: 0.3,
        stickRadiusScale: 99,
      },
    }).settings;
    expect(s).toEqual({ musicVolume: 1, sfxVolume: DEFAULT_SETTINGS.sfxVolume, haptics: false });
    expect(normalize({ settings: { haptics: 'yes' } }).settings.haptics).toBe(true);
  });

  it('repairs memory: four arrays of ITEM_COUNT, strength 0..5, the rest whole and >= 0', () => {
    const m = normalize({
      memory: {
        strength: [9, -1, 2.7, 'x', null],
        due: [20500.9, -3, NaN],
        seen: new Array(ITEM_COUNT + 40).fill(4),
        wrong: 'many',
      },
    }).memory;
    expect(m.strength).toHaveLength(ITEM_COUNT);
    expect(m.strength.slice(0, 6)).toEqual([SRS.maxStrength, 0, 2, 0, 0, 0]);
    expect(m.due.slice(0, 4)).toEqual([20500, 0, 0, 0]);
    expect(m.seen).toHaveLength(ITEM_COUNT);
    expect(m.seen.every((v) => v === 4)).toBe(true);
    expect(m.wrong).toEqual(new Array(ITEM_COUNT).fill(0));
    expect(normalize({ memory: 7 }).memory).toEqual(createDefaultSave().memory);
  });

  it('normalizeMemory copies', () => {
    const src = createDefaultSave().memory;
    const copy = normalizeMemory(src);
    copy.strength[0] = 5;
    expect(src.strength[0]).toBe(0);
  });

  it('repairs progress: unknown ids dropped, repeats removed, course order', () => {
    const p = normalize({
      progress: {
        lessons: ['u2-open', 'u1-open', 'u1-open', 'review', 'u99-open', 7, 'floor'],
        tests: ['u3', 'u1', 'u1', 'u12', 'nope'],
        xp: -5,
        floorBest: 12.9,
      },
    }).progress;
    expect(p.lessons).toEqual(['u1-open', 'u1-test', 'u2-open', 'u3-test', 'floor']);
    expect(p.tests).toEqual(['u1', 'u3']);
    expect(p.xp).toBe(0);
    expect(p.floorBest).toBe(12);
    expect(normalize({ progress: { xp: NaN, lessons: 'all' } }).progress).toEqual(
      createDefaultSave().progress,
    );
  });

  it('keeps a finished test and a passed test in step', () => {
    expect(normalize({ progress: { lessons: ['u2-test'] } }).progress.tests).toEqual(['u2']);
    expect(normalize({ progress: { tests: ['u2'] } }).progress.lessons).toEqual(['u2-test']);
  });

  it('repairs streak and stats', () => {
    const s = normalize({
      streak: { current: 4.5, best: 2, lastDay: -1 },
      stats: { lessons: 2.9, decisions: 10, right: 99, checks: 'x', checksRight: 3 },
    });
    expect(s.streak).toEqual({ current: 4, best: 4, lastDay: 0 });
    expect(s.stats).toEqual({ lessons: 2, decisions: 10, right: 10, checks: 0, checksRight: 0 });
  });

  it('drops unknown fields and always writes the current version', () => {
    const s = normalize({
      version: 99,
      extra: 1,
      settings: { extra: 2 },
      progress: { extra: 3 },
    }) as unknown as Record<string, Record<string, unknown>>;
    expect(s.version).toBe(SAVE_VERSION);
    expect('extra' in s).toBe(false);
    expect('extra' in (s.settings as object)).toBe(false);
    expect('extra' in (s.progress as object)).toBe(false);
  });

  it('loads a v1 scaffold save as a new player who keeps their settings', () => {
    const s = normalize({
      version: 1,
      settings: {
        musicVolume: 0.2,
        sfxVolume: 0.4,
        haptics: false,
        stickOpacity: 0.3,
        stickRadiusScale: 1.5,
      },
      progress: { highScore: 1230 },
      stats: { runs: 7 },
    });
    expect(s).toEqual({
      ...createDefaultSave(),
      settings: { musicVolume: 0.2, sfxVolume: 0.4, haptics: false },
    });
  });
});

describe('parseSave', () => {
  it('throws SaveFormatError on invalid JSON or a non-object', () => {
    expect(() => parseSave('{nope')).toThrow(SaveFormatError);
    expect(() => parseSave('[1,2]')).toThrow(SaveFormatError);
    expect(() => parseSave('null')).toThrow(SaveFormatError);
  });

  it('repairs an object with missing sections instead of throwing', () => {
    expect(parseSave('{}')).toEqual(createDefaultSave());
  });

  it('keeps what it understands from a newer version', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = parseSave(
      JSON.stringify({ version: SAVE_VERSION + 1, progress: { xp: 50, lessons: ['u1-open'] } }),
    );
    expect(s.progress.xp).toBe(50);
    expect(s.progress.lessons).toEqual(['u1-open']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
