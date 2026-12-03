# Notes for wave 2

Wave 1 is merged. This is how its APIs actually landed. Each ticket's own Notes section (`tickets/T01`…`T09`) has the detail; read the ones your ticket depends on.

## What exists now

- **`src/game/cards`** (T01): `buildShoe`, `shuffle`, `pullRank`, `pullValue`, `pullNot`, `ranksLeft`, `countOf`; `newHand`, `legalActions(hand, handCount, out)`, `canDouble`, `canSplit`, `isFinished(hand)`, `dealerShouldDraw`, `isBlackjack`, `dealerHasBlackjack`, `totalText(cards, blackjack?)`; `settleHand`, `bestResult`.
  - Nothing in it writes `hand.done` or `hand.result`: the table does. Set `hand.done = isFinished(hand)` after each card instead of restating the rules.
  - A split ace is a `fromSplit` hand whose **first** card is an ace: keep the original card at index 0 when splitting.
  - The pull functions swap within the shoe and never look before `pos`. Stack from `shoePos` forward, in deal order.
  - A hand with one card (a split hand waiting for its second) has only hit and stand legal: deal the second card before asking for a decision.
- **`src/game/srs`** (T02): `applyGrade`, `isDue`, `countDue`, `lessonPool`, `reviewPool`, `reviewSpec`, `drawItem`, `Requeue`, `ranksForItem`, `masteredCount`, `strengthHistogram`. Wave 2 does not need it.
- **`src/gfx/cards.ts`** (T03): `CARD_W` 24, `CARD_H` 34, `drawCard(r, card, x, y, { faceUp?, squash?, alpha? })`, `drawCardBack`, `isRed`. The flip is `squash` 0 → 1 face down, swap `faceUp` at 1, back to 0. No allocation per call.
- **Sprites** (T03, T04): every id in `docs/art-direction.md` exists. Extra: `rk_big_11`…`rk_big_13`. `table_tray`'s inside is transparent at x 2–17, y 3–25 (draw the discard stack there). `chip_uN` frame 0 is earned, frame 1 grey. The renderer has no scale option: a scaled sprite needs `drawSpriteScaled` in `src/ui/draw.ts` (or your own `ctx.drawImage` on a cached canvas).
- **Vig** (T04): `vig_*` sprites are 40×48, `anchor: 'bottom'`; his head faces screen right; the last pixel row has no outline, so the counter rail must meet or cover it. `src/content/vig.ts`: `VIG_LINES`, `OPEN_LINES` (by `OpenKind`), `GUILT_LINES`, `ACTION_PAST`, `ACTION_VERB`, `fillLine`, `wrapLine`, `VIG_LINE_WIDTH` 29, `VIG_MAX_ROWS` 4. Pass `{up}` as `2`…`10` or `ACE`. For an insurance mistake pass `{hand}` = `INSURANCE` only to lines that read well with it, or pick a scold line without placeholders. Suggested frame times are in T04's Notes.
- **Sounds** (T05), ids: `card`, `flip`, `chip`, `shuffle`, `book_open`, `tick`, `correct`, `wrong`, `caw`, `strike`, `walked_out`, `win`, `blackjack`, `lose`, `push`, `lesson_done`, `perfect`, `ui_move`, `ui_confirm`, `ui_back`. `card` starts at most once per 40 ms. An event's `pitch` only moves tonal sounds (`chip`, `correct`), not noise ones.
- **Songs** (T06): `theme`, `lounge`, `pitboss`.
- **Save** (T07): v2. `recordLesson`, `lessonState`, `nextLesson`, `chipsEarned`, `daysMissed`, `currentStreak`, `accuracy`, `checkAccuracy`; debug saves `fresh`, `mid`, `all`. Wave 2 does not need it.
- **Chart** (T08): `drawChart(r, x, y, opts)`, `chartSize`, `cellRect`, `windowRows`, `CHART_CELL_W` 18, `CHART_CELL_H` 11, `CHART_LABEL_W` 34, `CHART_HEADER_H` 8. At the defaults it is 223 px wide; height is `8 + rows × (cellH + 1) − 1` (6 rows: 79 px, which just fits the 80 px book zone). The ring sticks out 1 px past the box. The chart paints no background. **`windowRows` allocates:** call it when the cell changes, not every frame.
- **Menu theme** (T09): `drawButton(r, item, text, { tone })` with tones `wood`, `hit`, `stand`, `double`, `split`, `alert`; `drawPanel`; `drawBackdrop`. It is built for menu items; in-run widgets may draw with `r.rect` and `r.text` directly.

## Decisions for this wave

- **Gallery sections** go in `tools/sections/<name>.ts` and call `registerGallerySection()`; the folder is globbed, so no shared file changes.
- **Nothing in wave 2 edits `src/game/modules.ts`, `src/sim/types.ts` or `src/engine/events.ts`** unless the ticket says so. If you need a field, add it additively and list it.
- **Dev servers and e2e:** `npm run e2e` will not start while a dev server is running in the same worktree. Stop yours first.
- **Looking at your work:** no interactive browser tool is needed. Take a Playwright screenshot of the gallery or the game and read the image:
  ```js
  import { chromium } from '/Users/kaiser/git/book-smart-blackjack/node_modules/@playwright/test/index.mjs';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  await p.goto('http://localhost:51NN/tools/gallery.html?mute'); await p.waitForTimeout(1000);
  await p.locator('h2', { hasText: 'Your section' }).first().scrollIntoViewIfNeeded();
  await p.screenshot({ path: '/absolute/path/in/your/scratch/dir.png' }); await b.close();
  ```
  Say in Notes that this is how you looked.
- **The director is still a stub** during this wave: in the running game no cards are dealt. Prove your module with fixtures (`src/sim/fixtures.ts` → `setTable`), tests and the gallery.
- The `node_modules` symlink in a worktree is now ignored by git.
