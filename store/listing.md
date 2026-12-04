# Store listing: Book Smart Blackjack

> Ready to enter, pending the user's confirmation of the bundle id and price. Limits are in brackets. `tools/release/asc-listing.mjs` reads the `##` sections by title (Subtitle, Promotional text, Keywords, Description, What's new, Review notes), so keep those headings.

| | |
|---|---|
| Publisher | 302 Comedy LLC |
| Bundle id / application id | `com.comedy302.booksmartblackjack` (permanent after the first upload: the user confirms it before that) |
| Price | Free. No in-app purchases in 1.0: every unit, Daily Review and the Floor are free. |
| Category | **Education** as the primary category on both stores, with Games → Card as the App Store secondary. See "Category" below. |
| Privacy policy URL | `https://kaiserleib.github.io/book-smart-blackjack/privacy.html` |
| Data collected | None. App Privacy: "Data Not Collected". Play Data safety: no data collected, no data shared. |
| Ads | No |
| Devices | iPhone and iPad (universal; iPad rotates freely and letterboxes); Android phones, portrait |

## Name [30]
Book Smart Blackjack

## Subtitle (App Store) [30]
Learn blackjack by the book

## Short description (Play) [80]
Learn perfect blackjack one lesson at a time. A crow grades every play.

## Promotional text (App Store) [170]
Learn basic strategy the way you'd learn a language: short daily lessons, hands you miss come back, and a crow dealer who lets you know. Free, no ads, play money only.

## Keywords (App Store) [100]
blackjack,basic strategy,card counting,trainer,21,hi-lo,casino,cards,learn,practice,drill,offline

## Description [4000]
Book Smart Blackjack teaches you to play every hand of blackjack correctly, the way a language app teaches vocabulary. You play hand after hand against Vig, a weary crow in a dealer's vest, and every decision is graded against basic strategy: the book.

GRADED ON THE PLAY, NOT THE RESULT
Hit, stand, double or split. The moment you choose, the game checks the book. Get it right and the hand plays on. Get it wrong and Vig tells you so, then shows you the right play and the row of the chart it comes from. Winning with a wrong play is still wrong.

THE BOOK, ONE SECTION AT A TIME
Eight units take you from "stand or hit" through doubling, soft hands and every pair to the whole chart. Each unit has three lessons: one with the chart open on the table, one with the chart shut but there if you peek, and a Pit Boss Test with the book locked. Three wrong plays in a test and you are walked out.

THE HANDS YOU MISS COME BACK
Every cell of the chart is tracked. A hand you get wrong returns a few hands later, then tomorrow, then in three days, a week and three weeks, until you know it cold. Daily Review deals whatever is due. Watch the chart turn gold as you master it.

THEN LEARN TO COUNT
Once the book is memorized, the course moves on to card counting with Hi-Lo: the card values, keeping a running count through real hands, and turning it into a true count from the discard tray. Then take it all to the Floor: endless free play with every decision still graded.

A TRAINER, NOT A CASINO
- Play money only. Nothing can be bought, and nothing can be won.
- No ads. No accounts. No tracking.
- Plays offline.
- Portrait, one thumb, two or three minutes a lesson.
- A daily streak, ranks from Tourist to Legend, and a chip for every unit passed.
- Pixel art and a late-night lounge soundtrack, all made in code.

The rules taught: six decks, dealer stands on soft 17, double on any two cards, double after split, blackjack pays 3 to 2, no surrender.

## What's new
First release.

## Review notes (App Store)
Purpose and audience: Book Smart Blackjack is a single-player educational trainer for adults who want to learn blackjack basic strategy and card counting. It grades the player's decisions against the standard strategy chart. It is not a casino game: there is no real-money gambling, no betting of anything with value, no purchasable currency and no prizes. The chips shown on the table are cosmetic and there is no balance.

Access: No account, login or setup. Launch the app and tap PLAY, then the first lesson. Tap HIT, STAND, DOUBLE or SPLIT for each hand; the open chart on screen shows the correct play.

Purchases: none. The app sells nothing and has no in-app purchases.

External services: none. The app makes no network requests. There are no analytics or third-party SDKs. The only link out is Settings → PRIVACY POLICY, which opens our policy page in the browser.

Regions: the app works the same in every region.

Regulated or third-party material: none. All art, music and sound are original and generated in code.

## Category
Recommendation: **Education**. The app is a course with lessons, tests and spaced repetition, and it sits better beside study apps than beside casino apps, where the neighbours are slot machines selling chips. On the App Store, set Education as primary and Games → Card as secondary so it still appears to people browsing card games. On Play an app is either an app or a game: list it as an app under Education. The alternative is Games → Card (App Store) / Card (Play): more browsing traffic, but against casino titles with large ad budgets, and it invites review as a casino app.

`tools/release/asc-listing.mjs` sets Education, then Games → Card.

## Age rating answers
**Simulated gambling raises the age rating on both stores, whatever the category and even though only play money appears.** Answer the questionnaires truthfully: simulated gambling is present and is the whole app (App Store: simulated gambling, frequent or intense; Play's IARC questionnaire: simulated gambling yes, real-money gambling no, no purchasable chips, no cash-out). Expect an adults-or-older-teens rating from Apple and a teen-or-higher rating through IARC; the exact label depends on the region and on the questionnaires as they stand at stage 7. Some storefronts restrict simulated-gambling apps: check availability once the rating is set. Everything else is "none": no violence, no user-generated content, no web access, no real gambling, no contests.

`tools/release/asc-listing.mjs` declares `gamblingSimulated: 'FREQUENT_OR_INTENSE'` and everything else none. Check the questionnaire in App Store Connect after running it: Apple changes its fields.

## Screenshots
`node tools/release/screenshots.mjs` (against `npx vite --port 5141`) writes `store/screenshots/ios` (1290×2796, the 6.9" slot), `store/screenshots/ipad` (2048×2732) and `store/screenshots/android` (1080×1920). Six moments, in store order:

1. `1-open-book`: a soft 17 against a 6 with the chart open and the cell ringed.
2. `2-wrong-play`: the WRONG PLAY stamp, Vig's reaction and "THE BOOK SAYS HIT".
3. `3-the-book`: the heat map part-way through the course.
4. `4-count`: a running-count check.
5. `5-course`: the course, three units passed.
6. `6-title`: the title screen.

## Play feature graphic (1024×500)
`node tools/release/feature-graphic.mjs` composes `store/screenshots/feature-graphic.png` from the Android screenshots: the logo on felt beside the open-book and wrong-play shots.
