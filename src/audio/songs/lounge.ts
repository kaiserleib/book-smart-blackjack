import type { SongDef } from '../song';
import {
  bars,
  BRUSH,
  BRUSH_FILL,
  BRUSH_TOP,
  comp,
  compHalf,
  compLate,
  STEPS_PER_BEAT,
  walk,
} from './swing';

// Lessons: a 12-bar jazz blues in F at 104 bpm, played twice (24 bars, one loop ≈ 55 s).
//   F7  | Bb7   | F7  | Cm7 F7 |
//   Bb7 | Bdim7 | F7  | D7     |
//   Gm7 | C7    | F7 D7 | Gm7 C7
// Chorus 1 (A1–A3) states a riff and leaves room; chorus 2 (B1–B3) is a busier, higher
// variation over a different bass walk. Both end on the same turnaround, the bass on E
// leading back to F.
const COMP_1 = bars(
  comp('A3', 'Eb4'),
  compLate('Ab3', 'D4'),
  comp('A3', 'Eb4'),
  compHalf('Eb4', 'Eb4'),
);
const COMP_2 = bars(
  comp('Ab3', 'D4'),
  compLate('Ab3', 'B3'),
  comp('A3', 'Eb4'),
  compLate('F#4', 'C4'),
);
const COMP_3 = bars(
  comp('Bb3', 'F4'),
  compLate('Bb3', 'E4'),
  compHalf('A3', 'F#4'),
  compHalf('F4', 'E4'),
);

export const lounge: SongDef = {
  id: 'lounge',
  bpm: 104,
  stepsPerBeat: STEPS_PER_BEAT,
  p1: {
    vol: 0.14,
    duty: 0.5,
    attack: 0.01,
    decay: 0.3,
    sustain: 0.45,
    release: 0.07,
    vibrato: 10,
    vibratoDelay: 0.28,
  },
  p2: { vol: 0.07, duty: 0.25, attack: 0.003, decay: 0.12, sustain: 0.3, release: 0.05 },
  tri: { vol: 0.42, attack: 0.004, decay: 0.16, sustain: 0.65, release: 0.04 },
  drums: 0.3,
  patterns: {
    A1: {
      p1: bars(
        '. . C5 Eb5 - F5 - - . . . Ab4',
        'Bb4 - Ab4 - - F4 - - - . . .',
        '. . C5 Eb5 - F5 - - . Ab5 - F5',
        'Eb5 - C5 - - - . . A4 C5 - Eb5',
      ),
      p2: COMP_1,
      tri: bars(
        walk('F2', 'A2', 'C3', 'B2'),
        walk('Bb2', 'D3', 'F3', 'Gb3'),
        walk('F3', 'Eb3', 'D3', 'C3'),
        walk('C3', 'Eb3', 'F2', 'A2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH),
    },
    A2: {
      p1: bars(
        'D5 - - - - Bb4 D5 - F5 - - D5',
        '. . D5 F5 - Ab5 - - F5 D5 - B4',
        'C5 - - - - A4 C5 - - . . .',
        '. . A4 C5 - D5 F#5 - - - - .',
      ),
      p2: COMP_2,
      tri: bars(
        walk('Bb2', 'C3', 'D3', 'Bb2'),
        walk('B2', 'D3', 'F3', 'D3'),
        walk('C3', 'A2', 'F2', 'Eb2'),
        walk('D2', 'F#2', 'A2', 'Ab2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH),
    },
    A3: {
      p1: bars(
        'G5 - - F5 - D5 - - Bb4 - - .',
        '. . G4 Bb4 - C5 E5 - D5 - - C5',
        'A4 - - F4 - - . . F#4 A4 - C5',
        'Bb4 - - G4 - - . . Bb4 - - G4',
      ),
      p2: COMP_3,
      tri: bars(
        walk('G2', 'Bb2', 'D3', 'Db3'),
        walk('C3', 'Bb2', 'G2', 'E2'),
        walk('F2', 'A2', 'D3', 'Ab2'),
        walk('G2', 'Bb2', 'C3', 'E2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH_FILL),
    },
    B1: {
      p1: bars(
        'F5 - - Eb5 - C5 - - Ab4 A4 - C5',
        'D5 - - - - Bb4 Ab4 - F4 - - .',
        '. . A4 C5 - Eb5 F5 - Ab5 - - A5',
        'G5 - Eb5 - - C5 . . Eb5 - - F5',
      ),
      p2: COMP_1,
      tri: bars(
        walk('F2', 'G2', 'Ab2', 'A2'),
        walk('Bb2', 'Ab2', 'G2', 'Gb2'),
        walk('F2', 'A2', 'C3', 'Eb3'),
        walk('C3', 'Eb3', 'F3', 'A2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH),
    },
    B2: {
      p1: bars(
        '. . F5 - - D5 F5 - Ab5 - - F5',
        'D5 - B4 - - Ab4 B4 - D5 F5 - -',
        '. . C5 F5 - A5 - - F5 C5 - A4',
        'F#4 - - A4 - C5 Eb5 - D5 - - -',
      ),
      p2: COMP_2,
      tri: bars(
        walk('Bb2', 'D3', 'F3', 'D3'),
        walk('B2', 'D3', 'Ab2', 'B2'),
        walk('C3', 'F2', 'A2', 'Eb3'),
        walk('D3', 'C3', 'A2', 'F#2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH),
    },
    B3: {
      p1: bars(
        '. . Bb4 D5 - G5 - - F5 D5 - Bb4',
        'C5 - E5 - - G5 Bb5 - G5 - - E5',
        'F5 - - - - C5 D5 - - . . C5',
        'Bb4 - - . . G4 Bb4 - C5 - - .',
      ),
      p2: COMP_3,
      tri: bars(
        walk('G2', 'A2', 'Bb2', 'B2'),
        walk('C3', 'E3', 'G3', 'Gb3'),
        walk('F3', 'Eb3', 'D3', 'A2'),
        walk('G2', 'D3', 'C3', 'E2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH_FILL),
    },
  },
  order: ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'],
  loop: 0,
};
