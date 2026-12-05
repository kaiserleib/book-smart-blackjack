import { afterEach, describe, expect, it } from 'vitest';
import { XP } from '../content/xp';
import type { LessonSummary } from '../game/lesson';
import { createMemory } from '../sim/world';
import {
  createDefaultSave,
  flushSave,
  getSave,
  getSettings,
  markIntroSeen,
  onSaveChange,
  recordLesson,
  resetSave,
  resetSaveForTests,
  updateSettings,
  useMemorySave,
} from './index';

afterEach(() => resetSaveForTests());

const DAY = 20500;

function summary(patch: Partial<LessonSummary> = {}): LessonSummary {
  return {
    lessonId: 'u1-open',
    completed: true,
    walkedOut: false,
    decisions: 20,
    right: 18,
    checks: 0,
    checksRight: 0,
    xp: 36,
    promoted: 4,
    bestStreak: 6,
    ...patch,
  };
}

describe('save API', () => {
  it('starts on defaults and never throws before boot', () => {
    expect(getSave()).toEqual(createDefaultSave());
  });

  it('markIntroSeen sticks, survives a quit lesson and is wiped by a reset', async () => {
    expect(getSave().introSeen).toBe(false);
    markIntroSeen();
    expect(getSave().introSeen).toBe(true);
    recordLesson(summary({ completed: false }), createMemory(), DAY);
    expect(getSave().introSeen).toBe(true);
    await resetSave();
    expect(getSave().introSeen).toBe(false);
  });

  it('updateSettings merges and repairs', () => {
    updateSettings({ musicVolume: 5, haptics: false });
    expect(getSettings().musicVolume).toBe(1);
    expect(getSettings().haptics).toBe(false);
  });

  it('recordLesson stores a copy of the memory and the progress, and notifies', async () => {
    const seen: number[] = [];
    onSaveChange((s) => seen.push(s.progress.xp));
    const memory = createMemory();
    memory.strength[4] = 2;
    memory.due[4] = DAY + 1;
    const rec = recordLesson(summary(), memory, DAY);
    expect(rec.totalXp).toBe(36 + XP.lessonDone + XP.firstOfDay);
    expect(seen).toEqual([rec.totalXp]);

    const save = getSave();
    expect(save.progress.lessons).toEqual(['u1-open']);
    expect(save.memory.strength[4]).toBe(2);
    expect(save.memory.due[4]).toBe(DAY + 1);
    // The lesson's working copy can go on changing without touching the save.
    memory.strength[4] = 5;
    expect(getSave().memory.strength[4]).toBe(2);
    await flushSave();
  });

  it('notifies listeners across a memory-save swap', () => {
    const seen: number[] = [];
    onSaveChange((s) => seen.push(s.progress.xp));
    const crafted = createDefaultSave();
    crafted.progress.xp = 999;
    useMemorySave(crafted);
    updateSettings({ sfxVolume: 0 });
    expect(seen).toEqual([999, 999]);
  });

  it('resetSave wipes everything except settings', async () => {
    recordLesson(summary(), createMemory(), DAY);
    updateSettings({ sfxVolume: 0 });
    await resetSave();
    const fresh = createDefaultSave();
    expect(getSave()).toEqual({ ...fresh, settings: { ...fresh.settings, sfxVolume: 0 } });
  });
});
