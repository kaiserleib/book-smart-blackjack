import { describe, expect, it } from 'vitest';
import {
  clampPitch,
  PITCH_MAX,
  PITCH_MIN,
  presetDuration,
  SFX,
  SFX_IDS,
  SFX_LIMITS,
  voicePitch,
  type SfxPreset,
  type SfxVoice,
} from './presets';

const presets = SFX as Record<string, SfxPreset>;

const GAME_IDS = [
  'card',
  'flip',
  'chip',
  'correct',
  'wrong',
  'caw',
  'strike',
  'walked_out',
  'book_open',
  'shuffle',
  'win',
  'lose',
  'push',
  'blackjack',
  'lesson_done',
  'perfect',
  'tick',
];

describe('sfx presets', () => {
  it('include the menu sounds src/ui plays', () => {
    for (const id of ['ui_move', 'ui_confirm', 'ui_back']) expect(SFX_IDS).toContain(id);
  });

  it('include exactly the sounds in the design table', () => {
    expect([...SFX_IDS].sort()).toEqual([...GAME_IDS, 'ui_move', 'ui_confirm', 'ui_back'].sort());
  });

  it('are never longer than 1.6 s', () => {
    for (const id of SFX_IDS) expect(presetDuration(presets[id]!), id).toBeLessThanOrEqual(1.6);
  });

  it('give every voice a volume in (0, 0.5]', () => {
    for (const id of SFX_IDS) {
      expect(presets[id]!.length, id).toBeGreaterThan(0);
      for (const v of presets[id]!) {
        expect(v.vol, id).toBeGreaterThan(0);
        expect(v.vol, id).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('keep the card flick short, toneless and rate-limited', () => {
    expect(presetDuration(presets.card!)).toBeLessThan(0.06);
    for (const v of presets.card!) expect(v.wave).toBe('noise');
    expect(SFX_LIMITS.card).toBeDefined();
  });

  it('keep the buzzer under 300 ms and the chatty sounds quieter than the heavy ones', () => {
    expect(presetDuration(presets.wrong!)).toBeLessThan(0.3);
    const peak = (id: string) => Math.max(...presets[id]!.map((v) => v.vol));
    const chatty = Math.max(...['card', 'chip', 'tick', 'correct'].map(peak));
    const heavy = Math.min(...['wrong', 'caw', 'walked_out', 'lesson_done', 'perfect'].map(peak));
    expect(chatty).toBeLessThan(heavy);
  });

  it('only limit ids that exist', () => {
    for (const id of Object.keys(SFX_LIMITS)) expect(SFX_IDS).toContain(id);
  });

  it('have finite, bounded durations', () => {
    for (const id of SFX_IDS) {
      const d = presetDuration(presets[id]!);
      expect(d, id).toBeGreaterThan(0);
      expect(d, id).toBeLessThan(2.5);
    }
  });

  it('stay under the volume ceiling', () => {
    for (const id of SFX_IDS)
      for (const v of presets[id]!) expect(v.vol, id).toBeLessThanOrEqual(0.4);
  });

  it('never slide to a zero pitch or cutoff (exponential ramps need > 0)', () => {
    for (const id of SFX_IDS) {
      for (const v of presets[id]!) {
        expect(v.freq).toBeGreaterThan(0);
        if (v.freqEnd !== undefined) expect(v.freqEnd).toBeGreaterThan(0);
        if (v.lowpassEnd !== undefined) expect(v.lowpassEnd).toBeGreaterThan(0);
      }
    }
  });
});

describe('presetDuration', () => {
  it('accounts for delay and repeats', () => {
    expect(
      presetDuration([{ wave: 'square', freq: 100, decay: 0.1, release: 0, delay: 0.2, vol: 1 }]),
    ).toBeCloseTo(0.3);
    expect(
      presetDuration([
        { wave: 'noise', freq: 1, decay: 0.1, release: 0, repeat: 3, repeatRate: 0.05, vol: 1 },
      ]),
    ).toBeCloseTo(0.2);
  });
});

describe('pitch', () => {
  const tone: SfxVoice = { wave: 'triangle', freq: 440, decay: 0.1, vol: 0.2, repeatPitch: 2 };
  const noise: SfxVoice = { wave: 'noise', freq: 1, decay: 0.1, vol: 0.2 };

  it('scales tonal voices and leaves noise alone', () => {
    expect(voicePitch(tone, 1.5)).toBe(1.5);
    expect(voicePitch(tone, 1.5, 2)).toBe(6);
    expect(voicePitch(noise, 1.5)).toBe(1);
  });

  it('clamps nonsense to something playable', () => {
    expect(clampPitch(undefined)).toBe(1);
    expect(clampPitch(NaN)).toBe(1);
    expect(clampPitch(-2)).toBe(1);
    expect(clampPitch(0.001)).toBe(PITCH_MIN);
    expect(clampPitch(1000)).toBe(PITCH_MAX);
  });
});
