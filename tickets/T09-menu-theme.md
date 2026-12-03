# T09 — Menu theme: felt, panels, buttons, logo
Status: done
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
- [x] Title, pause, settings and results all show the new look with no code changes in `src/scenes/` (check in a browser on port 5109: `/?mute`, then PLAY, then pause)
- [x] The gallery's menus section shows every button state and tone
- [x] build, test, lint pass; committed

## Out of scope
What the menus contain: T19, T20. The in-game action buttons: T13 (it may reuse `drawButton` tones).

## Contracts touched
None. `ButtonOpts` gains optional fields.

## Ports
Dev server `5109` (`npm run dev -- --port 5109`), always with `?mute` on the URL. E2E: `E2E_PORT=5159 npm run e2e`.

## Contract changes
No contract file changed. All additive, all inside Owns:
- `ButtonOpts` gains `tone?: ButtonTone` (`disabled?` was already there; it now dims the whole button to 50% and hides the cursor). `ButtonTone` is exported.
- `drawWindow(r, x, y, w, h, border?)` in `src/gfx/ui.ts` takes an optional border colour.
- New exports from `src/ui/draw.ts`: `BANDS_BRASS`, `BANDS_CREAM`, `BANDS_ALERT`, `ButtonTone`. `src/ui/logo.ts` adds `logoWidth(title?)`, which is **not** re-exported from `src/ui/index.ts` (not mine to edit); import it from `./logo` if needed.
- `drawBar`'s default border is now `BRASS.dark` (was the scaffold's violet `OUTLINE`), matching the art direction's HUD bar frame. `ui_cursor`'s outline is `WOOD.outline`.

## Notes
**API for later tickets** (all from `src/ui`):
- `drawButton(r, item, label, { focused, pressed, disabled, tone, t, value, valueColor, color, bare })`. Tones: `wood` (default), `hit` (cream), `stand` (burgundy), `double` (denim), `split` (brass), `alert`. `hit` and `split` get `INK` unshadowed labels by themselves. The plate fills the item's rect exactly; the cursor sits in the 7 px to the left of it, so leave that margin free. T13 can use this directly for the 112×40 action buttons.
- `drawPanel(r, x, y, w, h, accent?)`: brass border by default; pass a game ramp (`ALERT`, `OKAY`, …) to border it in that ramp's `base`.
- `drawSelectBar` is now the focus frame for `bare` items (brass border on `BURGUNDY.base`); plated buttons don't use it.
- Headings: `drawBigText(..., BANDS_BRASS | BANDS_CREAM | BANDS_ALERT)`, or `rampBands(ramp)` (now `hot, light, base, dark`). The default outline is `INK`.
- `drawBackdrop(r, t)`: felt, speckle, shimmer, and the rail in y 0–5 with brass trim at y 6 and a shadow row at y 7. Full-screen menus should keep content below y 8.
- `logoCanvas()` is about 152×63 for this title (measured off a screenshot; a test pins it to 220 wide at most); `logoLines()` now returns `['BOOK SMART', 'BLACKJACK']` (the last word on its own line, the rest together), derived from `game.config.json`, not hardcoded.

**Decisions where the brief was open**
- The scaffold scenes pass neon values I can't remove (`drawPanel(..., CYAN | PINK | VIOLET)`, `color: PINK.light`, `BANDS_CYAN` / `BANDS_PINK`). `draw.ts` reads those three ramps as "default brass border" and `PINK.light` as `BURGUNDY.hot` (`SCAFFOLD_ACCENTS`, `SCAFFOLD_TEXT`). **T19: delete both once the scenes stop passing them.** `BANDS_GOLD` / `BANDS_CYAN` / `BANDS_PINK` are aliases for brass / cream / a burgundy set.
- Focus draws a brass ring with a dark ring inside it, so it reads on the cream and brass faces as well as on wood.
- "Pressed" keeps the plate still and drops only the label 1 px (the scaffold moved the whole item).
- A row's `value` defaults to gold text. Lit pips are brass studs in sockets of the face ramp's outline.
- `dim()` uses `SHADE`. `UI` keys the brief didn't name: `textDebug` `OKAY.light`, `textPink` `BURGUNDY.hot`, `textCyan` `DENIM.light`, `cursor` `CREAM.light`, `borderShade` `BURGUNDY.outline`, `shadow` `INK`.
- The logo's top line has a 2 px `WOOD.outline` side under it for depth; the spade is drawn from a local 9×9 grid, not T03's sprite, so the logo has no dependency on the art kit.
- The window gradient has 6 bands (was 12): the burgundy range is short and 12 produced duplicate steps.

**Verified**: build, test, lint, and `E2E_PORT=5159 npm run e2e` (6 passed). Looked at screenshots taken with Playwright from the dev server on 5109 (no browser tool): the gallery's Menus section, and the real game's title, settings, reset confirmation and pause; results in the gallery only. No console errors.

**Not verified**: the shimmer's motion (stills only; the drift is 6 px/s by construction). Nothing on a real phone.

**Follow-ups**
- T19: `TitleScene` draws the version in `VOID.haze` (purple) and the pause/results bands and HUD bands are still the scaffold's; the settings menu still has the scaffold's STICK row. All in files outside this ticket.
- The scaffold's neon ramps (`PINK`, `CYAN`, `VOID`, …) are still in `palette.ts` because scenes and other modules import them; remove them when nothing does.
- `src/gfx/font.ts`'s default text shadow is pure `#000000` (not touched: the font stays as it is).
