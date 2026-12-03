# T13 — Controls: the buttons
Status: todo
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
- [ ] The gallery section shows: all four legal; only hit and stand legal; idle (all dim); wrong-feedback with the pulse; a count check before and after a right and a wrong answer; the tag buttons; insurance. Looked at in a browser (port 5113)
- [ ] In the running app (`/?mute&lesson=u1-open`) the buttons are drawn dimmed (the director is still a stub) and tapping the felt still counts a hand
- [ ] build, test, lint pass; committed

## Out of scope
What a choice does: T10, T11, T18. The book panel's drawing: T15.

## Contracts touched
Reads `sim/types.ts`. No changes planned.

## Ports
Dev server `5113` (`npm run dev -- --port 5113`), always with `?mute` on the URL. E2E: `E2E_PORT=5163 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
