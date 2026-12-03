# T22 — PWA, icon, README and deploy check
Status: done
Wave: 5 · Depends on: T21 · Blocks: —

## Goal
The web build is ready to be public: the real app icon, a manifest and service worker that match the game, a privacy page that is true, a README that describes the game, a first store listing draft, and a build that works from a sub-path.

## Owns
`tools/pwa/**`, `public/**`, `index.html`, `README.md`, `store/listing.md`, `tests/pwa.test.ts`, `.github/workflows/pages.yml`, `game.config.json` (only if a value is wrong)

Everything else is read-only. This ticket's file (`tickets/T22-pwa-deploy.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/art-direction.md` → App icon. `docs/brief.md` (what the game is, for the README and listing; the Business section). `tools/pwa/icons.ts` (`renderScene` holds a stand-in), `tools/pwa/plugin.ts`, `tools/pwa/sw.js`, `tests/pwa.test.ts`, `public/manifest.webmanifest`, `public/privacy.html`, `store/listing.md`, `README.md`, `.github/workflows/pages.yml`, `vite.config.ts`. `../captain-blastroid/README.md`, `../captain-blastroid/store/listing.md` and `../captain-blastroid/public/privacy.html` as finished examples from the same publisher.

## Requirements
1. `renderScene()`: the icon in the art direction: an ace of spades and a jack fanned on felt, Vig's head and brow peering over them, the brass rail along the top. Compose it from the real sprites (`card_face`, `rk_*`, `suit_*`, `vig_idle`) with `blit`; it must read at 48 px. Keep the maskable variant inside the 80% safe zone with felt running to the edges.
2. The manifest: name, short name (12 characters or fewer: `Book Smart`), description, colours (`#082818`), portrait, the icon set the plugin emits. `index.html`: title, description and theme colour agree with it. `tests/pwa.test.ts` must pass and should assert the short name's length.
3. The service worker precaches what the build emits and serves the game offline: verify by building, serving `dist/` from a sub-path (`npx vite preview --port 5122 --base /book-smart-blackjack/` or copy `dist/` under a folder and serve its parent), loading once, then reloading with the network off (in Playwright: `context.setOffline(true)`). Write this as a small script or e2e-style test if one doesn't exist, or do it by hand and say exactly what you did.
4. `public/privacy.html`: true for this game: no accounts, no ads, no tracking, progress stored only on the device, play money only and nothing can be bought or won; the contact address already in the file stays as it is.
5. `README.md`: what the game is (two paragraphs from the brief), how to run it (`npm ci`, `npm run dev`, the checks), the URL flags worth knowing (`?lesson=`, `?t=`, `?save=`, `?day=`), where the design lives, the live URL `https://kaiserleib.github.io/book-smart-blackjack/`. No private values: no Apple team id, nothing from `.env` files.
6. `store/listing.md`: a first draft: name, subtitle (30 characters), promotional text, description, keywords, category (Education or Card games: recommend one), the age-rating note that simulated gambling raises the rating on both stores, and what is free. Mark it DRAFT: the user edits it at stage 7.
7. `.github/workflows/pages.yml`: confirm it installs with `npm ci`, runs lint, test and build, and deploys `dist/`; confirm the Node version it uses satisfies `package.json` → `engines`. Don't add a web-demo variable: the web build is the whole game.

## Tests
`tests/pwa.test.ts` passing with the new icon and manifest; the icon render has the expected size and is not a flat colour (a pixel-variety assertion).

## Acceptance criteria
- [x] The icon is visible in the gallery or a tools page and you have looked at it at 48 px and 192 px
- [x] The built game loads and plays from a sub-path, and reloads offline
- [x] `git ls-files | grep -i -E "env|key|secret|jks|p8"` shows nothing sensitive, and the README has no private values
- [x] build, test, lint pass; committed

## Out of scope
Pushing and turning on Pages: the coordinator, at stage 5. Native shells and store uploads: stage 7.

## Contracts touched
None.

## Ports
Dev server `5122` (`npm run dev -- --port 5122`), always with `?mute` on the URL. E2E: `E2E_PORT=5172 npm run e2e`.

## Contract changes
No contract file changed. Outside **Owns**:

- **`game.config.json`: `appleTeamId` removed** (the repository is going public and the team id is a private value). `tools/release/ios.sh` now requires `APPLE_TEAM_ID` in the environment, beside `ASC_KEY_ID` and `ASC_ISSUER_ID` in the gitignored `.env.local`; `docs/mobile.md` says so in its three mentions. Nothing else read the field.
- `icon_life` deleted, as WAVE5-NOTES allows: `src/art/icons.sprites.ts` (and its now-unused `PINK` import), its row in `docs/art-direction.md`, its entries in `tools/sections/cards.ts` and `src/gfx/cards.test.ts`.
- New file `tools/sections/appicon.ts`: the gallery's "App icon" section.

## Notes

### What was built
- **The icon** (`tools/pwa/icons.ts` → `renderScene`): the brass rail across the top, a two-step pool of lighter felt, `vig_idle` frame 0 behind the cards from the bow tie down, and an ace of spades and a jack of hearts composed from `card_face`, `rk_1`, `rk_11`, `rk_big_11`, `suit_s`, `suit_h`, `suit_big_s`, laid out as `src/gfx/cards.ts` does. Each card is turned 8° about its bottom-centre by a nearest-neighbour `blitTurned` (hard pixels, no blending), with a 1 px drop shadow. Exports `ICON_FELT_AT` and `ICON_ART_AT` (scene pixels the tests sample).
- **Maskable:** the same scene inset 8 art pixels a side; the rail runs edge to edge through the margin and everything else in the margin is the theme colour, so all four corners are `#082818`.
- **Manifest and page:** short name `Book Smart`, a real description (the same sentence as `index.html`'s new `<meta name="description">`), categories `education`, `games`; `apple-mobile-web-app-title` is the short name.
- **`tools/pwa/offline-check.mjs`** (`node tools/pwa/offline-check.mjs [--shots dir]`, after a build; `PORT` defaults to 5122): copies `dist/` under a temp folder named for the slug, serves the parent, and in headless Chromium checks: the game draws from `/book-smart-blackjack/`; no request leaves the sub-path; the service worker's scope is the sub-path and there is one cache; all 12 precached files exist in `dist/` and are in the cache; every asset `index.html` links is precached; with `context.setOffline(true)` a reload and a `?seed=` navigation both draw and reach the server with nothing but the browser's own `sw.js` update check; the manifest and icon are served offline; then Enter, Enter, `S` by keyboard changes the screen each time; no console error, warning, failed request or 4xx. It is not part of `npm run test` or the Pages workflow (it needs a build and a browser).
- **`public/privacy.html`:** says what is stored (lessons, strength per play, XP, streak, settings), has a "Play money only" section in place of the scaffold's "Purchases", says the web version keeps a copy of its own files for offline use, and is in the game's colours. The contact line is untouched.
- **`README.md`**, **`store/listing.md`** (DRAFT), **`tests/pwa.test.ts`** (short-name length, description agreement, pixel variety at 64 and 48 px, the palette colours that must appear, maskable corners and rail, no `appleTeamId` key and no address in the README, listing, config or page).

### Decisions
- **Jack of hearts.** The art direction says "a jack"; red ink is what makes the pair read as two cards at 48 px.
- **Everything at 1 art pixel per sprite pixel.** Cards at 2× would not fit beside each other with Vig above them. At 48 px the A, the spade, the red J, the crow and the rail are all distinguishable; the small corner rank of the jack is not.
- **The cards are turned, not just offset.** Turning 9-px glyphs by 8° wobbles them a little (visible at 512 px); stepped offsets looked like a stack, not a fan.
- **Vig stands in front of the rail** in the icon (in the game he is behind it): the art direction puts the rail "along the top".
- **Category recommendation: Education**, with Games → Card as the App Store secondary. Reasons are in the listing.
- **Age rating:** the listing says to declare simulated gambling as frequent and to expect an adults-or-older-teens rating; I did not quote a number because both stores' scales are set by the questionnaire at the time.
- **The description says "eight units"** for strategy and describes counting and the Floor separately (twelve in all).
- **Pages workflow unchanged.** It runs `npm ci`, lint, test, build and uploads `dist/`; `node-version: 22` resolves to the newest 22.x, which satisfies `engines` (`>=22.12`). No web-demo variable.
- **The team id came out of `game.config.json`** rather than being left for the coordinator, because the instruction for this ticket was that no tracked file may hold it.

### Verified
- `npm run build`, `npm run test` (865 passed, 9 skipped), `npm run lint`, `E2E_PORT=5172 npm run e2e` (10 passed).
- `node tools/pwa/offline-check.mjs`: every check passes. I read its screenshots: the title offline, and the first lesson offline after standing on 14 (dealer bust, WIN, the chart with the row shown).
- The icon: read as PNGs at 512 px (square and maskable), and in the gallery's "App icon" section by a Playwright screenshot of the dev server on 5122 (`?mute`): 32, 48, 96 and 192 px square, maskable whole and under a circular mask. The 48 px one was also read enlarged.
- `git ls-files | grep -i -E "env|key|secret|jks|p8"` lists only `src/input/keyboard.ts`, `src/input/keyboard.test.ts` and `src/ui/keys.ts` (key handling, nothing sensitive). `git grep` for the team id finds nothing; the only address in the tree is the contact line in `public/privacy.html`.

### Not verified
- **Git history still holds the team id**: it was in `game.config.json` from the first commit (`b7a106c`). Removing it from the tree does not remove it from history. See follow-ups.
- Nothing was installed as a PWA and nothing ran on a phone or in Safari; offline was checked in headless Chromium only, against a local static server, not GitHub Pages.
- `tools/release/ios.sh` was edited but not run (no iOS project yet).
- The native launcher icons and splashes (`CAP_ASSETS=1`) were not regenerated or looked at: there is no `ios/` or `android/` folder.
- The Pages workflow was read, not run. I did not check that the action versions it pins exist.
- The store rules in the listing (categories, how each store rates simulated gambling) are from general knowledge, not checked against the stores' current pages.

### Follow-ups
- **Coordinator, before the repository is public:** decide what to do about the team id in history (rewrite the history of the unpushed repository, or accept it: a team id is also readable from any shipped app's signature). Until then `git log -S` finds it.
- **Coordinator:** `CLAUDE.md`, `tickets/README.md` and `tickets/WAVE2-NOTES.md` contain this machine's home-directory paths (the Node path). Not secret, but they name the local user; outside this ticket's files.
- **Stage 7:** put `APPLE_TEAM_ID=…` in `.env.local` (the value is in the factory's `publisher.local.json`). `tools/release/asc-listing.mjs` still sets Games → Action / Casual and `gamblingSimulated: 'NONE'`: both are wrong for this game. Its screenshot shot list is still the placeholder.
- **Factory:** the template writes the team id into the tracked `game.config.json` when stamping; the next game will have the same problem.
- The icon's maskable variant shows a dark band above the rail. If it looks odd on an Android launcher, a wall colour above the rail is a one-line change in `renderScene`.
- `package.json` is still version `0.1.0`, which the title screen shows.
