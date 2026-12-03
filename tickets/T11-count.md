# T11 — Count checks and the tag drill
Status: done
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
- [x] Every prompt event is emitted by this module and covered by a test
- [x] build, test, lint pass; committed

## Out of scope
When to ask, XP, strikes, Vig's count line: T18. Drawing: T12, T13.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned.

## Ports
Dev server `5111` (`npm run dev -- --port 5111`), always with `?mute` on the URL. E2E: `E2E_PORT=5161 npm run e2e`.

## Contract changes
None. Nothing outside `src/game/count/**` was touched. `src/game/count/index.ts` gained exports (below); `PromptRequest`, `openPrompt` and `countModule` keep their signatures.

## Notes

**The API.** From `src/game/count` (`index.ts`):
- `openPrompt(w, req: PromptRequest): boolean`: as specified. On a refusal nothing in `w.prompt` changes and nothing is emitted.
- `promptRight(w): boolean | null`: null while the prompt waits (and before the first prompt); then true or false. A timeout is false. It keeps its value after the prompt closes, until the next one opens, so check `w.prompt.open` too if that matters.
- `countModule`: one system, `count`; no layers, no `init`, no event listeners.
- Constants: `CHECK_OPTIONS` (5), `PROMPT_SKIP_MIN` (0.5 s), `PROMPT_TICK_AT` (1 s).
- Events: `promptOpened` (inside `openPrompt`, synchronously), `promptAnswered`, `promptClosed`, and `sfx` `correct` / `wrong` / `tick`. A timeout plays `wrong`.

**What a view can rely on.**
- `w.prompt.options` is the same array for the life of the world, rewritten in place on each open (3 values for a tag, 5 for a check). Don't keep a copy across prompts.
- `w.prompt.card` is null for count checks, whatever the request carried.
- After the prompt closes, every field but `open` keeps its last value.
- Feedback: `chosen >= 0` is the pressed button, `-2` a timeout; the right button is `options.indexOf(answer)`. `answeredT` runs from 0 to `TIMING.promptRight` / `promptWrong`.
- Timer: `limit > 0` means draw one; the fraction left is `1 - t / limit`. `t` stops when the prompt is answered.

**Decisions where the brief was open.**
- **One rng call per count check, none per tag** (`rng.int(0, 4)` for the answer's slot). T18 can count on a tag drill not moving the stream.
- **A press beats the clock.** If an option is pressed on the very tick the limit runs out, the press is graded.
- **The tick sounds on crossing `limit - 1 s`**, so it sounds once. A limit of one second or less never ticks (`TAG_LIMITS.testLast` is 1): a tick on every card of a fast drill would be noise, not a warning. Answering before the last second also means no tick.
- **`next` skips only a wrong prompt's feedback** (a timeout included), from 0.5 s. A right one always runs its 0.6 s. `next` before 0.5 s is dropped, not remembered.
- **Presses that are not one of this prompt's options are ignored** (`opt3` / `opt4` on a tag, actions, `book`), as tech-stack.md asks. `book` during a prompt is the director's business.
- **Frozen at lesson end:** with `w.phase !== 'play'` the system does nothing, so `w.prompt.open` can stay true into the results screen. Views should not draw the prompt when the phase is `over`. A new world starts clean.
- **The 0.5 s skip floor is a constant in this module** (`PROMPT_SKIP_MIN`), not in `src/content/timing.ts`, to stay inside Owns while other wave-2 tickets are in flight. It belongs next to `promptRight` / `promptWrong` there: a one-line move for T21.

**For T18 (the director).**
- The director runs before `count` in the tick, so a prompt it opens gets its first `dt` in the same tick, and a `Choice` still in `w.input.choice` on that tick is read by the prompt. That can only matter if the opening tick carries an `optN` press. `next` and the actions are ignored by a waiting prompt.
- `promptAnswered` is where XP, strikes and Vig's count line belong; `promptClosed` is when to deal the next hand or open the next tag. Calling `openPrompt` from inside a `promptClosed` listener works (`open` is already false when it fires).
- If a strike in a `promptAnswered` listener ends the lesson (`w.phase = 'over'`), the answer's `sfx` still plays (it is emitted right after), and `promptClosed` never comes.
- `answer` for a true-count check is read at open time from `shoe.length - shoePos`: open it after the round's cards are out.

**Not verified.**
- Nothing was looked at in a browser: this module draws nothing and the director is a stub, so no prompt opens in the running game. Its behaviour is proven by `src/game/count/count.test.ts` (26 headless tests) only.
- With the real `GameScene`: that `opt0`..`opt4` reach `w.input.choice` from taps and keys (T13), and how the prompt looks (T12, T13).

**Follow-ups.**
- T12 / T13: draw from `w.prompt` and `promptRight(w)`; skip drawing when `w.phase !== 'play'` if a frozen prompt on the results screen looks wrong.
- T21: move `PROMPT_SKIP_MIN` into `TIMING` if wanted; decide whether a 1 s tag limit should tick after all.
