# Book Smart Blackjack

Slug: `book-smart-blackjack` · Bundle id: `com.comedy302.booksmartblackjack` · Written: 2026-12-03

## The game in one paragraph

Book Smart Blackjack teaches you to play perfect blackjack the way a language app teaches vocabulary. You play hand after hand against Vig, a weary crow in a dealer's vest. Every decision (hit, stand, double, split) is graded against basic strategy, "the book", not against whether the hand won. The course walks the book one section at a time: first with the chart open on the table, then with the chart shut but peekable, then in a closed-book test where three wrong plays get you thrown out. A spaced-repetition scheduler stacks the shoe so the hands you are shaky on keep coming back, today and on later days. When the book is memorized, the course moves on to card counting. Get one wrong late in the course and Vig lets you know about it.

## The user's description

> the new game is a blackjack trainer, with spaced repetition. we are taking the duolingo approqch and a phased approqch to learning basic strategy ("the book") one section at a time and learning to count as well. the core loop is playing hand after hand of blackjack; early on we are able to refer to the book, but later we should be expected to have it memorized, and scolded (like duolingo does) when we get jt wrong

## The core mechanic

**Play the hand; be graded on the decision.** Cards are dealt, and four big buttons sit under the thumb: HIT, STAND, DOUBLE, SPLIT. Buttons that are illegal for the hand are dimmed. The instant a button is pressed the choice is compared with the book. Right: a soft chime, a green tick, the hand plays out. Wrong: a buzzer, the table shakes, Vig delivers a line, and the correct play and the book's row are shown before the hand plays out anyway. The result of the hand (win, lose, push) is shown but never scored. Winning with a wrong play is still wrong, and Vig says so.

Controls (my call): touch or click the buttons; keys `H`, `S`, `D`, `P` (split), `B` to open the book, `Space`/`Enter` for the default "next" action, digits `1`–`5` for count answers. Everything is reachable with one thumb in the bottom 40% of the screen.

A beginner reads the open chart for every hand. An expert plays a twenty-hand lesson in under ninety seconds without looking up, keeps the running count through it, and answers the count check without a pause.

**The table rules are fixed (my call):** six decks, dealer stands on soft 17, double on any two cards, double after split allowed, one split per hand (no resplit), split aces get one card each, blackjack pays 3:2, dealer peeks for blackjack, no surrender. Insurance is offered when the dealer shows an ace and the book's answer is always "no".

**The book** for those rules, as the game teaches it, has 280 cells: 28 rows (hard 8-or-less, 9, 10, 11, 12, 13, 14, 15, 16, 17-or-more; soft 13 to soft 20; pairs of 2s through 10s and aces) by 10 dealer upcards (2 to 10, ace). Each cell is one spaced-repetition item. "Never take insurance" is item 281.

**Spaced repetition.** Every cell has a strength from 0 (new) to 5 (mastered). A correct closed-book answer moves it up one and schedules it further out: later in this lesson, then 1, 3, 7 and 21 days. A wrong answer drops it to 1 and brings it back within the next three to six hands. An answer given with the book open, or after peeking, never raises strength above 1. Vig **stacks the shoe**: the next hand is chosen from the cells that are due, drawn from the cards genuinely left in the shoe, so the count stays honest while the deal is anything but random.

## A run, minute by minute

A run is one **lesson**: about 20 hands, two to three minutes.

- **0:00** Vig names the lesson ("Hard hands: when to stand. Book's open. For now.") and deals.
- **0:05–2:30** Hand after hand. Each takes five to ten seconds: deal, decide (possibly several decisions), dealer plays out fast, result flashes, next. Missed cells come back a few hands later. A progress bar along the top fills per correct decision, the way a language lesson's does.
- **End** The results screen: accuracy, XP earned, cells that moved up, cells that were missed with their correct plays, streak status, and one closing line from Vig.

Three kinds of lesson per unit:

1. **Open book.** The section's chart is on screen and the current cell is ringed. Can't be failed.
2. **Peek.** The book is shut. Tapping it opens it for that hand, but a peeked answer earns no XP and no strength. Can't be failed.
3. **Pit Boss Test.** 25 hands, book locked, three strikes. A third wrong play ends the lesson: Vig has you walked out. Passing awards the unit's chip and unlocks the next unit.

**Daily Review** is always available once unit 1 is passed: closed book, built from whatever is due across every learned unit, ending when each due cell has been answered correctly once (capped at 30 hands). It can't be failed, but every miss is scolded. Finishing any lesson on a calendar day extends the streak.

## What is in the world

- **Vig**, the dealer and mascot: a crow in a burgundy vest and bow tie. He deals, grades and scolds. About 60 lines in four moods: scold (wrong play), cold praise (right play, sparingly), consolation (right play that lost: "Right play, wrong card. That's the game."), and guilt (title screen after missed days: "Two days. The casino didn't take two days off.").
- **The cards**: a standard 52-card deck in pixel art, six decks in a shoe, a discard tray that visibly fills.
- **The book**: the strategy chart, shown as a section during lessons and whole on its own screen, where every cell is tinted by its strength, from bare felt (new) through to gold (mastered).
- **Chips**: one collectible chip per unit, shown on the course path. Play-money bets are flat and cosmetic; there is no bankroll to manage.
- **The count check**: in counting units, a panel that asks "What's the count?" with five numbered answers.

## Structure and progression

Twelve units on a vertical path, each with the three lessons above (counting units differ as noted):

1. **Stand or hit**: hard 12 to 17+ against every upcard.
2. **Doubling down**: hard 8-or-less, 9, 10, 11.
3. **Soft hands I**: soft 13 to 17.
4. **Soft hands II**: soft 18 to 20, plus insurance.
5. **Pairs I**: aces, 8s, 10s, 5s (the always and never splits).
6. **Pairs II**: 2s, 3s, 6s, 7s.
7. **Pairs III**: 4s and 9s.
8. **The whole book**: everything mixed; its test is 40 hands.
9. **Counting I: the tags**: Hi-Lo values. Cards flash one at a time and you tap −1, 0 or +1. 40 cards a lesson, getting faster.
10. **Counting II: running count**: closed-book hands from a fair shoe; a count check after every round at first, then every two to four rounds.
11. **Counting III: true count**: the shoe starts part-way in with a stated count; checks ask for the true count (running count divided by decks left, rounded toward zero), read off the discard tray.
12. **The Floor**: endless free play from a fair shoe with strategy grading and random count checks, tracking the longest run of correct decisions.

From unit 2 on, about a quarter of each lesson's hands are due cells from earlier units.

Carried between sessions: every cell's strength and due date, lesson completions, unit chips, XP, a rank derived from XP (Tourist, Regular, Grinder, Sharp, Counter, Legend), the daily streak and its record, and settings. Menus: title (with Vig's greeting and the streak), a seven-page intro for new players (what basic strategy is, what the book is, how the course teaches it), the course path, the book, stats, settings, pause and results.

Silent help (my call): in a Pit Boss Test, once the player has two strikes, the scheduler quietly leans toward cells they know best for the next few hands. It does not change grading and is never shown.

## Look and sound

A casino table seen from the player's seat, in chunky pixel art at 240 px wide: deep green felt with a brass rail, Vig and the shoe along the top, the dealer's cards under him, the player's cards in the middle, the buttons at the bottom. Cards are cream with crisp red and black pips, about 24×34 px, readable at a glance. Palette: felt green, burgundy, brass gold, cream, with a hot red reserved for mistakes. The mood is a quiet late-night card room, drawn warmly, never glitzy. Feedback is physical: cards flick and slide, chips clack, the table jolts on a mistake, a red WRONG PLAY stamp thuds on.

Music: a slow lounge-jazz chiptune loop, walking bass and brushed-noise drums near 96 bpm, with a tenser variation for Pit Boss Tests. Effects: card flick, chip clink, a warm two-note chime for correct, a flat buzzer and a crow's caw for wrong, a rising run for a passed test.

## Showpiece moments

1. **"You won. You were still wrong."** The player stands on 16 against a 10, the dealer busts, chips slide over, and Vig slams a wing on the felt as the red WRONG PLAY stamp lands on top of the win.
2. **The book turning gold.** The full chart screen with cells flipping from felt to gold in a wave as a unit is mastered.
3. **Walked out.** Third strike in a Pit Boss Test: the lights drop to a single spot, Vig points at the door.
4. **A perfect test.** 25 of 25, chips cascade down the screen and Vig, grudgingly, tips his head.

## First release

In 1.0: all twelve units, the 281-item scheduler, Daily Review, the book screen, streak, XP and ranks, Vig's lines, music and effects, offline play, and saves in local storage. The web build is the whole game.

Left for later: late surrender, the dealer-hits-soft-17 rule set, resplitting, bet sizing by the count, playing deviations by the count, other counting systems, multiple seats at the table, reminders by notification, and accounts or sync.

## Business

Free, with no ads, no accounts and no tracking. Later packs (count deviations, other rule sets) are the candidates for paid content. Only play money appears; nothing can be bought or won. The stores will still classify it as simulated gambling, which affects the age rating at stage 7.

## Calls I made

- Name "Book Smart Blackjack", slug `book-smart-blackjack`.
- The mascot is Vig, an original crow dealer, and he does the scolding.
- Rule set: six decks, dealer stands on soft 17, double after split, no surrender, no resplit, 3:2 blackjack.
- Decisions are graded against the book; hand results and money are never scored. Bets are flat and cosmetic.
- The book is cut into 280 cells plus insurance, each one a spaced-repetition item with strength 0 to 5 and intervals of same lesson, 1, 3, 7 and 21 days.
- The shoe is stacked toward due cells, using only cards really left in it, so counting stays valid.
- Three lesson kinds per unit: open book, peek (no credit for peeked answers), and a three-strike closed-book Pit Boss Test.
- Twelve units in the order listed; eight for strategy, three for counting, one endless.
- Counting is Hi-Lo; count answers are picked from five choices; true count rounds toward zero.
- A lesson is about 20 hands; tests are 25 (40 for the whole book); Daily Review is capped at 30.
- Scolding lives in the game (wrong plays, and a guilt line after missed days). No notifications in 1.0.
- Silent help after two strikes in a test.
- Streak counts calendar days with a finished lesson; no streak freezes or hearts that refill on a timer.
- Meta progress is XP, ranks, unit chips and the gold book; there is no shop.
- The web build is the full game, and everything in 1.0 is free.
