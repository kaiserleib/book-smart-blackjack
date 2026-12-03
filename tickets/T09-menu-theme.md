# T09 — Menu theme: felt, panels, buttons, logo
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T19, T20

## Goal
The scaffold's neon menu look becomes the card room: a felt backdrop, burgundy-and-brass panels, wooden buttons and the game's logo. Every existing menu picks it up without being touched.

## Owns
`src/ui/draw.ts`, `src/ui/logo.ts`, `src/gfx/ui.ts`, `src/gfx/palette.ts` (only the `UI` ramp block), `src/ui/ui.test.ts` (only assertions about colours or the logo), `tools/sections/menus.ts`

Everything else is read-only. This ticket's file (`tickets/T09-menu-theme.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/art-direction.md` → UI, Backgrounds (menus), Typography, Palette. `src/ui/draw.ts` (every exported function keeps its name and signature: scenes call them), `src/ui/logo.ts`, `src/gfx/ui.ts`, `src/scenes/TitleScene.ts`, `PauseOverlay.ts`, `SettingsOverlay.ts`, `ResultsOverlay.ts` (callers: read, don't edit). The UI font in `src/gfx/font.ts` stays exactly as it is.

## Requirements
1. Re-point the `UI` ramp in `src/gfx/palette.ts` at the game's ramps (window `BURGUNDY.dark` → `BURGUNDY.outline`, border `BRASS.base`, outer border `BURGUNDY.outline`, text `CREAM.light`, dim text `CREAM.dark`, gold text `BRASS.light`, select `BRASS.light`, bars `FELT.outline` / `BRASS.base` / `BRASS.hot`, warn `ALERT.base`). Keep every key the ramp has now (other code reads them).
2. `drawBackdrop(r, t)`: `FELT.dark` fill, seeded felt speckle, a slow diagonal shimmer (a band of `FELT.base` 1 px dashes drifting about 6 px/s), and a 6 px `WOOD` rail with `BRASS` trim along the top edge. Seeded from a presentation rng at module load; no per-frame allocation.
3. `drawPanel`, `drawButton`, `drawSelectBar`, `drawPipRow`: per the art direction's UI section. Buttons: `WOOD.base` face, `WOOD.light` top edge, `WOOD.dark` 2 px bottom edge, `CREAM.light` label; focused: `BRASS.light` 1 px border and the cursor; pressed: face one step darker and the label 1 px lower. Add an optional `disabled?: boolean` to `ButtonOpts` (50% dim, no cursor) and `tone?: 'wood' | 'hit' | 'stand' | 'double' | 'split' | 'alert'` that swaps the face ramp (`ACTION_RAMPS`, `ALERT`), with `INK` unshadowed text on the cream and brass tones.
4. Replace the `BANDS_*` constants' colours with brass, cream and burgundy bands (keep the names exported; add `BANDS_BRASS`, `BANDS_CREAM`, `BANDS_ALERT`).
5. `src/ui/logo.ts`: `BOOK SMART` in big banded brass letters, `BLACKJACK` under it in cream at a smaller scale, a small spade between the lines. Keep `drawLogo(r, cx, y)`, `logoCanvas`, `logoLines`, `LOGO_SCALE` exported with their current signatures, and keep it within 220 px wide.
6. `tools/sections/menus.ts`: update it to show the backdrop, a panel, buttons in every state and tone, and the logo.

## Tests
Keep `src/ui/ui.test.ts` passing, changing only assertions that pinned old colours or the placeholder logo's line breaks. Add: the `UI` ramp still has every key it had; `drawButton` with each tone doesn't throw on a fake renderer.

## Acceptance criteria
- [ ] Title, pause, settings and results all show the new look with no code changes in `src/scenes/` (check in a browser on port 5109: `/?mute`, then PLAY, then pause)
- [ ] The gallery's menus section shows every button state and tone
- [ ] build, test, lint pass; committed

## Out of scope
What the menus contain: T19, T20. The in-game action buttons: T13 (it may reuse `drawButton` tones).

## Contracts touched
None. `ButtonOpts` gains optional fields.

## Ports
Dev server `5109` (`npm run dev -- --port 5109`), always with `?mute` on the URL. E2E: `E2E_PORT=5159 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
