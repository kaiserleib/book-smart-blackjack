# T04 — Vig: his sprites and everything he says
Status: done
Wave: 1 · Depends on: T00 · Blocks: T14, T19, T22

## Goal
Vig as art and as a voice: six poses in pixel art and the full table of lines. He is the game's character, so this ticket is where the game gets its tone.

## Owns
`src/art/vig.sprites.ts`, `src/content/vig.ts`, `src/content/vig.test.ts`, `tools/sections/vig.ts`

Everything else is read-only. This ticket's file (`tickets/T04-vig-art-lines.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/brief.md` (the tone), `docs/design.md` → "Vig" (poses, moods, counts, examples, placeholders), `docs/art-direction.md` (palette `CROW`, `BURGUNDY`, `BRASS`; the `vig_*` rows of the sprite table; outline and light rules). `src/art/icons.sprites.ts` and `../captain-blastroid/src/art/` for the sprite format at larger sizes. `src/content/vig.ts` as it stands (a stub with one line per mood: keep the export's name and type).

## Requirements
1. `src/art/vig.sprites.ts`: `vig_idle` (3 frames), `vig_deal` (2), `vig_scold` (3), `vig_nod` (2), `vig_point` (1), `vig_shrug` (1), each 40×48, bottom-anchored on the counter line so poses swap without jumping. A crow from the chest up behind a counter: glossy black-blue head and beak in the `CROW` ramp with one bright eye and a heavy brow, a burgundy vest, a brass bow tie, wings that work as arms. Build the poses from a shared body grid with `over()` patches for the head and wings, so the silhouette stays consistent.
2. The scold pose must read as disappointment, not rage: brow down, one wing flat on the felt.
3. `src/content/vig.ts`: `VIG_LINES: Readonly<Record<VigMood, readonly string[]>>` with at least the counts in the design's table (`shuffle` 3, `burn` 3 as well), 68 or more lines in all. Upper case, dry, short. No profanity, no insults about the player as a person, no real casino or brand names, nothing borrowed from an existing mascot. Lines in `scold` use the placeholders `{hand}`, `{up}`, `{did}`, `{should}` in about two thirds of cases; `count` and `burn` lines use `{n}`.
4. `guilt` lines are grouped: export `GUILT_LINES: { fresh: string[]; today: string[]; yesterday: string[]; days: string[]; week: string[] }` (new player, already played today, last played yesterday, 2–6 days missed with `{n}`, 7 or more), at least 2 each, and keep `VIG_LINES.guilt` as the concatenation.
5. `open` lines are grouped the same way: export `OPEN_LINES: Record<'open' | 'peek' | 'test' | 'review' | 'floor' | 'tags' | 'running' | 'true', string[]>`, at least 1 each, with `VIG_LINES.open` the concatenation.
6. Also export from `src/content/vig.ts`:
   - `wrapLine(text: string, width = 29): string[]`: greedy word wrap.
   - `fillLine(text: string, vars: Record<string, string | number>): string`.
   - `ACTION_PAST: Record<Action | 'insure' | 'noInsure', string>` (`STOOD`, `HIT`, `DOUBLED`, `SPLIT`, `TOOK INSURANCE`, `PASSED`) and `ACTION_VERB` (`STAND`, `HIT`, `DOUBLE`, `SPLIT`, `TAKE INSURANCE`, `PASS`) for `{did}` and `{should}`.
7. `tools/sections/vig.ts`: every pose animating at 1× and 3× on felt, and every line rendered in a speech-bubble-sized box (180×46) with the `ui` font so overflow is visible.

## Tests
`src/content/vig.test.ts`: every mood has at least its required count; every line, with placeholders filled by their longest values (`{hand}` = `HARD 17 OR MORE`, `{up}` = `10`, `{did}` = `TOOK INSURANCE`, `{should}` = `TAKE INSURANCE`, `{n}` = `-12`), wraps to at most 4 lines of 29 characters; every line is upper case and uses only characters the `ui` font has (check against `src/gfx/font.ts`); no unknown placeholders; no duplicate lines. All six sprites exist with the right frame counts.

## Acceptance criteria
- [x] The gallery section shows every pose and every line fitting its box, and you have looked at it in a browser (port 5104)
- [x] At least 68 lines, all passing the length test
- [x] build, test, lint pass; committed

## Out of scope
When Vig speaks and the bubble's drawing: T14. The title screen's greeting: T19.

## Contracts touched
Reads `sim/types.ts` (`VigMood`). No changes planned.

## Ports
Dev server `5104` (`npm run dev -- --port 5104`), always with `?mute` on the URL. E2E: `E2E_PORT=5154 npm run e2e`.

## Contract changes
None. Nothing outside **Owns** was touched. `VIG_LINES` keeps its name and type.

## Notes
**Looked at:** the gallery's Vig section on port 5104, through a headless Playwright screenshot (no interactive browser tool was used). All six poses at 1× and 3×, all three frame phases of the animated ones, and all 83 lines in their 180×46 boxes: nothing overflows, and no line needs more than 3 rows with the longest fills.

**Sprites** (`src/art/vig.sprites.ts`): `vig_idle` 3f (rest, blink, glance), `vig_deal` 2f (card held at the vest, then laid out to his left), `vig_scold` 3f (left wing raised, wing flat on the felt with impact ticks, then the same with the head sunk 2 px), `vig_nod` 2f, `vig_point` 1f (right wing, pointing to screen right), `vig_shrug` 1f. All 40×48, `anchor: 'bottom'`: draw at (centre x, counter line y). The last pixel row has no outline because the body carries on behind the counter, so something (the rail) should cover or meet that row. Each pose is `TORSO` + wing patches + `HEAD` + one `EYE_*` patch + `TIE`, stamped with `over()`.

**Lines** (`src/content/vig.ts`): 83 in all (open 12, scold 17, scoldWon 6, praise 8, console 6, count 4, strike 3, out 3, pass 6, guilt 12, shuffle 3, burn 3). Exports: `VIG_LINES`, `OPEN_LINES` (+ type `OpenKind`), `GUILT_LINES` (+ type `GuiltKind`), `ACTION_PAST`, `ACTION_VERB`, `fillLine`, `wrapLine`, and the constants `VIG_LINE_WIDTH` (29) and `VIG_MAX_ROWS` (4).

**Decisions made where the brief was open**
- Vig's head is in profile facing screen right (that is what makes it "one bright eye"), body facing front. The eye is brass with a white glint.
- No shirt: the vest's V shows chest feathers, so he stays in the three named ramps. `CREAM` is used only for the card in `vig_deal`, and `WHITE` for the eye glint.
- The scold reads as disappointment through a flat lowered brow, a half lid and a sinking head; the beak stays shut in every pose.
- The grids were roughed out with a throwaway shape script and then frozen as literal string grids in the source; nothing is generated at run time.
- `GUILT_LINES` and `OPEN_LINES` are `Readonly<Record<…, readonly string[]>>` rather than mutable `string[]`.
- `fillLine` leaves a placeholder it has no value for as written (`{up}` stays `{up}`), so a missing value is visible rather than silently blank.
- `wrapLine` breaks a single word longer than the width across rows instead of overflowing.
- 11 of 17 scold lines (65%) use placeholders. The other 6 are safe when the caller has no hand to name.
- The `pass` lines are all true of any pass; none claims a perfect score. `week` guilt lines don't use `{n}`.
- The test also wraps every line with `{up}` = `ACE`, so T14 may spell the ace out.

**Follow-ups**
- T14: `{up}` reads best as `2`…`10` and `ACE` ("AGAINST A" is odd). Scold lines put `{did}` after "YOU" and `{should}` after "THE BOOK SAYS", and one starts a sentence with each, so pass `ACTION_PAST[...]` and `ACTION_VERB[...]` unchanged. For an insurance mistake there is no natural `{hand}`: either pass something like `INSURANCE` knowing some lines read stiffly, or pick only from scold lines without `{hand}`/`{up}` (filter with a regex on the line).
- T14: suggested frame times: idle rest ~3 s, blink 0.12 s, glance ~0.8 s; scold 0.15 s raised, 0.12 s slam, then hold the glare.
- T19: pick the title greeting from `GUILT_LINES[kind]` and fill `{n}` for `days`.
- `vig_point` points to screen right; the renderer's `flipX` gives the other side if the walk-out wants it.

**Not verified:** Vig on the real table background at his real position (T12/T14 own that), and on a physical phone.
