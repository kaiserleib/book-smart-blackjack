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

// Title and menus: a relaxed C major swing at 96 bpm, sevenths throughout.
// 16 bars, four 4-bar phrases (one loop = 40 s):
//   A  Cmaj7 | Am7  | Dm7   | G7       the tune: a three-note rise, answered a step up
//   B  Cmaj7 | Am7  | Dm7   | G7       the same phrase, filled in
//   C  Fmaj7 | Bb7  | Em7   | A7       bridge, from the top down
//   D  Dm7   | G7   | C A7  | Dm7 G7   turnaround; the bass lands on B to lead back to C
export const theme: SongDef = {
  id: 'theme',
  bpm: 96,
  stepsPerBeat: STEPS_PER_BEAT,
  // Vibes: soft attack, long decay, slow vibrato on held notes.
  p1: {
    vol: 0.15,
    duty: 0.5,
    attack: 0.012,
    decay: 0.35,
    sustain: 0.45,
    release: 0.08,
    vibrato: 10,
    vibratoDelay: 0.3,
  },
  // Piano comping: a quick pluck that gets out of the way.
  p2: { vol: 0.08, duty: 0.25, attack: 0.003, decay: 0.12, sustain: 0.3, release: 0.05 },
  // Upright bass.
  tri: { vol: 0.42, attack: 0.004, decay: 0.18, sustain: 0.65, release: 0.04 },
  drums: 0.3,
  patterns: {
    A: {
      p1: bars(
        '. . . E5 - G5 - - - E5 - D5',
        'C5 - - - - - . . A4 C5 - -',
        '. . . F5 - A5 - - - F5 - E5',
        'D5 - - - - B4 D5 - - . . .',
      ),
      p2: bars(comp('E4', 'B3'), compLate('C4', 'G3'), comp('F4', 'C4'), compLate('F4', 'B3')),
      tri: bars(
        walk('C3', 'E3', 'G3', 'Bb2'),
        walk('A2', 'C3', 'E3', 'Eb3'),
        walk('D3', 'F3', 'A2', 'Ab2'),
        walk('G2', 'B2', 'D3', 'Db3'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH),
    },
    B: {
      p1: bars(
        '. . G4 B4 - E5 - - - D5 - B4',
        'C5 - - - - - E5 - C5 - - A4',
        '. . A4 C5 - F5 - - - E5 - D5',
        'F5 - - D5 - B4 - - G4 - - .',
      ),
      p2: bars(comp('E4', 'B3'), compLate('C4', 'G3'), comp('F4', 'C4'), compLate('F4', 'B3')),
      tri: bars(
        walk('C3', 'D3', 'E3', 'Bb2'),
        walk('A2', 'G2', 'E2', 'Eb2'),
        walk('D2', 'F2', 'A2', 'F#2'),
        walk('G2', 'B2', 'D3', 'E3'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH_FILL),
    },
    C: {
      p1: bars(
        'A5 - - - - G5 F5 - E5 - - C5',
        'D5 - - - - - . . Ab4 Bb4 - D5',
        'G5 - - - - F#5 E5 - D5 - - B4',
        'C#5 - - - - - . . E5 G5 - -',
      ),
      p2: bars(compLate('A3', 'E4'), comp('Ab3', 'D4'), compLate('G3', 'D4'), comp('G3', 'C#4')),
      tri: bars(
        walk('F3', 'E3', 'D3', 'C3'),
        walk('Bb2', 'D3', 'Ab2', 'F2'),
        walk('E2', 'G2', 'B2', 'Bb2'),
        walk('A2', 'C#3', 'E3', 'Eb3'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH),
    },
    D: {
      p1: bars(
        'F5 - - . . E5 - - D5 C5 - A4',
        'B4 - - D5 - F5 - - - E5 - D5',
        'E5 - - - - - C#5 - E5 - - -',
        'D5 - - . . F5 - - D5 B4 - -',
      ),
      p2: bars(comp('F4', 'C4'), compLate('F4', 'B3'), compHalf('E4', 'G3'), compHalf('F4', 'F4')),
      tri: bars(
        walk('D3', 'C3', 'A2', 'Ab2'),
        walk('G2', 'F2', 'D2', 'Db2'),
        walk('C2', 'E2', 'A2', 'C#3'),
        walk('D3', 'A2', 'G2', 'B2'),
      ),
      noise: bars(BRUSH_TOP, BRUSH, BRUSH, BRUSH_FILL),
    },
  },
  order: ['A', 'B', 'C', 'D'],
  loop: 0,
};
