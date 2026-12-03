// Everything Vig says, by mood (docs/design.md → "Vig"). He is a tired professional:
// dry, short, let down by the play and never by the player.
// Lines are upper case and fit 4 lines of 29 characters once wrapped with their longest
// fills (vig.test.ts holds them to it). Scold lines may use {hand}, {up}, {did} and
// {should}; count, burn and the "days" guilt lines use {n}.
import type { Action, VigMood } from '../sim/types';

/** Bubble width in characters of the `ui` font. */
export const VIG_LINE_WIDTH = 29;
/** Most rows a line may wrap to. */
export const VIG_MAX_ROWS = 4;

/** Vig praises every this-many credit answers in a row. */
export const PRAISE_EVERY = 5;
/** How often Vig consoles a right play that lost. */
export const CONSOLE_CHANCE = 0.3;

/** Lesson openers by lesson kind; the counting units have their own. */
export type OpenKind = 'open' | 'peek' | 'test' | 'review' | 'floor' | 'tags' | 'running' | 'true';

export const OPEN_LINES: Readonly<Record<OpenKind, readonly string[]>> = {
  open: ["BOOK'S OPEN. FOR NOW.", "READ THE CHART. PLAY THE CHART. THAT'S THE WHOLE JOB."],
  peek: [
    "BOOK'S SHUT. PEEK IF YOU MUST. I'LL KNOW.",
    'THE BOOK IS RIGHT THERE. TRY NOT TO NEED IT.',
  ],
  test: [
    "BOOK'S LOCKED. THREE WRONG AND YOU'RE WALKED OUT.",
    'THE PIT BOSS IS WATCHING. THREE STRIKES. NO BOOK.',
  ],
  review: ['THE HANDS YOU MISSED. FUNNY HOW THEY COME BACK.', 'DAILY REVIEW. I KEPT A LIST.'],
  floor: ["THE FLOOR. FAIR SHOE, NO BOOK, NO END. CASH OUT WHEN YOU'VE HAD ENOUGH."],
  tags: ['LOW CARDS, PLUS ONE. TENS AND ACES, MINUS ONE. THE REST ARE NOTHING.'],
  running: ['PLAY THE BOOK AND KEEP THE COUNT. BOTH. AT ONCE.'],
  true: ['RUNNING COUNT OVER DECKS LEFT. WATCH THE TRAY.'],
};

/** Title-screen greetings by how long the player has been away. */
export type GuiltKind = 'fresh' | 'today' | 'yesterday' | 'days' | 'week';

export const GUILT_LINES: Readonly<Record<GuiltKind, readonly string[]>> = {
  /** A new player. */
  fresh: [
    'NEW FACE. SIT. THE BOOK WILL EXPLAIN EVERYTHING.',
    'FIRST TIME? GOOD. NO BAD HABITS YET.',
  ],
  /** Already played today. */
  today: [
    "BACK ALREADY. THE BOOK HASN'T CHANGED.",
    "TWICE IN ONE DAY. CAREFUL. PEOPLE WILL THINK YOU'RE SERIOUS.",
  ],
  /** Last played yesterday. */
  yesterday: [
    "SAME SEAT AS YESTERDAY. GOOD. THE STREAK'S STILL WARM.",
    'YOU CAME BACK. I KEPT YOUR HANDS FOR YOU.',
  ],
  /** 2 to 6 days missed; `{n}` is the number of days. */
  days: [
    "{n} DAYS. THE CASINO DIDN'T TAKE {n} DAYS OFF.",
    "{n} DAYS AWAY. THE HANDS YOU KNEW MISS YOU. THE ONES YOU DIDN'T ARE WAITING.",
    "IT'S BEEN {n} DAYS. I'VE BEEN STANDING HERE THE WHOLE TIME.",
  ],
  /** 7 days or more. */
  week: [
    "A WEEK OR MORE. I WON'T ASK WHERE YOU WERE. THE BOOK WILL ASK WHAT YOU REMEMBER.",
    "OH. YOU. I GAVE YOUR SEAT AWAY. I'LL GET IT BACK.",
    'I STOPPED SHUFFLING FOR YOU DAYS AGO.',
  ],
};

export const VIG_LINES: Readonly<Record<VigMood, readonly string[]>> = {
  open: Object.values(OPEN_LINES).flat(),
  scold: [
    '{hand} AGAINST {up} AND YOU {did}. THE BOOK SAYS {should}.',
    '{hand} AGAINST {up} AND YOU {did}. THE BOOK WEEPS.',
    'YOU {did}. THE BOOK SAYS {should}. THE BOOK IS NOT SHY ABOUT IT.',
    '{hand} VS {up}: {should}. NOT A SUGGESTION.',
    'I DEALT YOU {hand}. I SHOWED YOU {up}. YOU {did}. WHY.',
    '{did}? ON {hand}? AGAINST {up}?',
    'THE PLAY WAS {should}. YOU {did}. I SAW IT. WE ALL SAW IT.',
    "{hand} AGAINST {up}. IT'S ON THE CHART. IT HAS ALWAYS BEEN ON THE CHART.",
    'WRITE IT DOWN: {hand} VS {up}, {should}.',
    "YOU {did}. I'M NOT ANGRY. THE BOOK IS A LITTLE ANGRY.",
    '{should}. ON {hand} AGAINST {up}, YOU {should}. EVERY TIME.',
    "THAT'S NOT IN THE BOOK. I CHECKED. TWICE.",
    'NO.',
    "I'VE SEEN THAT PLAY BEFORE. IT DIDN'T WORK THEN EITHER.",
    'THE HOUSE THANKS YOU FOR THAT ONE.',
    'A HUNCH IS NOT A STRATEGY.',
    "YOU'LL SEE THIS HAND AGAIN. SOON. I'LL MAKE SURE OF IT.",
  ],
  scoldWon: [
    'YOU WON. YOU WERE STILL WRONG.',
    "THE CARDS FORGAVE YOU. THE BOOK DOESN'T.",
    "WRONG PLAY, RIGHT CARD. DON'T LEARN FROM THIS.",
    'LUCK PAID YOU. LUCK ALSO KEEPS THE LIGHTS ON IN HERE.',
    'A WIN. THE WORST THING THAT COULD HAVE HAPPENED.',
    'KEEP THE CHIP. THE BOOK STILL SAYS WRONG.',
  ],
  praise: [
    "FINE. THAT'S THE PLAY.",
    "CORRECT. DON'T MAKE IT WEIRD.",
    "FIVE IN A ROW. I'M ALMOST AWAKE.",
    'BY THE BOOK. GOOD.',
    "KEEP THAT UP AND I'LL HAVE NOTHING TO SAY.",
    'THE BOOK WOULD NOD. IF BOOKS NODDED.',
    "YOU'VE BEEN STUDYING. I CAN TELL. DON'T TELL ANYONE I SAID SO.",
    "RIGHT AGAIN. I'M RUNNING OUT OF COMPLAINTS.",
  ],
  console: [
    "RIGHT PLAY, WRONG CARD. THAT'S THE GAME.",
    "YOU DID IT RIGHT. THE DECK DIDN'T CARE.",
    'THE BOOK WINS OVER YEARS, NOT HANDS.',
    'GOOD PLAY. BAD CARD. I ONLY GRADE ONE OF THOSE.',
    "YOU LOST CORRECTLY. IT'S A SKILL.",
    'SAME PLAY NEXT TIME. EVERY TIME.',
  ],
  count: [
    "COUNT'S {n}. KEEP UP.",
    "IT'S {n}. I COUNTED. IT'S MOST OF WHAT I DO.",
    "{n}. EVERY CARD COUNTS. THAT'S WHY THEY CALL IT THAT.",
    'THE COUNT IS {n}. YOU BLINKED SOMEWHERE.',
  ],
  strike: [
    "ONE MORE AND YOU'RE OUT.",
    "THAT'S TWO. THE DOOR IS BEHIND YOU. JUST SO YOU KNOW.",
    'STRIKE TWO. THE PIT BOSS LOOKED UP.',
  ],
  out: [
    'SECURITY. SHOW OUR GUEST THE DOOR.',
    "THAT'S THREE. COME BACK WHEN YOU'VE READ THE BOOK.",
    "WE'RE DONE. THE BOOK WILL BE HERE TOMORROW. SO WILL I.",
  ],
  pass: [
    "DON'T LET IT GO TO YOUR HEAD.",
    'PASSED. TAKE YOUR CHIP.',
    "YOU PASSED. I'LL TELL THE PIT BOSS. HE WON'T CARE.",
    "THAT'S A PASS. THE NEXT ONE'S HARDER.",
    "I HAD A SPEECH READY. I WON'T NEED IT.",
    'GOOD. NOW DO IT AGAIN TOMORROW.',
  ],
  guilt: Object.values(GUILT_LINES).flat(),
  shuffle: [
    "SHUFFLE. COUNT'S ZERO.",
    'NEW SHOE. FORGET EVERYTHING. EXCEPT THE BOOK.',
    'SHUFFLING. THE COUNT STARTS OVER. SO DO YOU.',
  ],
  burn: [
    "WE'RE PART-WAY IN. COUNT'S {n}.",
    'I BURNED A FEW DECKS. THEY LEFT THE COUNT AT {n}.',
    "YOU MISSED THE START. RUNNING COUNT IS {n}. YOU'RE WELCOME.",
  ],
};

type Answer = Action | 'insure' | 'noInsure';

/** For `{did}`: "YOU {did}". */
export const ACTION_PAST: Readonly<Record<Answer, string>> = {
  stand: 'STOOD',
  hit: 'HIT',
  double: 'DOUBLED',
  split: 'SPLIT',
  insure: 'TOOK INSURANCE',
  noInsure: 'PASSED',
};

/** For `{should}`: "THE BOOK SAYS {should}". */
export const ACTION_VERB: Readonly<Record<Answer, string>> = {
  stand: 'STAND',
  hit: 'HIT',
  double: 'DOUBLE',
  split: 'SPLIT',
  insure: 'TAKE INSURANCE',
  noInsure: 'PASS',
};

/** Replaces each `{name}` that `vars` has. Unknown placeholders are left as they are. */
export function fillLine(text: string, vars: Readonly<Record<string, string | number>>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : whole,
  );
}

/** Greedy word wrap. A word longer than `width` is broken across rows. */
export function wrapLine(text: string, width = VIG_LINE_WIDTH): string[] {
  const rows: string[] = [];
  let row = '';
  for (let word of text.split(/\s+/)) {
    if (word.length === 0) continue;
    if (row.length > 0 && row.length + 1 + word.length <= width) {
      row += ' ' + word;
      continue;
    }
    if (row.length > 0) rows.push(row);
    while (word.length > width) {
      rows.push(word.slice(0, width));
      word = word.slice(width);
    }
    row = word;
  }
  if (row.length > 0) rows.push(row);
  return rows;
}
