# T05 — Sound effects
Status: todo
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
- [ ] All 17 ids exist and can be auditioned in `/tools/audio.html`
- [ ] `grep -rn "'catch'\|'game_over'" src` finds nothing
- [ ] build, test, lint pass; committed
- [ ] Not verifiable by an agent: how they actually sound. Say so in Notes and describe each in a line

## Out of scope
Music: T06. Emitting the sounds: the gameplay tickets.

## Contracts touched
None.

## Ports
Dev server `5105` (`npm run dev -- --port 5105`), always with `?mute` on the URL. E2E: `E2E_PORT=5155 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
