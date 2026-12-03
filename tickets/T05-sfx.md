# T05 — Sound effects
Status: done
Wave: 1 · Depends on: T00 · Blocks: T10, T17, T18, T21

## Goal
Every sound in the design's table as a synthesized preset, so gameplay tickets can emit ids that already make sound.

## Owns
`src/audio/presets.ts`, `src/audio/presets.test.ts`

Everything else is read-only. This ticket's file (`tickets/T05-sfx.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Audio" (the sfx table: ids and when each plays). `src/audio/presets.ts` (the preset format and the three menu sounds to keep), `src/audio/sfx.ts` (what each voice field does), `tools/audio.html` (run `npm run dev -- --port 5105` and open `/tools/audio.html` to audition). `../captain-blastroid/src/audio/presets.ts` has many more examples of the same format.

## Requirements
1. Remove the placeholder presets `catch`, `hit` and `game_over` and their `SFX_LIMITS` entry. Keep `ui_move`, `ui_confirm`, `ui_back`.
2. Add presets with exactly these ids: `card`, `flip`, `chip`, `correct`, `wrong`, `caw`, `strike`, `walked_out`, `book_open`, `shuffle`, `win`, `lose`, `push`, `blackjack`, `lesson_done`, `perfect`, `tick`.
3. Character: a quiet card room. `card` is a short filtered noise flick (under 60 ms) and will play four times in under a second, so keep it soft and give it an `SFX_LIMITS` entry; `flip` a slightly longer one with a pitch drop; `chip` two ceramic clicks (short high triangle pings a few ms apart); `correct` a warm two-note rise; `wrong` a flat, low buzzer, clearly unpleasant but under 300 ms; `caw` a crow: a rasping saw sweep with noise, about 250 ms, recognisable and a little funny; `strike` a low thud with a click; `walked_out` a slow falling four-note line under a door-slam noise burst; `book_open` a paper riffle; `shuffle` a longer riffle of noise bursts (about 500 ms); `win` and `blackjack` rising arpeggios (blackjack longer and brighter); `lose` a short falling pair; `push` one neutral note; `lesson_done` a five-note fanfare; `perfect` a longer one with sparkle; `tick` a tiny clock tick.
4. Loudness: chatty sounds (`card`, `chip`, `tick`, `correct`) stay quiet; `wrong`, `caw`, `walked_out`, `lesson_done`, `perfect` carry weight. Follow the levels of the existing presets.

## Tests
Extend `src/audio/presets.test.ts`: every id above exists; no preset is longer than 1.6 s in total; every voice has a volume in (0, 0.5]. Whatever the existing preset tests assert must still hold.

## Acceptance criteria
- [x] All 17 ids exist and can be auditioned in `/tools/audio.html`
- [x] `grep -rn "'catch'\|'game_over'" src` finds nothing
- [x] build, test, lint pass; committed
- [ ] Not verifiable by an agent: how they actually sound. Said so in Notes, with a line on each. Left unticked: nobody has listened yet

## Out of scope
Music: T06. Emitting the sounds: the gameplay tickets.

## Contracts touched
None.

## Ports
Dev server `5105` (`npm run dev -- --port 5105`), always with `?mute` on the URL. E2E: `E2E_PORT=5155 npm run e2e`.

## Contract changes
None. Only `src/audio/presets.ts` and `src/audio/presets.test.ts` changed. The `SfxVoice` format and every export are as they were; only the set of ids in `SFX` (and so the `SfxId` union) changed: `catch`, `hit`, `game_over` are gone and the 17 below are in.

## Notes
**API for later tickets.** Emit `world.events.emit('sfx', { id })` with one of: `card`, `flip`, `chip`, `correct`, `wrong`, `caw`, `strike`, `walked_out`, `book_open`, `shuffle`, `win`, `lose`, `push`, `blackjack`, `lesson_done`, `perfect`, `tick`, plus the menu ids `ui_move`, `ui_confirm`, `ui_back`. `SfxId` is the type. Nothing else is exported that was not before.

**Nobody has heard these.** I have no ears. Every preset was written from the numbers, by analogy with the scaffold's presets and Captain Blastroid's. Expect to tune some by ear in `/tools/audio.html`; `caw` is the one most likely to need it. What each is meant to be:

| id | length | intended sound |
|---|---|---|
| `card` | 46 ms | soft band-passed noise flick, no tone, the filter closing as it goes |
| `flip` | 102 ms | a longer flick whose noise and a faint triangle both drop in pitch |
| `chip` | 91 ms | two high triangle pings (E7, then G7 45 ms later) with a tiny click on the first |
| `shuffle` | 510 ms | 14 noise bursts 30 ms apart, each a little brighter, then a dull thump as the deck is squared |
| `book_open` | 180 ms | 5 fast bright noise bursts rising in pitch, then a soft low thump (the cover) |
| `tick` | 26 ms | a 1.8 kHz triangle blip with a hiss click |
| `correct` | 274 ms | C5 then G5 on triangle, with a faint sine an octave above the second note |
| `wrong` | 254 ms | a low-passed saw at 110 Hz and a square at 116 Hz held flat, beating against each other |
| `caw` | 242 ms | saw falling 640 → 390 Hz with a deep 58 Hz vibrato for rasp, a thin pulse a fifth up, and a noise layer |
| `strike` | 192 ms | sine dropping 120 → 45 Hz with a bright noise click on the front |
| `walked_out` | 1.49 s | a dark noise slam and sub thump, then A4, F4, D4, A3 on triangle, 280 ms apart, the last held |
| `win` | 383 ms | C major arpeggio up an octave (C5 E5 G5 C6) with a pulse ping on the top note |
| `blackjack` | 683 ms | the same arpeggio carried two octaves (7 notes), doubled by a pulse an octave up, with a high three-note sparkle at the end |
| `lose` | 384 ms | G4 falling to D4, low-passed triangle |
| `push` | 184 ms | one A4 triangle note |
| `lesson_done` | 1.09 s | G4 C5 E5 G5, then a held C6, with pulse pings on the last two |
| `perfect` | 1.44 s | C5 E5 G5 C6, G5 C6, then a held C major chord under seven rising high pulse sparkles |

**Decisions.**
- `SFX_LIMITS.card` is `{ perId: 2, minGap: 0.04 }`: a deal of four cards at any sane spacing all sound, and a burst faster than 40 ms collapses into one flick.
- Loudness: chatty sounds peak at 0.10 to 0.17 (below the 0.2 of `ui_move`); the heavy ones peak at 0.26 to 0.32. `strike` is the loudest single voice at 0.34, but it is a 120 Hz sine, which reads much quieter than its number. A test asserts that every chatty peak is below every heavy peak.
- Melodic lines are built from two small local helpers, `note()` and `ping()`, so each note re-attacks. `win`, `blackjack` and `lose` use `arp` on one voice instead, so they run as one smooth gesture.
- `walked_out`: the brief says the line plays "under" the slam. I put the slam at the start and let the line begin 180 ms in, while the slam is still decaying, so that it reads as door, then the walk away.
- The tests also pin the id list exactly (17 plus the 3 menu ids), so a stray preset fails.
- The tonal layers follow an event's `pitch`; the noise layers do not (that is how `sfx.ts` works). So pitching `card`, `shuffle` or `book_open` does nothing, and pitching `chip` or `correct` up for a streak works.

**Verified.** `npm run build`, `npm run test` (303 tests) and `npm run lint` pass. `/tools/audio.html?mute` was loaded in headless Chromium: a button exists for each of the 20 ids, and clicking each one raised no page error and no console warning (so no "unknown sfx").

**Not verified.**
- How anything sounds (above).
- Whether those headless clicks actually scheduled Web Audio nodes: I did not confirm the audio context was running in headless Chromium, so "no errors" proves the ids resolve and the page works, and not that every voice schedules cleanly. The existing test that guards exponential ramps (no zero pitch or cutoff) passes for every preset.
- `npm run e2e` was not run: nothing emits these ids yet and the smoke test does not touch audio.

**Follow-ups.**
- Someone should audition all 17 by ear before T21 and tune; `caw`, `wrong` and the `shuffle` riffle are the ones to check first.
- T10: `card` is limited to one start per 40 ms, so deal the cards at least that far apart (the design's deal spacing is far wider).
- T21: `tests/ids.test.ts` will require every one of these ids to be emitted somewhere once `BUILDING` is turned off.
