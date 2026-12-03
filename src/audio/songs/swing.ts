// Authoring helpers for the swing songs. The sequencer has no swing setting, so the
// swing is written into the grid: three steps per beat (a triplet grid), twelve per
// bar. The swung off-beat is the third step of a beat.
export const STEPS_PER_BEAT = 3;
export const STEPS_PER_BAR = 12;

/** Joins bars with a visual bar line. */
export const bars = (...b: string[]): string => b.join(' | ');

/** One bar of walking bass: four legato quarter notes. */
export const walk = (a: string, b: string, c: string, d: string): string =>
  `${a} - - ${b} - - ${c} - - ${d} - -`;

/** Comping, one chord a bar: beat 1 and the swung "and" of 2. */
export const comp = (a: string, b: string): string => `${a} - . . . ${b} - . . . . .`;
/** Comping answer: beat 2 and the "and" of 3, to leave beat 1 to the melody. */
export const compLate = (a: string, b: string): string => `. . . ${a} - . . . ${b} - . .`;
/** Comping, two chords a bar: one hit on beat 1 and one on beat 3. */
export const compHalf = (a: string, b: string): string => `${a} - . . . . ${b} - . . . .`;

/** A silent bar. */
export const TACET = '. . . . . . . . . . . .';

// Brushes: closed hat as the ride ("ding, ding-a-ding"), the long hiss as the brush
// sweep on 2 and 4.
export const BRUSH = 'h . . o . h h . . o . h';
/** The same with a feathered kick on 1, for the top of a phrase. */
export const BRUSH_TOP = 'k . . o . h h . . o . h';
/** Turnaround fill: the sweep doubles up through beats 3 and 4. */
export const BRUSH_FILL = 'h . . o . h o . h o h h';
