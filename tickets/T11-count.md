# T11 — Count checks and the tag drill
Status: todo
Wave: 2 · Depends on: T05 · Blocks: T18, T21

## Goal
The prompt in `src/game/count/`: a question with buttons that the director can put on screen: "RUNNING COUNT?", "TRUE COUNT?" or one card to tag. It grades the answer, shows the feedback and closes.

## Owns
`src/game/count/**`

Everything else is read-only. This ticket's file (`tickets/T11-count.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Counting" (all), "Timings" (prompt feedback), "Controls" (`opt0`…`opt4`). `docs/tech-stack.md` → Contracts. `src/sim/types.ts` (`Prompt`, `PromptKind`), `src/engine/events.ts` (`promptOpened`, `promptAnswered`, `promptClosed`), `src/game/count/index.ts` (the stub: keep `PromptRequest`, `openPrompt`, `countModule`), `src/content/rules.ts` (`hiLo`, `trueCount`), `src/content/timing.ts`. `tickets/WAVE2-NOTES.md`.

## Requirements
1. `openPrompt(w, req)`: false if a prompt is open or `w.phase !== 'play'`. Fills `w.prompt`: `kind`; `answer` (`running`: `w.table.runningCount`; `true`: `trueCount(runningCount, shoe.length - shoePos)`; `tag`: `hiLo(req.card.rank)`); `options` (count checks: five consecutive integers containing the answer, the answer's position uniform from `w.rng`; tag: `[-1, 0, 1]`); `chosen = -1`; `t = 0`; `limit = req.limit ?? 0`; `card`. Emits `promptOpened`. A `tag` request without a card returns false.
2. The system `count`: while open and unanswered, `t += dt`. `optN` with `N < options.length` answers: `chosen = N`, emits `promptAnswered { kind, right, answer, chosen: options[N] }` and `sfx correct` / `sfx wrong`. If `limit > 0` and `t >= limit`: `chosen = -2`, wrong, `promptAnswered` with `chosen: null`. In the last second of a limit, `sfx tick` once.
3. After the answer, `answeredT += dt`; the prompt closes after `TIMING.promptRight` or `TIMING.promptWrong` (`next` closes a wrong one early once 0.5 s have passed): `open = false`, `promptClosed { kind, right }`.
4. If the lesson ends (`w.phase !== 'play'`) the prompt stops where it is; nothing more is emitted.
5. `countModule`: the one system, no layers (T13 draws the buttons, T12 draws the tag card and the timer). Export `promptRight(w): boolean | null` (null while unanswered) for the views.

## Tests
Headless tests: options always contain the answer once, are consecutive, and over 2,000 opens the answer's position is uniform within 15%; the true count uses the nearest half deck; right and wrong answers; the time limit; `tick` once; closing times; `next` can't skip before 0.5 s; a second `openPrompt` while open is refused; determinism.

## Acceptance criteria
- [ ] Every prompt event is emitted by this module and covered by a test
- [ ] build, test, lint pass; committed

## Out of scope
When to ask, XP, strikes, Vig's count line: T18. Drawing: T12, T13.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned.

## Ports
Dev server `5111` (`npm run dev -- --port 5111`), always with `?mute` on the URL. E2E: `E2E_PORT=5161 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
