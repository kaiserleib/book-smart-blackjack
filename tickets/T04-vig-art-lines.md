# T04 — Vig: his sprites and everything he says
Status: todo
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
- [ ] The gallery section shows every pose and every line fitting its box, and you have looked at it in a browser (port 5104)
- [ ] At least 68 lines, all passing the length test
- [ ] build, test, lint pass; committed

## Out of scope
When Vig speaks and the bubble's drawing: T14. The title screen's greeting: T19.

## Contracts touched
Reads `sim/types.ts` (`VigMood`). No changes planned.

## Ports
Dev server `5104` (`npm run dev -- --port 5104`), always with `?mute` on the URL. E2E: `E2E_PORT=5154 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
