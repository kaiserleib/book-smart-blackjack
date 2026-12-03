# T06 — Music: three loops
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T18, T19

## Goal
The three songs in the design: the menu theme, the lesson loop and the test loop, in the scaffold's four-channel sequencer.

## Owns
`src/audio/songs/**`

Everything else is read-only. This ticket's file (`tickets/T06-music.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "Audio" (the song table). `src/audio/songs/theme.ts` (the format: one step string per channel), `src/audio/song.ts` and `src/audio/music.ts` (what the sequencer supports: channels `p1`, `p2`, `tri`, `noise`, notes, rests, holds, tempo, loop), `docs/tech-stack.md` → "Rules of the road" (songs). `../captain-blastroid/src/audio/songs/` for longer examples. Audition at `/tools/audio.html` (port 5106).

## Requirements
1. Replace `theme` and add `lounge` and `pitboss`, registered in `src/audio/songs/index.ts` under exactly those ids.
2. Style: lounge jazz on a chip. A walking bass on `tri` (quarter notes moving through chord tones and passing notes), brushed swing on `noise` (soft, on 2 and 4 with a shuffle), comping chords and a melody on the two pulses. Use swing feel if the sequencer has it; otherwise write the swing into the step grid (triplet grid: 12 steps per bar).
3. `theme`: 96 bpm, relaxed, major with sevenths, 16 bars, loops cleanly. `lounge`: 104 bpm, a 12-bar blues in F or B♭ played twice with a varied melody the second time. `pitboss`: 126 bpm, minor, a tense ostinato bass and sparse stabs, 16 bars.
4. Each loop must be at least 30 seconds before repeating and must loop without a click or a dropped beat: the last bar leads back into the first.
5. Original melodies only: do not quote any existing tune.

## Tests
Whatever `src/audio/song.test.ts` checks for the existing song must pass for all three (channel lengths equal, valid notes). Add to it, or to a new `src/audio/songs/songs.test.ts`: all three ids are registered; each song's loop is at least 30 s at its tempo.

## Acceptance criteria
- [ ] Three songs registered and playable in `/tools/audio.html`
- [ ] build, test, lint pass; committed
- [ ] Not verifiable by an agent: how it sounds. Say so in Notes and describe each song's structure (key, form, bars)

## Out of scope
Which song plays when: T18 (lessons) and T19 (menus).

## Contracts touched
None.

## Ports
Dev server `5106` (`npm run dev -- --port 5106`), always with `?mute` on the URL. E2E: `E2E_PORT=5156 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
