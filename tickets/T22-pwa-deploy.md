# T22 — PWA, icon, README and deploy check
Status: todo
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
- [ ] The icon is visible in the gallery or a tools page and you have looked at it at 48 px and 192 px
- [ ] The built game loads and plays from a sub-path, and reloads offline
- [ ] `git ls-files | grep -i -E "env|key|secret|jks|p8"` shows nothing sensitive, and the README has no private values
- [ ] build, test, lint pass; committed

## Out of scope
Pushing and turning on Pages: the coordinator, at stage 5. Native shells and store uploads: stage 7.

## Contracts touched
None.

## Ports
Dev server `5122` (`npm run dev -- --port 5122`), always with `?mute` on the URL. E2E: `E2E_PORT=5172 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
