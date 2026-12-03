import { cellId, COL_COUNT, ITEM_COUNT } from '../content/book';
import { UNITS } from '../content/course';
import { SRS } from '../content/srs';
import type { DebugSaveId } from '../debug/flags';
import {
  COURSE_LESSON_IDS,
  createDefaultSave,
  dayNumber,
  normalize,
  TEST_UNIT_IDS,
  type SaveData,
} from '../meta';

/** Units a `mid` player has passed; the next one's open lesson is done too. */
const MID_UNITS = 3;

function all(s: SaveData, today: number): void {
  const m = s.memory;
  for (let i = 0; i < ITEM_COUNT; i++) {
    m.strength[i] = SRS.maxStrength;
    m.due[i] = today + 60;
    m.seen[i] = 8 + (i % 5);
    m.wrong[i] = i % 9 === 0 ? 1 + (i % 2) : 0;
  }
  s.progress.lessons = [...COURSE_LESSON_IDS];
  s.progress.tests = [...TEST_UNIT_IDS];
  s.progress.xp = 23000;
  s.progress.floorBest = 64;
  s.streak = { current: 12, best: 12, lastDay: today };
  s.stats = { lessons: 58, decisions: 2140, right: 1962, checks: 212, checksRight: 187 };
}

function mid(s: SaveData, today: number): void {
  const m = s.memory;
  let n = 0;
  for (const u of UNITS.slice(0, MID_UNITS + 1)) {
    // The open lesson alone can't lift a cell past "seen".
    const passed = u.n <= MID_UNITS;
    for (const row of u.rows) {
      for (let col = 0; col < COL_COUNT; col++) {
        const i = cellId(row, col);
        // A fixed scramble, so the heat map looks played rather than striped.
        const h = (n++ * 7 + row * 3) % 20;
        let strength: number;
        if (passed) strength = h < 1 ? 0 : h < 3 ? 1 : h < 8 ? 2 : h < 14 ? 3 : 4;
        else strength = h < 7 ? 1 : 0;
        if (strength === 0) continue;
        m.strength[i] = strength;
        // Strength 1 is always due; of the rest, a few have come round today.
        m.due[i] = strength === 1 || h === 9 ? today - (h % 2) : today + 1 + (h % strength);
        m.seen[i] = strength + 1 + (h % 3);
        m.wrong[i] = strength === 1 ? 1 + (h % 2) : h % 4 === 0 ? 1 : 0;
      }
    }
  }
  s.progress.lessons = UNITS.slice(0, MID_UNITS).flatMap((u) => [...u.lessons]);
  s.progress.lessons.push(`u${MID_UNITS + 1}-open`);
  s.progress.tests = UNITS.slice(0, MID_UNITS).map((u) => u.id);
  s.progress.xp = 1400;
  s.streak = { current: 3, best: 5, lastDay: today - 1 };
  s.stats = { lessons: 13, decisions: 286, right: 231, checks: 0, checksRight: 0 };
}

/**
 * Crafted saves for `?save=`, so store screenshots and ad capture can reach any screen:
 * `fresh` is a new player, `mid` is partway through unit 4 with a review waiting, `all`
 * has finished and mastered everything. `today` is the day the save is "played on".
 */
export function debugSave(id: DebugSaveId, today: number = dayNumber()): SaveData {
  const s = createDefaultSave();
  if (id === 'all') all(s, today);
  else if (id === 'mid') mid(s, today);
  return normalize(s);
}
