# T13 — Controls: the buttons
Status: done
Wave: 2 · Depends on: T03, T09 · Blocks: T19, T21, T23

## Goal
The bottom of the screen: four big action buttons, the count check's answers, the tag buttons and the insurance offer, drawn and hit-tested. This is the one thumb.

## Owns
`src/game/controls/**`, `tools/sections/controls.ts`

Everything else is read-only. This ticket's file (`tickets/T13-controls.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Controls" (the mapping table), "What is on the table" (the Controls and Book rows: exact rects), "Feedback" (the right button pulses). `docs/art-direction.md` → Rules 6 and 7, Sprite sizes (action button), UI. `docs/tech-stack.md` → `Intent`. `src/game/controls/index.ts` (the stub: keep `choiceAt(w, x, y)` and `choiceForKey(code)`; the key map is already final), `src/scenes/GameScene.ts` (the caller: it passes playfield coordinates on pointer down), `src/sim/types.ts` (`Table.legal`, `Table.last`, `Prompt`), `src/ui/draw.ts` (T09: `drawButton` and its `tone` option, if it suits; these buttons are not menu items, so drawing them directly with `r.rect` and `r.text` is fine), `src/gfx/palette.ts` (`ACTION_RAMPS`), `src/sim/fixtures.ts`. `tickets/WAVE2-NOTES.md`.

## Requirements
1. `choiceAt(w, x, y)` decides by what is on screen, in this order: y < 16 → null (the HUD's row). A prompt open and unanswered → the option button under the point (`opt0`…), else null. `table.phase === 'insurance'` → `insure` / `noInsure` under the point, else null. `table.phase === 'player'` → the action under the point if it is legal; an illegal button or the gaps between buttons → null. Inside the book zone (y 226–306) → `book`. Anything else → `next`.
2. Export the rects: `ACTION_RECTS: Record<Action, Rect>`, `optionRect(i, n)`, `INSURANCE_RECTS`, `BOOK_ZONE`, all in playfield px, exactly as in the design's Controls row.
3. `controlsModule` layer `controls` (z 65). Action buttons: face in the action's ramp (`ACTION_RAMPS`), label `HIT`, `STAND`, `DOUBLE`, `SPLIT` in the `ui` font (ink on cream and brass, cream on burgundy and denim), 2 px darker bottom edge. Not legal, or not the `player` phase: drawn at 35% over the felt with no edge. For 0.12 s after a press the button is drawn pressed (1 px down, one step darker): remember the press in a `WeakMap<World, …>` from inside `choiceAt`.
4. During `feedback` after a wrong decision (`!table.last.right`): the correct action's button pulses (its border flashing `CREAM.hot` four times a second) and the chosen one is overlaid with `icon_cross`. A small `TAP TO CONTINUE` in the `small` font at y 304, blinking, once `phaseT >= TIMING.feedbackWrongMin`.
5. A prompt replaces the action buttons: the question at y 318, centred (`RUNNING COUNT?`, `TRUE COUNT?`, `TAG THIS CARD`); option buttons labelled with signed values (`+3`, `0`, `-2`). After the answer: the right option turns `OKAY.base`, a wrong chosen one `ALERT.base`.
6. Insurance replaces them with `INSURANCE?` and two buttons, `INSURE` and `NO THANKS`, in wood tones (neither coloured as right).
7. No allocation per frame. Never write the world.

## Tests
Unit tests: every rect is inside the playfield, ≥ 40 px tall, and no two overlap; `choiceAt` for each state built with `setTable` and a hand-set `w.prompt` (legal action → that action; illegal → null; prompt open → options only; insurance → its two; book zone → `book`; felt → `next`; top row → null); `choiceForKey` for every key in the design's table. A fake renderer draws all four labels in the `player` phase.

## Acceptance criteria
- [x] The gallery section shows: all four legal; only hit and stand legal; idle (all dim); wrong-feedback with the pulse; a count check before and after a right and a wrong answer; the tag buttons; insurance. Looked at in a browser (port 5113)
- [x] In the running app (`/?mute&lesson=u1-open`) the buttons are drawn dimmed (the director is still a stub) and tapping the felt still counts a hand
- [x] build, test, lint pass; committed

## Out of scope
What a choice does: T10, T11, T18. The book panel's drawing: T15.

## Contracts touched
Reads `sim/types.ts`. No changes planned.

## Ports
Dev server `5113` (`npm run dev -- --port 5113`), always with `?mute` on the URL. E2E: `E2E_PORT=5163 npm run e2e`.

## Contract changes
None. Nothing outside **Owns** was touched.

## Notes

### API (all from `src/game/controls`)
- `choiceAt(w, x, y)`, `choiceForKey(code)`: signatures unchanged.
- Rects, playfield px: `ACTION_RECTS`, `optionRect(i, n)`, `INSURANCE_RECTS`, `BOOK_ZONE`, and the type `Rect { x, y, w, h }`. `optionRect` returns shared frozen rects (no allocation): `n === 3` is the tag row, anything else the count check's row of five; `i` is clamped.
- Also exported: `CONTROLS_TOP` (310), `PRESS_TIME` (0.12), the strings (`ACTION_LABELS`, `PROMPT_QUESTIONS`, `INSURANCE_QUESTION`, `INSURE_LABEL`, `NO_INSURE_LABEL`, `CONTINUE_LABEL`) and `signed(n)`.
- `controlsModule`: one layer, `controls`, z 65. No systems, no `init`, no events. It never writes the world.
- Files: `layout.ts` (rects, `choiceAt`, keys, the press memory), `index.ts` (drawing, the module), `controls.test.ts`.

### Decisions where the brief was open
- **What is drawn when:** `prompt.open` → the prompt (answered or not); else `phase === 'insurance'` → the offer; else the four action buttons.
- **An answered prompt that is still open:** its option buttons mean nothing any more, and the table's buttons are not on screen under it, so `choiceAt` skips the insurance and action checks and gives `book` in the book zone and `next` anywhere else (T11 decides when `next` may close it).
- **`player` phase, controls zone (y ≥ 310):** a legal button gives its action; everything else there (illegal buttons, gaps, margins) is null. Above it: `book` in the book zone, `next` on the felt.
- **Outside `player`** (idle, deal, dealer, settle, feedback) a tap on the dimmed buttons is `next`, per "anything else → next".
- **Wrong feedback:** the right action's button is drawn at full strength (not at 35%) with its `CREAM.hot` border flashing 4 times a second, 2 px thick so it shows on the cream and brass faces. The other three stay dim. `icon_cross` sits in the chosen button's top-right corner, clear of the label. This is a small departure from "not the player phase: 35%": a dim button with a flashing border did not point at the answer as clearly.
- **An insurance mistake** (`last.correct` is `insure` / `noInsure`): no button pulses and none is crossed, because by then the phase is `feedback` and the four (dim) action buttons are back. `TAP TO CONTINUE` still shows. If the offer's buttons should stay up with the right one lit, that needs a decision in T21.
- **`TAP TO CONTINUE`** is half a second on, half off, on `world.time`.
- **Pressed look** is timed on `world.time` and only remembered for taps (`choiceAt`); a key press has no world to hang it on, so keys don't animate the button. Pressed: the plate starts 1 px lower, the face is `ramp.dark`, the edge `ramp.outline`.
- **Prompt colours:** options are `WOOD` plates with cream labels. After the answer the right option is the `OKAY` ramp (ink label), a wrong chosen one the `ALERT` ramp; after a time-out (`chosen === -2`) only the right one is coloured.
- **Labels:** ink without a shadow on cream, brass and green; `CREAM.light` with the shadow elsewhere.
- **Dimming** uses `r.ctx.globalAlpha` (the renderer has no alpha for rects), the same way `drawButton` does. A fake renderer in a test needs a `ctx` object.
- `choiceForKey` now looks only at own keys (the stub returned a function for `'toString'`).
- Option labels are cached per slot and rebuilt only when the value changes, so a steady frame allocates nothing.

### How it was looked at
Playwright screenshots (as in `WAVE2-NOTES.md`) of the gallery's Controls section on port 5113, and of `/?mute&lesson=u1-open`: the four buttons are dimmed at the bottom and a tap on the felt took `lesson.counted` from 0 to 1 with no console errors. `E2E_PORT=5163 npm run e2e`: 6 passed.

### Not verified
- The pressed look was not seen in a screenshot (the frame is 0.12 s long and my capture missed it). It is covered by a unit test (label 1 px down, back up after `PRESS_TIME`) and can be tried by hand in the gallery, where every canvas takes presses and prints what `choiceAt` returned.
- The pulse was seen only in its "on" frame; the off frame is unit-tested.
- Nothing was checked on a real phone.
- No allocation per frame was checked by reading the code, not measured.

### Follow-ups
- T12 draws the tag card and timer at (120, 168); the prompt's question is at y 318 and its buttons at y 357, so they do not meet.
- T15: `BOOK_ZONE` is the tap target for `book`. `TAP TO CONTINUE` is at y 304–310, the last 2 px of the book zone: keep the panel's bottom edge plain there.
- T21: `__game.press(choice)` bypasses `choiceAt`, so bot presses won't show the pressed look. Decide the insurance-mistake feedback (above).
