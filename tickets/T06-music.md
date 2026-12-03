# T06 — Music: three loops
Status: done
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
- [x] Three songs registered and playable in `/tools/audio.html`
- [x] build, test, lint pass; committed
- [ ] Not verifiable by an agent: how it sounds. Say so in Notes and describe each song's structure (key, form, bars)

## Out of scope
Which song plays when: T18 (lessons) and T19 (menus).

## Contracts touched
None.

## Ports
Dev server `5106` (`npm run dev -- --port 5106`), always with `?mute` on the URL. E2E: `E2E_PORT=5156 npm run e2e`.

## Contract changes
None. Everything is inside `src/audio/songs/`. `src/audio/song.test.ts` is untouched and passes for all three songs.

## Notes
**API for later tickets.** Song ids `theme`, `lounge`, `pitboss` in `SONGS` / `SONG_IDS` (`src/audio/songs/index.ts`). Request one with `world.events.emit('songRequested', { id })`. All three loop from the top (`loop: 0`), so there is no intro to skip on a restart. `src/audio/songs/swing.ts` holds the authoring helpers (`bars`, `walk`, `comp`, `compLate`, `compHalf`, the brush patterns) for anyone writing a fourth swing song.

**Swing.** The sequencer has no swing setting, so the songs use a triplet grid: `stepsPerBeat: 3`, 12 steps a bar, the off-beat on the third step of a beat. Every pattern is exactly four bars (48 steps), which also satisfies the existing `steps % 16 === 0` check in `song.test.ts` without touching it. A song with a pattern of 1, 2 or 3 triplet bars would fail that check.

**The songs.**
- `theme`: C major, 96 bpm, 16 bars, one loop = 40.0 s. Four 4-bar phrases: A and B over Cmaj7 | Am7 | Dm7 | G7 (the tune, then the same phrase filled in), C a bridge over Fmaj7 | Bb7 | Em7 | A7, D a turnaround Dm7 | G7 | C A7 | Dm7 G7. The bass ends on B, a half step under the C that starts the loop.
- `lounge`: 12-bar jazz blues in F, 104 bpm, two choruses = 24 bars, one loop = 55.4 s. Changes: F7 | Bb7 | F7 | Cm7 F7 | Bb7 | Bdim7 | F7 | D7 | Gm7 | C7 | F7 D7 | Gm7 C7. Chorus 1 is a riff with space; chorus 2 is a higher, busier melody over the same comping and a different bass walk. The bass ends on E, leading to F.
- `pitboss`: D minor, 126 bpm, 16 bars, one loop = 30.5 s (just over the 30 s floor: 16 bars is what the ticket asks for at this tempo). The bass is one ostinato figure moved under each chord; pulse 2 plays two one-step stabs a bar. A: Dm | Dm | Bb7 | A7 with bass and stabs nearly alone; B: the same changes with the tune; C: Gm | Gm | Dm | Dm; D: Em7b5 | A7 | Dm | A7, the last bar a bass run down to C# and a snare and tom fill.
- In all three: walking or ostinato bass on `tri`, melody on `p1` (50 % duty with slow vibrato as the vibes; 25 % in `pitboss` for more edge), comping on `p2`, brushes on `noise`.

**Decisions.**
- The pulse channels are monophonic, so "comping chords" are guide tones: the third and seventh of each chord, one after the other, in a Charleston rhythm (beat 1 and the "and" of 2), alternating with a late answer (beat 2 and the "and" of 3).
- Brushes are built from the existing drum voices, since the drum kit is outside this ticket: the closed hat is the ride pattern and the open hat (a 0.2 s hiss) is the brush sweep on 2 and 4. The snare appears only in the `pitboss` fill. A kick marks beat 1 of each 4-bar phrase in `theme` and `lounge`. Drum level is 0.3 (0.35 in `pitboss`), against 0.5 in the placeholder.
- No channel is louder than the placeholder theme was (p1 ≤ 0.16, p2 ≤ 0.09, tri ≤ 0.45).
- Keys: C for the menu, F for the blues (the ticket allowed F or B♭), D minor for the test.
- Melodies were written for this game, note by note, from the chord tones; none quotes a tune. The blues uses stock blues-scale cells (♭3 to 3, 5–♭7–1), which belong to the idiom, not to a song.

**Tests** (`src/audio/songs/songs.test.ts`): the three ids and nothing else are registered; design tempo, bar count and loop point; each loop ≥ 30 s; every channel of every pattern is written in four whole 12-step bars (so a short bar can't hide behind a long one); a bass note on every downbeat and nothing tied across the loop point; `theme` and `lounge` have a full-length bass note on every quarter; the second `lounge` chorus changes the melody and keeps the comping.

**Verified.** build, test (315), lint, and `E2E_PORT=5156 npm run e2e` (6 passed). In headless Chromium at `/tools/audio.html?mute`, each of the three song buttons starts its song (the page's status line names it) with no console errors or warnings.

**Not verified.** How any of it sounds. No agent has heard these songs: the balance between channels, whether the triplet swing feels right at each tempo, whether the open hat reads as a brush, whether the loop seams are click-free to the ear, and whether the melodies are any good are all unheard. The seams are checked only structurally (whole bars, bass on the downbeat, no tie across the loop). Please audition at `/tools/audio.html`.

**Follow-ups.**
- T18 / T19: request songs by these ids. `pitboss` starts quietly (pattern A is bass and stabs), so a test opens with four bars of build-up, 7.6 s.
- If the brushes sound too much like hi-hats, the fix is a softer drum voice in `src/audio/music.ts` (a lower-passed, slower hiss) and a new drum letter in `notes.ts`, an additive change outside this ticket.
- `song.test.ts` requires pattern lengths in multiples of 16 steps, a sixteenth-grid assumption. It holds here only because every pattern is four triplet bars. Loosen it if a later song needs otherwise.
