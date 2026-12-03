# Notes for wave 4 (T21)

Waves 1 to 3 are merged and the game plays from the title to the results. `npm run build`, `test`, `lint` and `e2e` pass on `main`. Read every ticket's Notes; this is the coordinator's list of what was seen or deferred while merging. **Keep scratch files in a subfolder named after your ticket.**

## Seen in a browser by the coordinator (390×700, keyboard play)
- `u1-open` deals, grades, stamps, scolds and reaches LESSON DONE; the course unlocks `u1-peek`. No console errors.
- On a wrong hit that busts: the WRONG PLAY stamp sits over the player's cards and the `BUST` label; check that the hand is still readable enough under it and that the tick, the stamp, the total and the bet chip never collide (T17 and T12 chose positions separately).
- The results panel shows `XP` with only the lesson's earned XP on that row and the bonuses below; check the numbers add up to what the save gained.
- The e2e smoke test plays by keyboard with `playUntil` in `e2e/helpers.ts` (stands on everything). T23 writes the touch suite.

## Deferred to you from earlier tickets
- **`tests/ids.test.ts`**: `BUILDING` is still true. Turn it off; every sound must be played and every event emitted or listed.
- **Double `caw`**: Vig emits `sfx caw` on `scold`, `scoldWon`, `out`. Make sure nothing else does.
- **Constants living in feature folders** that belong in `src/content/`: `PRAISE_EVERY`, `CONSOLE_CHANCE`, `MAX_MISSES` (lesson), `PROMPT_SKIP_MIN`, `PROMPT_TICK_AT` (count). Move them if it is cheap.
- **Tag clock**: ends at 1.56 s against `lessonLast` 1.5; a 1 s limit never plays `tick`. Decide and tidy.
- **Insurance mistake**: no button pulses (the offer's buttons are gone by `feedback`); the book panel shows `INSURANCE: NEVER TAKE IT`. Decide whether that is enough.
- **Counting-open lessons** show the tags legend in the book zone beside the count readout; check it reads well.
- **Vig's consolation line** can land on the last round and sit under the results. Suppress it when the lesson is ending.
- **Hole card when every hand busts**: the table reveals it at once; check the view flips it.
- **Floor**: cashing out with zero answers still counts as a finished lesson (+20 XP, streak moves). It should not: require at least one graded decision.
- **`LessonRecord`** carries only the XP total; results re-derive the bonus lines. Let the record carry the parts if cheap.
- **Scaffold leftovers**: `SCAFFOLD_ACCENTS` / `SCAFFOLD_TEXT` and the `BANDS_GOLD/CYAN/PINK` aliases in `src/ui/draw.ts`; the toast's pink and cyan trim (`src/gfx/fx`); `icon_life` unused; the "Input stick" gallery section and whatever of the virtual stick in `src/input` nothing uses; the debug overlay's position against Vig's zone. Remove what nothing uses, re-theme what stays. Don't delete the neon ramps from `palette.ts` if anything still imports them.
- **`tools/ads/stills.mjs`** assumes the old logo position (the logo now starts at `30 + 0.3 × (h − 400)` px). Fix the constant; ads themselves are stage 8.
- **`src/debug/flags.test.ts`** has no case for `?save=mid`.
- **Course buttons** scrolled out of view are parked off-screen: tools should launch far lessons with `flow.launch({ lessonId })`.
- **The chart's `d` underline** (double, else stand) is faint at 1×: brighten it if it does not read.

## Human-judgment list so far (carry into your Notes, add to it)
How every sound and the three songs land (nobody has heard them); whether the brushes read as brushes; whether Vig's 83 lines are funny and whether the scold stings without being mean; Vig's shrug and point poses; stamps at 1× on a phone; card slide and flip timing; lesson length; everything on a real phone.
