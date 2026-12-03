# Book Smart Blackjack

Book Smart Blackjack teaches you to play perfect blackjack the way a language app teaches vocabulary. You play hand after hand against Vig, a weary crow in a dealer's vest. Every decision (hit, stand, double, split) is graded against basic strategy, "the book", and not against whether the hand won. The course walks the book one section at a time: first with the chart open on the table, then with the chart shut but peekable, then in a closed-book Pit Boss Test where three wrong plays get you walked out.

A spaced-repetition scheduler stacks the shoe so the hands you are shaky on keep coming back, today and on later days, using only cards really left in the shoe. When the book is memorized, the course moves on to card counting: the Hi-Lo tags, the running count, the true count, and then the Floor, endless free play with every decision still graded. It is free, with no ads, no accounts and no tracking, and it only ever deals play money.

**Play it:** https://kaiserleib.github.io/book-smart-blackjack/

It is a web game first (it installs as a PWA and plays offline) and is wrapped for iOS and Android with Capacitor. All the art is pixel maps written in code, and the music and sound are synthesised at run time: the repository has no image or audio files.

## Run it

Needs Node 22.12 or newer.

```
npm ci
npm run dev        # http://localhost:5173, also reachable from a phone on the same network
```

The checks:

```
npm run build      # type-check and build to dist/
npm run test       # unit and headless simulation tests (Vitest)
npm run test:sim   # the balance targets, played by bots
npm run lint       # eslint + prettier --check
npm run e2e        # Playwright smoke test (not while a dev server is running here)
node tools/pwa/offline-check.mjs   # after a build: serves dist/ from a sub-path, reloads it offline
```

Dev pages: `/tools/gallery.html` (palettes, fonts, sprites, the cards, Vig, the chart, the app icon) and `/tools/audio.html` (sound effects and songs).

## Controls

| | Play | Book | Next | Count answers | Pause |
|---|---|---|---|---|---|
| Touch / mouse | The HIT, STAND, DOUBLE and SPLIT buttons | Tap the book | Tap | The five numbered buttons | Pause button |
| Keys | `H` `S` `D` `P` | `B` | `Space` / `Enter` | `1` to `5` | `Esc` |

## URL flags

These work on the dev server (`npm run dev`), not in the published build, except `?seed`. Combine them with `&`.

| Flag | What it does |
|---|---|
| `?lesson=ID` | Boot straight into a lesson: `u1-open`, `u1-peek`, `u1-test` … `u11-test`, `review`, `floor` (ids in `src/content/course.ts`) |
| `?t=N` | Start that lesson with `N` hands already counted: `?lesson=u1-open&t=19` is one hand from the results |
| `?save=fresh` / `mid` / `all` | A throwaway in-memory save: a new player, one partway through unit 4 with a review waiting, or one who has everything. The stored save is untouched |
| `?day=N` | Shift today by `N` days, to see streaks break and reviews come due |
| `?seed=XXXX` | Seed the shoe (works in the published build too) |
| `?mute`, `?debug` | Start muted; show the perf readout |

The rest, and the `window.__game` hooks the tests and tools drive the game with, are in `docs/tech-stack.md` → "Dev hooks".

## Where things are

- `docs/design.md`: the game: rules, the book, the scheduler, the course, the numbers.
- `docs/tech-stack.md`: architecture, contracts, dev flags and hooks.
- `docs/art-direction.md`: the pixel art rules, the palette, every sprite.
- `docs/mobile.md`: the PWA, Capacitor and store release.
- `docs/brief.md`: the one-page brief the game was built from.
- `tickets/`: the tickets that built it, each with notes on what was done and what was not verified.
- `src/content/book.ts`: the strategy chart itself. It is the only place a chart answer is written down.
- `game.config.json`: the game's name and ids.

Pushing to `main` deploys the web build to GitHub Pages (`.github/workflows/pages.yml`).
