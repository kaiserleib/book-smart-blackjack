/**
 * sfxr-style voice parameters. A preset layers one or more voices; punchy
 * hits pair a pitched transient with a noise body.
 */
export interface SfxVoice {
  wave: 'square' | 'saw' | 'triangle' | 'sine' | 'noise';
  /** Start pitch in Hz. For noise: playback rate, 1 = full-band white noise. */
  freq: number;
  /** Pitch at the end of `slide` seconds (exponential). */
  freqEnd?: number;
  /** Defaults to the whole envelope. */
  slide?: number;
  /** Square only. */
  duty?: 0.125 | 0.25 | 0.5;
  attack?: number;
  decay: number;
  /** Fraction of `vol` held for `hold` seconds after the decay. */
  sustain?: number;
  hold?: number;
  release?: number;
  vol: number;
  /** Vibrato as a fraction of the pitch, e.g. 0.05. */
  vibrato?: number;
  vibratoRate?: number;
  /** Low-pass cutoff, optionally swept to `lowpassEnd` over the envelope. */
  lowpass?: number;
  lowpassEnd?: number;
  highpass?: number;
  /** Semitone offsets applied every `arpRate` seconds, like sfxr's "change". */
  arp?: number[];
  arpRate?: number;
  /** Re-triggers the whole voice this many times in total. */
  repeat?: number;
  repeatRate?: number;
  /** Per-repeat pitch multiplier, for rising or falling repeats. */
  repeatPitch?: number;
  /** Seconds after the preset starts. */
  delay?: number;
}

export type SfxPreset = readonly SfxVoice[];

export function voiceLength(v: SfxVoice): number {
  return (v.attack ?? 0) + v.decay + (v.hold ?? 0) + (v.release ?? 0.01);
}

/** Seconds from start until the last layer and repeat has finished. */
export function presetDuration(p: SfxPreset): number {
  let end = 0;
  for (const v of p) {
    const reps = v.repeat ?? 1;
    const t = (v.delay ?? 0) + (reps - 1) * (v.repeatRate ?? 0) + voiceLength(v);
    if (t > end) end = t;
  }
  return end;
}

export const PITCH_MIN = 0.25;
export const PITCH_MAX = 8;

/** Sanitises an `sfx` event's pitch: missing or nonsense plays as written. */
export function clampPitch(pitch: number | undefined): number {
  if (pitch === undefined || !(pitch > 0) || !Number.isFinite(pitch)) return 1;
  return pitch < PITCH_MIN ? PITCH_MIN : pitch > PITCH_MAX ? PITCH_MAX : pitch;
}

/**
 * Frequency multiplier for one voice on its `rep`-th repeat. Noise layers
 * ignore the event pitch so a pitched-up pluck keeps the same click.
 */
export function voicePitch(v: SfxVoice, pitch: number, rep = 0): number {
  const base = v.repeatPitch === undefined || rep === 0 ? 1 : Math.pow(v.repeatPitch, rep);
  return v.wave === 'noise' ? base : base * pitch;
}

/** One sustained note of a melodic line: `at` seconds in, `len` seconds long. */
function note(freq: number, at: number, len: number, vol: number): SfxVoice {
  return {
    wave: 'triangle',
    freq,
    attack: 0.004,
    decay: 0.05,
    sustain: 0.6,
    hold: Math.max(len - 0.1, 0),
    release: 0.05,
    vol,
    delay: at,
  };
}

/** A quiet pulse an octave up, behind a low-pass: the "vibes" edge on a fanfare note. */
function ping(freq: number, at: number, len: number, vol: number): SfxVoice {
  return { wave: 'square', duty: 0.25, freq, decay: len, vol, lowpass: 3500, delay: at };
}

// Soft edges: triangles and sines, pulses behind a low-pass, a few ms of attack.
// Chatty sounds stay quiet; only rare, important ones get real weight.
export const SFX = {
  // --- The table. ---
  // Plays four times a deal: a paper flick with no tone, well under 60 ms.
  card: [
    {
      wave: 'noise',
      freq: 1,
      attack: 0.001,
      decay: 0.035,
      vol: 0.1,
      highpass: 1800,
      lowpass: 6000,
      lowpassEnd: 2500,
    },
  ],
  flip: [
    {
      wave: 'noise',
      freq: 1.2,
      freqEnd: 0.45,
      attack: 0.002,
      decay: 0.09,
      vol: 0.14,
      highpass: 900,
      lowpass: 5000,
    },
    { wave: 'triangle', freq: 520, freqEnd: 240, attack: 0.002, decay: 0.07, vol: 0.06 },
  ],
  chip: [
    { wave: 'triangle', freq: 2637, attack: 0.001, decay: 0.025, vol: 0.12 },
    { wave: 'triangle', freq: 3136, attack: 0.001, decay: 0.035, vol: 0.1, delay: 0.045 },
    { wave: 'noise', freq: 1, decay: 0.008, vol: 0.05, highpass: 4000 },
  ],
  shuffle: [
    {
      wave: 'noise',
      freq: 0.9,
      attack: 0.002,
      decay: 0.02,
      vol: 0.11,
      highpass: 2000,
      lowpass: 6500,
      repeat: 14,
      repeatRate: 0.03,
      repeatPitch: 1.03,
    },
    // The deck squared up on the felt.
    { wave: 'noise', freq: 0.5, decay: 0.05, vol: 0.14, lowpass: 900, delay: 0.45 },
  ],
  book_open: [
    {
      wave: 'noise',
      freq: 0.8,
      attack: 0.002,
      decay: 0.018,
      vol: 0.1,
      highpass: 2500,
      lowpass: 7000,
      repeat: 5,
      repeatRate: 0.022,
      repeatPitch: 1.08,
    },
    { wave: 'noise', freq: 0.4, decay: 0.06, vol: 0.1, lowpass: 600, delay: 0.11 },
  ],
  tick: [
    { wave: 'triangle', freq: 1800, attack: 0.001, decay: 0.015, vol: 0.1 },
    { wave: 'noise', freq: 1, decay: 0.006, vol: 0.04, highpass: 5000 },
  ],

  // --- Grading. ---
  correct: [
    note(523, 0, 0.1, 0.16),
    note(784, 0.09, 0.18, 0.17),
    { wave: 'sine', freq: 1568, attack: 0.004, decay: 0.14, vol: 0.04, delay: 0.09 },
  ],
  // Two low voices a few Hz apart beat against each other: flat and sour.
  wrong: [
    {
      wave: 'saw',
      freq: 110,
      attack: 0.004,
      decay: 0.05,
      sustain: 0.8,
      hold: 0.16,
      release: 0.04,
      vol: 0.3,
      lowpass: 700,
    },
    {
      wave: 'square',
      freq: 116,
      attack: 0.004,
      decay: 0.05,
      sustain: 0.8,
      hold: 0.16,
      release: 0.04,
      vol: 0.14,
      lowpass: 600,
    },
  ],
  // Fast, deep vibrato is the rasp; the thin pulse on top is the nasal beak.
  caw: [
    {
      wave: 'saw',
      freq: 640,
      freqEnd: 390,
      attack: 0.012,
      decay: 0.08,
      sustain: 0.7,
      hold: 0.1,
      release: 0.05,
      vol: 0.26,
      vibrato: 0.09,
      vibratoRate: 58,
      highpass: 500,
      lowpass: 2600,
    },
    {
      wave: 'square',
      duty: 0.125,
      freq: 960,
      freqEnd: 585,
      attack: 0.012,
      decay: 0.08,
      sustain: 0.6,
      hold: 0.1,
      release: 0.05,
      vol: 0.08,
      vibrato: 0.09,
      vibratoRate: 58,
      lowpass: 3200,
    },
    {
      wave: 'noise',
      freq: 0.9,
      attack: 0.01,
      decay: 0.09,
      sustain: 0.5,
      hold: 0.09,
      release: 0.05,
      vol: 0.12,
      highpass: 1200,
      lowpass: 4000,
    },
  ],
  strike: [
    { wave: 'sine', freq: 120, freqEnd: 45, attack: 0.002, decay: 0.18, vol: 0.34 },
    { wave: 'noise', freq: 1, decay: 0.012, vol: 0.14, highpass: 2000 },
  ],
  // The door slams first, then the line walks down a D minor chord and stops.
  walked_out: [
    {
      wave: 'noise',
      freq: 0.5,
      freqEnd: 0.15,
      decay: 0.22,
      vol: 0.32,
      lowpass: 1200,
      lowpassEnd: 200,
    },
    { wave: 'sine', freq: 90, freqEnd: 40, decay: 0.2, vol: 0.3 },
    note(440, 0.18, 0.26, 0.24),
    note(349, 0.46, 0.26, 0.24),
    note(294, 0.74, 0.26, 0.24),
    { ...note(220, 1.02, 0.3, 0.26), release: 0.22 },
  ],

  // --- Hand settled. ---
  win: [
    {
      wave: 'triangle',
      freq: 523,
      attack: 0.003,
      decay: 0.06,
      sustain: 0.7,
      hold: 0.2,
      release: 0.12,
      vol: 0.22,
      arp: [0, 4, 7, 12],
      arpRate: 0.07,
    },
    ping(2093, 0.21, 0.12, 0.05),
  ],
  blackjack: [
    {
      wave: 'triangle',
      freq: 523,
      attack: 0.003,
      decay: 0.06,
      sustain: 0.75,
      hold: 0.42,
      release: 0.2,
      vol: 0.24,
      arp: [0, 4, 7, 12, 16, 19, 24],
      arpRate: 0.065,
    },
    {
      wave: 'square',
      duty: 0.25,
      freq: 1047,
      attack: 0.003,
      decay: 0.06,
      sustain: 0.7,
      hold: 0.42,
      release: 0.2,
      vol: 0.05,
      lowpass: 5000,
      arp: [0, 4, 7, 12, 16, 19, 24],
      arpRate: 0.065,
    },
    {
      wave: 'square',
      duty: 0.125,
      freq: 4186,
      decay: 0.2,
      vol: 0.04,
      arp: [0, 7, 12],
      arpRate: 0.05,
      delay: 0.46,
    },
  ],
  lose: [
    {
      wave: 'triangle',
      freq: 392,
      attack: 0.004,
      decay: 0.08,
      sustain: 0.6,
      hold: 0.18,
      release: 0.12,
      vol: 0.22,
      lowpass: 1800,
      arp: [0, -5],
      arpRate: 0.14,
    },
  ],
  push: [note(440, 0, 0.18, 0.18)],

  // --- Lesson end. ---
  lesson_done: [
    note(392, 0, 0.11, 0.26),
    note(523, 0.12, 0.11, 0.26),
    note(659, 0.24, 0.11, 0.26),
    note(784, 0.36, 0.17, 0.26),
    { ...note(1047, 0.54, 0.4, 0.28), release: 0.2 },
    ping(1568, 0.36, 0.14, 0.05),
    ping(2093, 0.54, 0.4, 0.06),
  ],
  perfect: [
    note(523, 0, 0.1, 0.26),
    note(659, 0.1, 0.1, 0.26),
    note(784, 0.2, 0.1, 0.26),
    note(1047, 0.3, 0.2, 0.26),
    note(784, 0.52, 0.1, 0.24),
    note(1047, 0.62, 0.1, 0.26),
    // The last note lands as a full chord.
    { ...note(1319, 0.74, 0.5, 0.26), release: 0.25 },
    { ...note(1047, 0.74, 0.5, 0.16), release: 0.25 },
    { ...note(784, 0.74, 0.5, 0.14), release: 0.25 },
    ping(2637, 0.74, 0.4, 0.05),
    {
      wave: 'square',
      duty: 0.125,
      freq: 3136,
      decay: 0.07,
      vol: 0.04,
      repeat: 7,
      repeatRate: 0.07,
      repeatPitch: 1.122,
      delay: 0.8,
    },
  ],

  // --- Menus (used by src/ui). ---
  ui_move: [{ wave: 'triangle', freq: 880, attack: 0.002, decay: 0.04, vol: 0.2 }],
  ui_confirm: [
    {
      wave: 'triangle',
      freq: 659,
      attack: 0.002,
      decay: 0.05,
      sustain: 0.6,
      hold: 0.06,
      release: 0.07,
      vol: 0.24,
      arp: [0, 5],
      arpRate: 0.05,
    },
    {
      wave: 'square',
      duty: 0.25,
      freq: 1319,
      decay: 0.09,
      vol: 0.05,
      lowpass: 3000,
      delay: 0.05,
    },
  ],
  ui_back: [
    {
      wave: 'triangle',
      freq: 880,
      attack: 0.002,
      decay: 0.05,
      sustain: 0.5,
      hold: 0.04,
      release: 0.06,
      vol: 0.2,
      arp: [0, -5],
      arpRate: 0.05,
    },
  ],
} satisfies Record<string, SfxPreset>;

export type SfxId = keyof typeof SFX;

/** Per-id voice limits tighter than the limiter's defaults (3 voices, 30 ms apart). */
export const SFX_LIMITS: Partial<Record<SfxId, { perId: number; minGap: number }>> = {
  // Four cards land in under a second; a fifth on top of them is mud.
  card: { perId: 2, minGap: 0.04 },
};
export const SFX_IDS = Object.keys(SFX) as SfxId[];
