# Game Design — Book Smart Blackjack

Book Smart Blackjack is a blackjack trainer for phones (developed in the browser). The player plays hand after hand against Vig, a crow in a dealer's vest, and every decision is graded against basic strategy, "the book". The course teaches the book one section at a time, first with the chart open, then shut, then in a three-strike test; a spaced-repetition scheduler stacks the shoe so weak spots keep coming back; after the book comes card counting. It takes its lesson structure, streak and scolding mascot from language-learning apps, its drill from flash-card trainers, and its table from a real six-deck shoe game. `docs/brief.md` is the plain-language version of this document.

**Design pillars**
1. **One thumb, four buttons.** HIT, STAND, DOUBLE, SPLIT sit in the bottom of the screen. Nothing needs a second hand or a drag.
2. **The decision is graded, the result is not.** Winning with the wrong play is wrong. Losing with the right play is right.
3. **The deal is stacked, the shoe is honest.** The scheduler chooses which hand comes next, but only from cards really left in the shoe, so the count is always true.
4. **Vig notices.** Every mistake after the book closes gets a reaction. Praise is rare and dry.

Everything in this document is in the first release unless it is listed under "Out of scope".

---

## Controls

There is no stick. The scaffold's input module is not part of this game's module list; `GameScene` turns taps and keys into one `Choice` per tick on `world.input.choice` (`src/sim/types.ts`).

| Platform | Input | Behavior |
|---|---|---|
| Any | Tap / click an action button | `hit`, `stand`, `double`, `split`. Illegal buttons are dimmed and ignored. |
| Any | Tap / click the book panel | `book`: in a peek lesson, opens the book for this hand. |
| Any | Tap / click a prompt button | `opt0`…`opt4`: answer a count check (five buttons) or a tag (three: `opt0` −1, `opt1` 0, `opt2` +1). Insurance: `insure`, `noInsure`. |
| Any | Tap / click anywhere else on the table | `next`: skip the current wait (dealer drawing, settle, feedback). |
| Any | Pause button | Top-right, inside the safe area, 44 px tap target. Auto-pause on app background. |
| Desktop | `H` `S` `D` `P` | hit, stand, double, split |
| Desktop | `B` | book |
| Desktop | `1`–`5` | prompt options 0–4 |
| Desktop | `Y` / `N` | insure / noInsure |
| Desktop | Space / Enter | next |
| Desktop | Esc | Pause |

A choice that is not legal in the current phase is ignored without feedback.

## The table rules

Fixed, in `src/content/rules.ts`:

| Rule | Value |
|---|---|
| Decks | 6 (312 cards) |
| Reshuffle | between rounds, once 234 cards (75%) have left the shoe |
| Dealer | stands on all 17s, including soft 17 |
| Blackjack | pays 3:2; a two-card 21 after a split is not a blackjack |
| Double | any first two cards, also after a split; one card, then the hand stands |
| Split | two cards of equal value (any two tens count), once per round, no resplit |
| Split aces | one card each, then both hands stand; no decisions |
| Surrender | none |
| Insurance | offered when the dealer shows an ace (from unit 4 on); pays 2:1; the book never takes it |
| Dealer peek | with an ace or a ten up the dealer checks the hole card; a dealer blackjack ends the round at once |
| Bet | 1 unit per hand, flat, cosmetic |

A hand that reaches 21 stands automatically. A player blackjack is settled without a decision.

## The book

`src/content/book.ts` holds the chart, the hand classifier and the grader. 28 rows by 10 dealer upcards (columns `2 3 4 5 6 7 8 9 T A`) = 280 cells. Cell id = `row * 10 + col`. Item 280 is "never take insurance". `ITEM_COUNT = 281`.

Codes: `H` hit, `S` stand, `D` double if allowed else hit, `d` double if allowed else stand, `P` split.

| Row | Id | Hand | 2 3 4 5 6 7 8 9 T A |
|---|---|---|---|
| 0 | `H8` | hard 8 or less | `HHHHHHHHHH` |
| 1 | `H9` | hard 9 | `HDDDDHHHHH` |
| 2 | `H10` | hard 10 | `DDDDDDDDHH` |
| 3 | `H11` | hard 11 | `DDDDDDDDDH` |
| 4 | `H12` | hard 12 | `HHSSSHHHHH` |
| 5 | `H13` | hard 13 | `SSSSSHHHHH` |
| 6 | `H14` | hard 14 | `SSSSSHHHHH` |
| 7 | `H15` | hard 15 | `SSSSSHHHHH` |
| 8 | `H16` | hard 16 | `SSSSSHHHHH` |
| 9 | `H17` | hard 17 or more | `SSSSSSSSSS` |
| 10 | `S13` | soft 13 (A,2) | `HHHDDHHHHH` |
| 11 | `S14` | soft 14 (A,3) | `HHHDDHHHHH` |
| 12 | `S15` | soft 15 (A,4) | `HHDDDHHHHH` |
| 13 | `S16` | soft 16 (A,5) | `HHDDDHHHHH` |
| 14 | `S17` | soft 17 (A,6) | `HDDDDHHHHH` |
| 15 | `S18` | soft 18 (A,7) | `SddddSSHHH` |
| 16 | `S19` | soft 19 (A,8) | `SSSSSSSSSS` |
| 17 | `S20` | soft 20 (A,9) | `SSSSSSSSSS` |
| 18 | `P2` | pair of 2s | `PPPPPPHHHH` |
| 19 | `P3` | pair of 3s | `PPPPPPHHHH` |
| 20 | `P4` | pair of 4s | `HHHPPHHHHH` |
| 21 | `P5` | pair of 5s | `DDDDDDDDHH` |
| 22 | `P6` | pair of 6s | `PPPPPHHHHH` |
| 23 | `P7` | pair of 7s | `PPPPPPHHHH` |
| 24 | `P8` | pair of 8s | `PPPPPPPPPP` |
| 25 | `P9` | pair of 9s | `PPPPPSPPSS` |
| 26 | `P10` | pair of tens | `SSSSSSSSSS` |
| 27 | `PA` | pair of aces | `PPPPPPPPPP` |

**Classifying a hand at a decision.** If the hand is exactly two cards of equal value and a split is legal, it is the pair row. Otherwise, if it holds an ace counted as 11, it is the soft row for its total (soft 13 to 20). Otherwise it is the hard row for its total (8 or less → `H8`, 17 or more → `H17`). A hand of three or more cards uses the same rows.

**The correct action** is the cell's code resolved against what is legal: `D` → double, or hit when doubling is not legal; `d` → double, or stand; the rest map directly.

## Spaced repetition

Each of the 281 items has a **strength** 0–5 and a **due day** (an integer day number, local time). `world.memory` is the working copy during a lesson; the save keeps it between sessions. Numbers live in `src/content/srs.ts`.

| Strength | Name | Chart tint | Reached by | Next due |
|---|---|---|---|---|
| 0 | new | bare felt | never answered | — |
| 1 | seen | dull red | any answer; any wrong answer drops here | today |
| 2 | learning | orange | closed-book right while at 1 | +1 day |
| 3 | familiar | yellow | closed-book right when due | +3 days |
| 4 | known | pale gold | closed-book right when due | +7 days |
| 5 | mastered | gold | closed-book right when due | +21 days |

Rules, applied to every graded decision:

- **Credit** means the answer was right, the book was not on screen, and the player had not peeked on this hand.
- Right with credit: strength 0 → 1 (due today); 1 → 2 (due tomorrow); 2 or more → +1 and the new interval, **only if** `today >= due`. Not yet due: no change.
- Right without credit (open book or peeked): strength 0 → 1; otherwise no change.
- Wrong, in any mode: strength becomes 1 (whatever it was); due today; the cell is re-queued 3 to 6 hands later in the same lesson.
- Each item also counts `seen` and `wrong` for the stats screen.

**Choosing the next hand.** The lesson has a pool of cells (see the course table). Each candidate gets a weight and one is drawn with `world.rng`:

| Condition | Weight |
|---|---|
| strength 0 | 8 |
| strength 1 | 10 |
| strength ≥ 2 and due | 6 |
| strength ≥ 2 and not due | 1 |
| already dealt in this lesson | × 0.15 |
| silent help active and strength ≥ 3 | × 6 |

A re-queued wrong cell whose turn has come is dealt ahead of the draw. From unit 2 on, each hand of a unit lesson has a 25% chance to draw from the **review pool** (every cell of earlier units that is strength ≥ 1 and due) instead, when that pool is not empty.

**Turning a cell into cards.** The scheduler picks ranks for the player's two cards and the dealer's upcard that produce the cell as the first decision, choosing only ranks still in the shoe (pairs: two of the rank; soft: ace plus the kicker; hard totals: a random two-card split that is not a pair and has no ace; `H8` picks a total from 5 to 8, `H17` from 17 to 19). The table pulls those ranks forward out of the shoe. For a stacked hand the table also swaps the hole card if it would give the dealer a blackjack, so the hand is not wasted. The insurance item is dealt as an ace up with any player hand and a fair hole card.

## The run: one lesson

A run is a lesson. `world.lesson.spec` says which.

1. `runStarted`. Vig says the lesson's opening line. A fresh shoe is shuffled.
2. The director asks the table for a hand. Cards are dealt: player, dealer up, player, dealer hole.
3. Insurance prompt if offered. Dealer peek. Player blackjack or dealer blackjack settles at once.
4. For each player hand, decisions until it stands, doubles, busts or reaches 21. Each decision is graded the moment it is chosen. A split makes two hands, played left then right.
5. The dealer reveals and draws to 17. Hands settle. The result is shown for a moment.
6. A count check may follow (counting lessons). Then the next hand.
7. The lesson ends when its target of **counted hands** is reached (a counted hand is one with at least one graded decision) or, in a test, on the third strike. `runOver { victory }`.
8. Results. The lesson is recorded: memory merged into the save, XP added, streak updated.

Target length: 20 hands in about 2.5 minutes.

### Timings

In `src/content/timing.ts`, seconds:

| Step | Time |
|---|---|
| Between dealt cards | 0.2 |
| Card slide (drawing only) | 0.15 |
| Feedback after a right decision | 0.25 |
| Feedback after a wrong decision | at least 0.8, then until `next`, at most 5.0 |
| Dealer hole reveal | 0.4 |
| Between dealer draws | 0.4 |
| Result shown (settle) | 1.2 |
| Gap before the next hand | 0.5 |
| Prompt feedback, right / wrong | 0.6 / 1.6 |
| Run over to results overlay | 1.2 (victory), 2.4 (walked out) |

`next` ends the dealer, settle and gap waits early, and the wrong-decision feedback once its minimum has passed.

### Lesson kinds

| Kind | Book | Strikes | Counted hands | XP per right decision |
|---|---|---|---|---|
| `open` | on screen, current cell ringed | none | 20 | 2 |
| `peek` | shut; `book` opens it for the hand | none | 20 | 5 (1 if peeked) |
| `test` | locked | 3 | 25 (unit 8: 40) | 10 |
| `review` | locked | none | due count, clamped 10–30 | 10 |
| `floor` | locked | none | endless | 10 |

Counting lessons use the same three kinds with their own meaning of "book" (below).

Other XP: lesson finished +20; test passed +50; no wrong answers in the lesson +30; first lesson of the day +10; right count check +15; right tag +3. `world.run.score` is the XP earned so far in the lesson, and each gain emits `scoreChanged`.

### Strikes

Only tests have strikes. `world.run.lives` starts at 3 in a test and 0 elsewhere (`world.lesson.maxStrikes` says which). Every wrong answer of any kind in a test is a strike (`lifeLost`). On the third, the hand is abandoned after the feedback, Vig has the player walked out, and the run ends with `victory: false`. A failed test records memory changes and XP for right answers but not completion. `world.god` ignores strikes.

**Silent help.** In a test, from the second strike, the next 4 hands use the "silent help" weight. Nothing on screen changes.

## The course

`src/content/course.ts`. A unit unlocks when the previous unit's test is passed. Inside a unit the lessons unlock in order. Finished lessons can be replayed.

| Unit | Id | Title | Rows | Lessons |
|---|---|---|---|---|
| 1 | `u1` | STAND OR HIT | `H12`–`H17` | `u1-open`, `u1-peek`, `u1-test` |
| 2 | `u2` | DOUBLING DOWN | `H8`–`H11` | same three |
| 3 | `u3` | SOFT HANDS I | `S13`–`S17` | same three |
| 4 | `u4` | SOFT HANDS II | `S18`–`S20`, insurance | same three |
| 5 | `u5` | PAIRS I | `PA`, `P8`, `P10`, `P5` | same three |
| 6 | `u6` | PAIRS II | `P2`, `P3`, `P6`, `P7` | same three |
| 7 | `u7` | PAIRS III | `P4`, `P9` | same three |
| 8 | `u8` | THE WHOLE BOOK | all 28, insurance | same three; test is 40 hands |
| 9 | `u9` | COUNTING: THE TAGS | — | `u9-open`, `u9-peek`, `u9-test` |
| 10 | `u10` | COUNTING: RUNNING COUNT | all (fair shoe) | `u10-open`, `u10-peek`, `u10-test` |
| 11 | `u11` | COUNTING: TRUE COUNT | all (fair shoe) | `u11-open`, `u11-peek`, `u11-test` |
| 12 | `u12` | THE FLOOR | all (fair shoe) | `floor` |

`review` (Daily Review) appears on the course screen once `u1-test` is passed. Its pool is every cell with strength ≥ 1 from the rows of all units whose open lesson has been finished; due cells first, weakest first when nothing is due.

Insurance is offered at the table from unit 4 on (units 4 and 8 to 12, and Daily Review once unit 4's open lesson is finished).

### Counting

Hi-Lo: 2–6 are +1, 7–9 are 0, tens and aces are −1. The table keeps `world.table.runningCount` for every card that has been turned face up since the shuffle.

**Unit 9, the tags.** No hands. A lesson is 40 cards (test: 50). Each card is shown alone in the player's spot with three buttons: −1, 0, +1. Time limit per card falls in a line from 4.0 s on the first card to 1.5 s on the last (test: 3.0 s to 1.0 s); running out is a wrong answer. Open: the legend "2-6 +1 · 7-9 0 · T-A −1" is on screen. Peek: `book` shows the legend for that card, no credit. Test: three strikes. Tags are not spaced-repetition items.

**Unit 10, running count.** Hands from a fair shoe (no stacking), book locked, decisions graded as usual. After a round, a count check may ask "RUNNING COUNT?" with five consecutive integers, the right one in a random position. Open: the running count is shown on the felt all the time and there is a check after every round. Peek: the count is hidden, `book` shows it until the round ends (the next check earns no XP), and there is a check every 2 rounds. Test: hidden, a check after every 2 to 4 rounds (random), three strikes over plays and checks together. Lessons are 15 counted hands (test: 20). After a wrong check Vig states the right count.

**Unit 11, true count.** As unit 10, but the shoe starts with 52 to 156 cards (random, whole number) already burned into the discard tray and Vig announces the running count they left. Checks ask "TRUE COUNT?": `trunc(running / decksLeft)` where `decksLeft = max(0.5, round(cardsLeft / 26) / 2)` (the nearest half deck). Open: running count and decks left are both shown. Peek and test: neither is shown; the discard tray's height, with a mark per deck, is the only guide (peek: `book` shows both).

**Unit 12, the Floor.** Endless fair-shoe play, book locked. A check every 3 to 5 rounds, alternating running and true. No strikes. It tracks the current and best run of consecutive right answers (`world.lesson.streak`, saved as `floorBest`). The player leaves through the pause menu's CASH OUT, which ends the run with `victory: true`. Cashing out before anything has been answered is a plain quit: no results, no XP, no streak.

## What is on the table

The playfield is 240 × 400. Zones (y ranges, playfield px):

| Zone | y | Holds |
|---|---|---|
| Top row | 0–15 | lesson progress bar (x 6–170), strikes (x 176–214), pause icon (x 226–234) |
| Vig | 16–74 | Vig, 40×48, centred at (28, 46); speech bubble x 54–234, y 20–66, up to 4 lines of 29 characters |
| Dealer | 76–128 | discard tray at (22, 102); dealer cards centred on (120, 102), 26 px apart (14 px apart from the fifth card on); shoe at (216, 102); dealer total under the cards once the hole is shown |
| Player | 130–224 | hand centred on (120, 172); after a split, hands centred on (66, 172) and (174, 172); cards 16 px apart, each 3 px lower than the last; total and result label under each hand at y 200; bet chip at y 216; count readout (counting open lessons) at (120, 136) |
| Book | 226–306 | the chart panel (open), the closed book with "TAP TO PEEK" (peek), the tags legend, or nothing |
| Controls | 310–400 | four action buttons 112×40: HIT (5, 313), STAND (123, 313), DOUBLE (5, 357), SPLIT (123, 357); or a prompt: question at y 318, option buttons 44×40 from x 4 every 47 px at y 357 (tags: three buttons 76×40 at x 4, 82, 160; insurance: two buttons 114×40 at x 4 and 122) |

On tall phones the playfield is centred and the bands above and below are filled with the rail and felt.

### The in-run book panel

Shows at most six rows. If the lesson's unit has six rows or fewer, those rows; otherwise the five-row window around the current cell's row (clamped to its group: hard, soft or pairs). Columns are the ten upcards. The current cell is ringed and its row and column headers are lit. Cell fill is by action: hit cream, stand burgundy, double blue, split gold (the same colours as the buttons). When no decision is pending the ring is hidden.

### Feedback

| Moment | What happens |
|---|---|
| Right decision | green tick by the hand, `sfx correct`, XP popup just above the hand |
| Wrong decision | `sfx wrong` and `sfx caw`, shake 3 px / 0.25 s, red WRONG PLAY stamp over the hand (solid for 0.6 s, then a 30% ghost so the cards read under it), the button that was right pulses, the book panel opens on the cell for the feedback time (even in a test), Vig scolds |
| Right play, hand lost | Vig's consolation line (30% of the time; never on the lesson's last round) |
| Wrong play, hand won | Vig's "still wrong" line (always); the stamp stays through the settle |
| Strike | a strike pip fills, `sfx strike` |
| Third strike | lights drop to a spotlight on the player's cards, Vig points, `sfx walked_out` |
| Lesson passed | `sfx lesson_done`; a perfect test adds a chip cascade and `sfx perfect` |
| Cell reaches strength 5 | toast "MASTERED: HARD 16 VS 10" |
| Shuffle | Vig: "Shuffle. Count's zero." |

## Vig

An original character: a crow, black-blue feathers, burgundy vest, brass bow tie, heavy brows. Poses: `idle` (blinks), `deal`, `scold` (wing slams the felt), `nod`, `point`, `shrug`. Lines live in `src/content/vig.ts`, at least 60, at most 4 lines of 29 characters each, upper case, in these moods:

| Mood | When | Count | Example |
|---|---|---|---|
| `open` | lesson start, by kind | 8 | "BOOK'S OPEN. FOR NOW." |
| `scold` | wrong decision | 16 | "SIXTEEN AGAINST A TEN AND YOU STOOD. THE BOOK WEEPS." |
| `scoldWon` | wrong decision, hand won | 6 | "YOU WON. YOU WERE STILL WRONG." |
| `praise` | every 5th right closed-book answer in a row | 8 | "FINE. THAT'S THE PLAY." |
| `console` | right play, hand lost | 6 | "RIGHT PLAY, WRONG CARD. THAT'S THE GAME." |
| `count` | wrong count check | 4 | "COUNT'S {n}. KEEP UP." |
| `strike` | second strike | 3 | "ONE MORE AND YOU'RE OUT." |
| `out` | walked out | 3 | "SECURITY. SHOW OUR GUEST THE DOOR." |
| `pass` | test passed / perfect | 6 | "DON'T LET IT GO TO YOUR HEAD." |
| `guilt` | title screen, by days missed (0, 1, 2–6, 7+) | 8 | "TWO DAYS. THE CASINO DIDN'T TAKE TWO DAYS OFF." |

Scold lines may use `{hand}`, `{up}`, `{did}` and `{should}` (for example "HARD 16", "10", "STOOD", "HIT"). Vig never insults the player beyond dry disappointment.

## Scoring

There is no score beyond XP (above) and accuracy. The HUD shows the progress bar (counted hands / target; the Floor shows the streak instead) and, in tests, three strike pips.

## Meta progression

The save (`src/meta/schema.ts`) holds:

- `memory`: for each of 281 items, strength, due day, seen and wrong.
- `progress`: lessons finished (ids), tests passed (unit ids), XP, `floorBest`.
- `streak`: current, best, last day played (day number). A finished lesson on day `d`: if `last == d` no change; if `last == d − 1` current +1; otherwise current = 1.
- `stats`: lessons, decisions, right decisions, count checks, right count checks.
- `settings`: music volume, sfx volume, haptics.
- `introSeen`: the intro has been read or skipped.

Ranks by XP (`src/content/xp.ts`): TOURIST 0, REGULAR 500, GRINDER 2000, SHARP 5000, COUNTER 10000, LEGEND 20000.

Each unit's chip is earned by passing its test (unit 12's by reaching a Floor streak of 50). RESET PROGRESS erases everything except settings.

## Menus and flow

Boot → Title → (Intro, the first time) → Course → Game → Pause / Settings → Results → Course.

- **Title.** Logo, Vig with his greeting (a `guilt` line chosen by days since the last lesson; a first-time line for a new player), the streak with a flame, the rank, and buttons PLAY (to the course; to the intro first for a player who has not seen it), HOW IT WORKS (the intro again, returning to the title), THE BOOK, STATS, SETTINGS.
- **Intro.** Seven pages, each with Vig's line in his bubble, a picture and a few sentences (`src/content/intro.ts`), so that nobody is graded before knowing what on:

  | Page | Says | Picture |
  |---|---|---|
  | THE GAME | closer to 21 than the dealer; one dealer card shows; play money | a dealt hand |
  | FOUR PLAYS | what HIT, STAND, DOUBLE and SPLIT do | the four buttons |
  | BASIC STRATEGY | one best play for every hand against every upcard, worked out by math | the example hand and its play |
  | THE BOOK | the chart is basic strategy; row = your hand, column = the dealer's card; T is any ten | unit 1's rows with the example ringed, and the colour key |
  | HOW I GRADE | the play is graded, not the result; a wrong play shows the right one; being wrong at first is expected | the WRONG PLAY stamp and the book's play |
  | THE PLAN | the units, and each unit's OPEN, PEEK and TEST lessons | the three lesson buttons |
  | IT COMES BACK | missed hands return; the strengths and their intervals; what the first lesson asks | the six strengths |

  One example hand runs through it (hard 16 against a 10) and its play is looked up in the book. Buttons: NEXT (LET'S PLAY on the last page, to the course) and BACK (SKIP on the first page). Leaving it either way sets `introSeen` in the save, so PLAY goes straight to the course afterwards; a save that already has a finished lesson counts as seen. RESET PROGRESS brings it back.
- **Course.** A vertical scrolling path of the twelve units. Each unit is a card: number, title, its chip (grey until earned) and three lesson buttons (OPEN, PEEK, TEST) that show locked, available or done. At the top, DAILY REVIEW with the number of due cells. The first available lesson is focused. BACK returns to the title.
- **The Book.** The whole chart, 28 rows, tinted by strength (the heat map), with tabs HARD, SOFT, PAIRS and a toggle between STRENGTH and ANSWERS. Rows from units not yet opened show answers as "?" in the ANSWERS view. A footer counts mastered cells out of 280.
- **Stats.** Rank and XP with a bar to the next rank, streak and best streak, lessons, accuracy, count-check accuracy, Floor best, cells by strength, and the five weakest cells (most wrong).
- **Results.** PASSED / LESSON DONE / WALKED OUT, accuracy, XP counting up, cells moved up, up to six missed cells with the right play, streak, Vig's closing line, and buttons CONTINUE (to the course) and RETRY.
- **Pause.** RESUME, RESTART, SETTINGS, QUIT (to the course; the Floor says CASH OUT and ends the run with results). Quitting a lesson other than the Floor records memory changes but not completion.
- **Settings.** Music, sound, haptics, privacy policy, reset progress. The scaffold's stick settings are removed.

## Audio

Lounge jazz on a chip: walking triangle bass, brushed noise, pulse-wave piano and vibes.

| Song id | Mood | Tempo |
|---|---|---|
| `theme` | title and menus, relaxed | 96 bpm |
| `lounge` | lessons | 104 bpm |
| `pitboss` | tests, tense, minor | 126 bpm |

| Sfx id | When |
|---|---|
| `card` | each card dealt |
| `flip` | hole card revealed |
| `chip` | bet placed, win paid |
| `correct` | right decision or right prompt answer |
| `wrong` | wrong decision or wrong prompt answer |
| `caw` | Vig scolds |
| `strike` | strike pip fills |
| `walked_out` | third strike |
| `book_open` | book opened by a peek |
| `shuffle` | new shoe |
| `win`, `lose`, `push`, `blackjack` | hand settled (one per round, the best result) |
| `lesson_done` | lesson finished |
| `perfect` | perfect test |
| `tick` | last second of a timed tag |
| `ui_move`, `ui_confirm`, `ui_back` | menus (in the scaffold) |

## Bots and balance

`tests/sim/bots.ts`: a bot writes `world.input.choice`.

- `bookBot()`: always the book's play, always the right count.
- `learnerBot(skill)`: a simulated student. For each item it holds a probability of knowing it, starting at `skill.prior`, raised by each exposure and decayed by days away. It peeks when unsure in peek lessons. Skills: `novice`, `typical`, `expert`.
- `pacedBot(ticks)`: the book at a human pace (90 ticks = 1.5 s per answer, no wait skipped), for measuring lesson length.
- `tests/sim/course.ts` plays a student through days of lessons with the real save rules; `npm run test:sim` checks the targets below (`tests/sim/balance.test.ts`).
- `idleBot()`: never chooses. The run must not crash; wrong-decision feedback times out by itself, and an idle player simply never finishes.

Targets the integration ticket checks, over 10 seeds each:

- `bookBot` passes every test with 0 strikes and every lesson ends in the target number of counted hands.
- A 20-hand lesson takes 110 to 190 s of sim time with a bot that answers 1.5 s after each prompt.
- `typical` passes `u1-test` within 3 attempts after doing `u1-open` and `u1-peek` once each, in at least 7 of 10 seeds; `novice` fails the first attempt in at least 5 of 10.
- A `typical` learner doing three lessons a day finishes unit 8's test within 21 simulated days.
- Stacked deals: over a 20-hand unit lesson at least 85% of hands start on a cell of the intended pool.

## Dev moments

URL flags added to the scaffold's: `?lesson=<id>` boots straight into that lesson; `?t=N` starts it with `N` hands already counted (so `?lesson=u1-open&t=19` is one hand from the results); `?day=N` shifts today's day number by `N`. `?sandbox` boots into `floor` with test keys.

Photogenic moments: a wrong-play stamp over a winning hand (`?lesson=u1-test`), the open book with a ringed cell (`?lesson=u3-open`), the Book screen with `?save=all` (all gold), a count check (`?lesson=u10-open`), a split in play (`?lesson=u5-open`).

## Out of scope for the first release

Late surrender; the hit-soft-17 rule set; resplitting; bet sizing; playing deviations by the count; other counting systems; more than one seat; notifications; accounts and sync; a shop or cosmetics; localisation.
