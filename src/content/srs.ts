// Spaced-repetition numbers (docs/design.md → "Spaced repetition").

export const SRS = {
  maxStrength: 5,
  /** Days until an item is due again, by the strength it has just reached. */
  intervalDays: [0, 0, 1, 3, 7, 21],
  /** A wrong cell comes back this many hands later in the same lesson. */
  requeueMin: 3,
  requeueMax: 6,
  /** Draw weights by state. */
  weightNew: 8,
  weightSeen: 10,
  weightDue: 6,
  weightNotDue: 1,
  /** Multiplier for a cell already dealt in this lesson. */
  repeatFactor: 0.15,
  /** From unit 2: chance a unit-lesson hand comes from the review pool instead. */
  reviewChance: 0.25,
  /** Silent help: after this many strikes in a test... */
  helpAfterStrikes: 2,
  /** ...this many hands... */
  helpHands: 4,
  /** ...multiply the weight of cells at or above this strength... */
  helpMinStrength: 3,
  /** ...by this. */
  helpFactor: 6,
} as const;

export const STRENGTH_NAMES: readonly string[] = [
  'NEW',
  'SEEN',
  'LEARNING',
  'FAMILIAR',
  'KNOWN',
  'MASTERED',
];
