import type { SongDef } from '../song';
import { bars, STEPS_PER_BEAT, TACET } from './swing';

// Tests: D minor at 126 bpm, tense. The bass stops walking and prowls: one ostinato
// figure (root, root–fifth, seventh, fifth–seventh) moved under each chord. Pulse 2
// plays two short stabs a bar and nothing else. 16 bars (one loop ≈ 30.5 s):
//   A  Dm    | Dm | Bb7 | A7    bass and stabs alone, two long notes of warning
//   B  Dm    | Dm | Bb7 | A7    the tune
//   C  Gm    | Gm | Dm  | Dm    it climbs, then comes back down
//   D  Em7b5 | A7 | Dm  | A7    cadence; the last bar is a bass run down to C# and a fill
const ost = (root: string, fifth: string, seventh: string): string =>
  `${root} - . ${root} - ${fifth} ${seventh} - . ${fifth} - ${seventh}`;
const OST = {
  Dm: ost('D2', 'A2', 'C3'),
  Bb7: ost('Bb1', 'F2', 'Ab2'),
  A7: ost('A1', 'E2', 'G2'),
  Gm: ost('G1', 'D2', 'F2'),
  Em7b5: ost('E2', 'Bb2', 'D3'),
};
/** Two one-step stabs: the swung "and" of 2, and beat 4. */
const stab = (a: string, b: string): string => `. . . . . ${a} . . . ${b} . .`;
const STAB = {
  Dm: stab('F4', 'D4'),
  Bb7: stab('D4', 'Ab4'),
  A7: stab('C#4', 'G4'),
  Gm: stab('Bb4', 'G4'),
  Em7b5: stab('G4', 'Bb4'),
};

const HATS = 'h . . o . h h . . o . h';
const PULSE = 'k . . o . h h . k o . h';
const FILL = 'k . . o . h s . s s t t';

export const pitboss: SongDef = {
  id: 'pitboss',
  bpm: 126,
  stepsPerBeat: STEPS_PER_BEAT,
  p1: {
    vol: 0.15,
    duty: 0.25,
    attack: 0.006,
    decay: 0.2,
    sustain: 0.55,
    release: 0.05,
    vibrato: 14,
    vibratoDelay: 0.22,
  },
  p2: { vol: 0.09, duty: 0.125, attack: 0.002, decay: 0.06, sustain: 0.4, release: 0.03 },
  tri: { vol: 0.45, attack: 0.003, decay: 0.1, sustain: 0.75, release: 0.03 },
  drums: 0.35,
  patterns: {
    A: {
      p1: bars(TACET, TACET, '. . . . . . D5 - - - - -', 'C#5 - - - - - . . . . . .'),
      p2: bars(STAB.Dm, STAB.Dm, STAB.Bb7, STAB.A7),
      tri: bars(OST.Dm, OST.Dm, OST.Bb7, OST.A7),
      noise: bars(HATS, HATS, HATS, PULSE),
    },
    B: {
      p1: bars(
        'A4 - - . . D5 - - - F5 - E5',
        'D5 - - - - - . . A4 - - .',
        'Ab4 - - . . D5 - - - F5 - E5',
        'C#5 - - - - - . . E5 - - G5',
      ),
      p2: bars(STAB.Dm, STAB.Dm, STAB.Bb7, STAB.A7),
      tri: bars(OST.Dm, OST.Dm, OST.Bb7, OST.A7),
      noise: bars(PULSE, PULSE, PULSE, PULSE),
    },
    C: {
      p1: bars(
        'Bb5 - - - - A5 G5 - - . . D5',
        '. . . G5 - Bb5 - - A5 G5 - D5',
        'F5 - - - - E5 D5 - - . . A4',
        '. . . D5 - F5 - - E5 D5 - A4',
      ),
      p2: bars(STAB.Gm, STAB.Gm, STAB.Dm, STAB.Dm),
      tri: bars(OST.Gm, OST.Gm, OST.Dm, OST.Dm),
      noise: bars(PULSE, PULSE, PULSE, PULSE),
    },
    D: {
      p1: bars(
        'Bb4 - - - - - . . G4 Bb4 - D5',
        'C#5 - - - - E5 G5 - - Bb5 - A5',
        'D5 - - - - - - - - . . .',
        TACET,
      ),
      p2: bars(STAB.Em7b5, STAB.A7, STAB.Dm, 'C#4 . . . . G4 . . . C#5 . .'),
      tri: bars(OST.Em7b5, OST.A7, OST.Dm, 'A2 - . G2 - . F2 - . E2 - C#2'),
      noise: bars(PULSE, PULSE, PULSE, FILL),
    },
  },
  order: ['A', 'B', 'C', 'D'],
  loop: 0,
};
