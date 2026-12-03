import { describe, expect, it } from 'vitest';
import { REST } from '../notes';
import { compileSong } from '../song';
import { SONG_IDS, SONGS } from './index';
import { STEPS_PER_BAR, STEPS_PER_BEAT } from './swing';

const DESIGN = {
  theme: { bpm: 96, bars: 16 },
  lounge: { bpm: 104, bars: 24 },
  pitboss: { bpm: 126, bars: 16 },
};
const IDS = Object.keys(DESIGN) as (keyof typeof DESIGN)[];
const CHANNELS = ['p1', 'p2', 'tri', 'noise'] as const;

describe('the three songs', () => {
  it('are registered under the design ids', () => {
    expect([...SONG_IDS].sort()).toEqual([...IDS].sort());
    for (const id of IDS) expect(SONGS[id]?.id).toBe(id);
  });

  it.each(IDS)('%s has the design tempo and form, and loops from the top', (id) => {
    const s = compileSong(SONGS[id]!);
    expect(s.def.bpm).toBe(DESIGN[id].bpm);
    expect(s.def.stepsPerBeat).toBe(STEPS_PER_BEAT);
    expect(s.loop).toBe(0);
    expect(s.totalSteps).toBe(DESIGN[id].bars * STEPS_PER_BAR);
  });

  it.each(IDS)('%s plays at least 30 s before repeating', (id) => {
    expect(compileSong(SONGS[id]!).loopSeconds).toBeGreaterThanOrEqual(30);
  });

  // Channel lengths matching overall is not enough: a short bar and a long bar cancel
  // out and everything after the first drifts off the beat.
  it.each(IDS)('%s writes every channel in whole 12-step bars, four to a pattern', (id) => {
    for (const [name, p] of Object.entries(SONGS[id]!.patterns)) {
      for (const ch of CHANNELS) {
        const src = p[ch];
        expect(src, `${id}/${name}/${ch}`).toBeDefined();
        const written = src!.split('|').map((b) => b.trim().split(/\s+/).length);
        expect(written, `${id}/${name}/${ch}`).toEqual([12, 12, 12, 12]);
      }
    }
  });

  it.each(IDS)('%s keeps the bass on every downbeat, so no beat drops at the seam', (id) => {
    const s = compileSong(SONGS[id]!);
    for (const e of s.entries) {
      const tri = e.pattern.tri!;
      for (let i = 0; i < e.pattern.steps; i += STEPS_PER_BAR) expect(tri.notes[i]).not.toBe(REST);
    }
    // Nothing may be held across the loop point: a tie at step 0 would be dropped.
    const first = SONGS[id]!.patterns[SONGS[id]!.order[0]!]!;
    for (const ch of ['p1', 'p2', 'tri'] as const)
      expect(first[ch]!.trim().startsWith('-')).toBe(false);
  });

  it.each(['theme', 'lounge'] as const)('%s walks: a bass note on every quarter', (id) => {
    const s = compileSong(SONGS[id]!);
    for (const e of s.entries) {
      for (let i = 0; i < e.pattern.steps; i += STEPS_PER_BEAT) {
        expect(e.pattern.tri!.notes[i]).not.toBe(REST);
        expect(e.pattern.tri!.lengths[i]).toBe(STEPS_PER_BEAT);
      }
    }
  });

  it('the lounge second chorus varies the melody over the same changes', () => {
    const p = SONGS.lounge!.patterns;
    for (const n of [1, 2, 3]) {
      expect(p[`B${n}`]!.p1).not.toBe(p[`A${n}`]!.p1);
      expect(p[`B${n}`]!.p2).toBe(p[`A${n}`]!.p2);
    }
  });
});
