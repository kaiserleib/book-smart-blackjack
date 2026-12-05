# Tech Stack & Architecture — Book Smart Blackjack

Unlike `design.md` and `art-direction.md`, this document describes what **already exists** in the scaffold. Keep it true: when a contract changes, change it here in the same commit.

## Decision summary

| Concern | Choice |
|---|---|
| Language | **TypeScript** (strict, `noUncheckedIndexedAccess`) |
| Build / dev server | **Vite**, Node ≥ 22.12 |
| Rendering | **Canvas 2D** at a fixed low logical resolution, nearest-neighbor upscaled. No game framework. All drawing goes through the `Renderer` interface, so it can be swapped for WebGL if profiling ever calls for it. |
| Art | **Procedural pixel art in code**: string-grid sprites → cached offscreen canvases. No image files. |
| Audio | **Web Audio**: sfxr-style layered presets and a 4-channel step sequencer (two pulses, triangle, noise drums). No audio files. |
| Simulation | Fixed 60 Hz timestep, seeded PRNG (mulberry32), pooled entities. Deterministic, and it runs headless in Vitest. |
| Tests | **Vitest** (unit and headless simulation), **Playwright** (browser smoke test) |
| Web | **PWA** on GitHub Pages: generated icons, hand-written service worker |
| Mobile | **Capacitor 8** wrapping the same `dist/` (see `docs/mobile.md`) |

**Why no framework:** the art pipeline is procedural, so an asset pipeline is dead weight; the sim must be deterministic and headless so subagents can verify their work with bot tests; and small plain modules behind written contracts are what parallel agents work best on.

## Commands

```
npm run dev        # vite --host (reachable from phones on the LAN)
npm run build      # tsc --noEmit && vite build
npm run test       # vitest run
npm run test:sim   # the headless sim suite, including the balance targets (SIM=1 vitest run tests/sim)
npm run lint       # eslint + prettier --check
npm run format     # prettier --write
npm run e2e        # playwright smoke (starts its own dev server; E2E_PORT overrides the port)
```

In a fresh git worktree there is no `node_modules`: run `npm ci` there (or symlink the main checkout's). `npm ci`, not `npm install`: older npm versions fail to resolve this dependency set from scratch but install from the lockfile fine.

## Mobile-port requirements (built in from day one)

- **Input:** Pointer Events only (no separate mouse and touch paths). `touch-action: none` on the canvas. No hover-dependent UI. Tap targets ≥ 44 CSS px.
- **Viewport:** `viewport-fit=cover`, honor `env(safe-area-inset-*)`, no pinch-zoom, double-tap zoom or pull-to-refresh. Portrait.
- **Lifecycle:** auto-pause on `visibilitychange` / `pagehide` (and Capacitor `App.pause`). Never simulate a catch-up burst after resume.
- **Audio:** create or resume the `AudioContext` inside the first user gesture. Respect the mute and volume settings.
- **Frame rate:** fixed 60 Hz sim, decoupled from display refresh (60/90/120 Hz). Render with interpolation alpha. Catch-up capped at 5 steps.
- **Performance:** no allocations in per-tick hot paths (pools, scratch objects, no closures or arrays per entity per frame). Target: 60 fps on a 2021 mid-range Android phone.
- **Persistence:** only through `platform.storage` (localStorage on the web, Preferences in the native shell).
- **Platform services** (`src/platform/`): storage, haptics, lifecycle, orientation and the store sit behind small interfaces with web and Capacitor implementations.

## Display & resolution

- **Playfield:** fixed **240 × 400 logical px** (`WORLD_W`, `WORLD_H`). All gameplay happens in this space, so every device sees the same field.
- **HUD bands:** the logical buffer is 240 wide and **400..520** tall (`engine/display.ts`). Extra height on tall phones becomes bands above and below the playfield; with no room, the HUD overlays the playfield's top and bottom edges (`game/hud/layout.ts` decides).
- **Scaling:** the frame is drawn to an offscreen canvas at logical resolution, then blitted with smoothing off: an integer scale if it fills ≥ 85% of the width, otherwise fractional nearest-neighbor, letterboxed.
- **Coordinates:** origin at the playfield's top-left, +y down. `Renderer` primitives take playfield coordinates and add `offsetY` (the top band) and the shake; menus and the HUD zero both and draw in buffer coordinates.

## Layout

```
game.config.json          the game's identity: slug, name, bundle id, publisher, site
index.html                game entry (mobile meta tags)
src/
  main.ts                 boot: display, loop, scenes, platform, dev hooks
  config.ts               GAME_NAME, GAME_VERSION, PRIVACY_URL (from game.config.json, package.json)
  engine/                 loop, display, scene stack, rng, pool, math, events (EventBus + GameEvents)
  sim/
    types.ts              CONTRACT: Intent and Choice, Card, Hand, Table, Lesson, Prompt, Memory
    world.ts              CONTRACT: World, RunState, System, DrawLayer, createWorld, createMemory
  content/                all tunables and data tables: rules, book (the chart and the grader),
                          course, srs, timing, xp, vig (lines)
  game/
    module.ts             CONTRACT: GameModule
    modules.ts            the ordered module list (SIM_MODULES, MODULES)
    game.ts               createGame / createHeadlessGame: wires modules, owns the tick
    hint.ts               what the book would press right now (dev hook, bots, autopilot)
    cards/ srs/           pure logic: the rules engine and the scheduler
    table/ lesson/ count/ the simulation: the round, the director, prompts
    tableview/ bookview/ controls/ vig/ juice/ hud/   presentation
  gfx/                    renderer (CONTRACT: renderer.ts), sprites, sprite cache, fonts, palette, ui widgets
    fx/                   particles, popups, toasts, shake, hitstop: reacts to events only
  art/                    *.sprites.ts (sprite definitions), grid helpers
  audio/                  mixer, sfx presets, sequencer, songs/
  input/                  keyboard and pointer plumbing (menus and GameScene's taps use it)
  meta/                   save schema, SaveStore, the app-wide save API
  ui/                     menu model, MenuScene base, drawing helpers, logo, settings model
  scenes/                 Boot, Title, Intro, Course, Book, Stats, Game, Pause, Settings, Results, flow.ts
  platform/               storage, haptics, lifecycle, orientation, store: web/ and capacitor/
  debug/                  URL flags, perf overlay
tools/                    gallery and audio dev pages, PWA plugin, release and ad tooling
tests/                    cross-module specs; sim/ = headless harness and bots. Unit tests sit beside source.
e2e/                      Playwright
docs/, tickets/           design, contracts, the work
```

## Contracts

The contracts are `src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts` (`GameEvents`), `src/gfx/renderer.ts` and `src/game/module.ts`. **Read them; they are short and commented.** Parallel tickets depend on these shapes.

- Change contracts only additively: new optional fields, new events at the end, new functions. Never change an existing payload or constant. Record every change in your ticket's "Contract changes" section.
- The coordinator may land a contracts-first commit before a wave, so that every ticket in the wave codes against the same shapes.

### `Intent` (`sim/types.ts`)
This game has one input: `world.input.choice`, a `Choice` (`hit`, `stand`, `double`, `split`, `book`, `next`, `insure`, `noInsure`, `opt0`…`opt4`) or null. `GameScene` writes it before each tick from taps (`choiceAt` in `game/controls`) and keys (`choiceForKey`); bots and tests write it directly; `game.step` clears it after the systems have run. A system that acts on a choice it is waiting for should treat any other choice as nothing. The scaffold's movement fields (`x`, `y`, `targetX`, `targetY`, `action`) are still on the type and unused: nothing in this game's module list writes them. The scaffold's virtual stick is removed: a touch is forwarded to the scenes as a pointer event and steers nothing.

### `World` (`sim/world.ts`)
`tick`, `time`, `rng` (the only randomness in the sim), `events`, `input`, `phase` (`play` / `over`), `god` (strikes don't count), `run` (`seed`, `score` = XP this lesson, `lives` = strikes left, `time`), `nextId()`, `today` (the day number, injected so the sim never reads a clock), and four pieces of game state, each with one writer:

| State | Type (`sim/types.ts`) | Writer |
|---|---|---|
| `world.table` | `Table`: phase, shoe, dealer, hands, legal actions, pending item, running count | `game/table` |
| `world.lesson` | `Lesson`: the spec, counted hands, decisions, book open / peeked, streak, misses | `game/lesson` |
| `world.memory` | `Memory`: strength, due day, seen, wrong for each of 281 items | `game/lesson` (through `game/srs` functions) |
| `world.prompt` | `Prompt`: the count check or tag on screen | `game/count` |
| `world.run`, `world.phase` | | `game/lesson` |
| `world.input` | | `GameScene`, or the bot / test |

Everyone may read everything. `WorldOptions`: `seed`, `god`, `lessonId`, `spec` (overrides the table's spec; Daily Review), `memory` (copied), `today`.

### Modules (`game/module.ts`, `game/modules.ts`)
Every feature is a `GameModule` exported from its folder's `index.ts`: an optional `init(world)` to subscribe to events, `systems` that run each tick, and `layers` that draw. `SIM_MODULES` is the simulation in system order; headless runs use exactly these. `MODULES` adds presentation behind. `createGame()` (`game/game.ts`) is the only place the order is applied. Every module is already listed (wave 0 put a stub in each folder), so a ticket fills its folder and never edits `modules.ts`.

**System order** (= module order): `lesson` (the director: reads `book`, paces the lesson) → `table` (the round) → `count` (prompts). Presentation after: `tableview`, `bookview`, `controls`, `vig`, `fx`, `juice`, `hud`.

**Draw z:** table felt 0, tray and shoe 10, cards 40, Vig 50, book panel 60, controls 65, fx 70, stamps and ticks 75, walk-out spotlight 90, fx overlay (toasts) 95, HUD 100.

### Feature folders

| Folder | Owns | Commands it exports (everything else goes through events) |
|---|---|---|
| `game/cards` | pure rules engine: shoe, legal actions, dealer rule, settling | functions only |
| `game/srs` | pure scheduler: grading a memory, pools, drawing a cell, cell → ranks | functions only |
| `game/table` | `world.table` and the round's state machine | `newShoe(w, burn)`, `requestDeal(w, plan)`, `abandonRound(w)`, `DealPlan`, `FAIR_DEAL` |
| `game/lesson` | the director: `world.lesson`, `world.memory`, `world.run`, `world.phase` | `startRun(w, startCounted)`, `cashOut(w)` (false, and nothing happens, before the first answer), `summarize(w, completed)` |
| `game/count` | `world.prompt` | `openPrompt(w, req)` |
| `game/tableview` | drawing the table and cards | — |
| `game/bookview` | the in-run book panel | — |
| `game/controls` | buttons: drawing and hit-testing | `choiceAt(w, x, y)`, `choiceForKey(code)` |
| `game/vig` | Vig and his speech bubble | — |
| `game/juice` | stamps, ticks, spotlight, chip cascade | — |
| `game/hud` | top row: progress, strikes, pause | `hudLayout()`, `hudPauseHit(x, y)` |

How a round flows between them: the director calls `requestDeal` → the table emits `handStarted`, `cardDealt`…, waits in `player` for an action, grades it with `content/book.ts` and emits `decisionGraded` → the director updates memory, XP and strikes and emits `itemGraded`, `scoreChanged`, `lifeLost`, `vigSays` → the table plays the dealer and emits `handSettled` and `roundOver` → the director either calls `openPrompt` (and waits for `promptClosed`) or asks for the next deal, or ends the lesson with `runOver`.

### `GameEvents` (`engine/events.ts`)
Modules talk through `world.events`. Dispatch is **synchronous**. Read the file: every event has a comment. Run flow: `runStarted`, `scoreChanged`, `lifeLost`, `runOver`. Table: `shuffled`, `handStarted`, `cardDealt`, `holeRevealed`, `insuranceOffered`, `decisionGraded`, `handSplit`, `handSettled`, `roundOver`. Lesson: `itemGraded`, `bookToggled`, `lessonProgress`, `vigSays`, `walkedOut`. Prompts: `promptOpened`, `promptAnswered`, `promptClosed`. Presentation: `songRequested`, `sfx`, `shake`, `hitstop`, `haptic`, `toast`, `pauseRequested`.

`tests/ids.test.ts` audits ids across the source and `tests/sim/harness.ts` lists every event (`EVENT_TYPES`): add new events to both. The audit's `BUILDING` flag is off: every event must be emitted and heard and every sound played, except the ones its two exact lists name (`hitstop` is emitted by nobody; `insuranceOffered` and `promptOpened` are heard by nobody).

### `Renderer` (`gfx/renderer.ts`)
`sprite(id, x, y, opts?)`, `rect`, `text(str, x, y, { color, align, shadow, font })`, `circle`, plus `offsetY`, `shakeX/Y`, `width`, `height` and the raw `ctx`. Sprite positions are centers, rounded to whole pixels at draw time. A missing sprite id draws nothing.

### Content as data
All tunables live in `src/content/*.ts` as typed `const` records, never inside system code. A balance pass should only touch `content/`.

## Rules of the road

- Import only from `engine/`, `sim/`, `gfx/`, `content/`, `platform/`, and another folder's `index.ts`. Never another feature's internals.
- All sim randomness comes from `world.rng`. `Math.random()` is banned in `src/sim`, `src/game`, `src/content` by lint (`tests/lint-rules.test.ts` proves the rule fires). Presentation code uses its own rng (`createRng(seed + '#fx')`), so drawing can never change the sim.
- The sim runs without a DOM: nothing under `src/sim`, `src/content` or a module's systems may touch `window`, `document` or a canvas at import time or in `update`. Drawing code only runs from `layers`.
- Card positions are presentation: the sim knows which cards are where in a hand, not where they are on screen. `tableview` animates from events.
- Time in the sim is `dt` accumulated into state (`table.phaseT`, `prompt.t`); never a wall clock. The day comes from `world.today`.
- Per-world module state goes in a `WeakMap<World, State>` (or on the world, as a contract change), never in module-level variables: tests build many worlds.
- Sounds: `world.events.emit('sfx', { id, x })`. Ids are the keys of `SFX` in `src/audio/presets.ts`; an unknown id warns once and is silent, so an id can be emitted before its preset lands.
- Songs: `world.events.emit('songRequested', { id })` (ids: `src/audio/songs/index.ts`). Song format: one step string per channel (`p1`, `p2`, `tri`, `noise`), notes like `C4`, `.` rest, `-` hold; see `src/audio/songs/theme.ts`.
- Saves: read and write through `src/meta` (`getSave`, `updateSettings`, `recordLesson`…), never storage directly. Every field is normalized on load, so add fields with defaults.
- Menus extend `MenuScene` (`src/ui/menuScene.ts`); scene changes go through `flow` (`src/scenes/flow.ts`) and `later()`.

## Dev URL flags

Parsed in `src/debug/flags.ts`. Dev builds only, except `?seed`.

| Flag | Effect |
|---|---|
| `?debug` | Hitboxes and the perf readout (FPS, ticks/s, sim / render / frame ms, entity and particle counts) |
| `?perf` | `window.__perf` without drawing anything extra (`?debug` implies it) |
| `?god` | Strikes don't count (`world.god`) |
| `?seed=XXXX` | Seed for the run's RNG (works in production builds too) |
| `?lesson=ID` | Boot straight into that lesson (ids in `src/content/course.ts`: `u1-open` … `u11-test`, `review`, `floor`) |
| `?t=N` | **Jump to moment:** start the lesson with `N` hands already counted (`flow.launch({ lessonId, startT })` → `startRun(world, startT)`), so `?lesson=u1-open&t=19` is one hand from the results. Store screenshots and ad capture depend on it |
| `?day=N` | Shift today's day number by `N` days (streaks, due dates) |
| `?sandbox` | Boot straight into the Floor |
| `?save=fresh` / `?save=mid` / `?save=all` | A throwaway in-memory save: a new player (who gets the intro from PLAY), one partway through unit 4 with a review waiting, or one who has everything (`src/ui/debugSaves.ts`). The stored save is untouched |
| `?mute` | Start with audio muted |
| `?h=480` | Force the logical buffer height (400..520), for HUD layout checks |

## Dev hooks

On `window` in dev builds (`src/main.ts`). **This is a contract**: `e2e/helpers.ts`, `tools/release/screenshots.mjs`, `tools/ads/capture.mjs` and `tools/autopilot.mjs` rely on these names and shapes.

| Hook | Shape |
|---|---|
| `__scene.name()` | Class name of the top scene: `'BootScene'`, `'TitleScene'`, `'IntroScene'`, `'CourseScene'`, `'BookScene'`, `'StatsScene'`, `'GameScene'`, `'PauseOverlay'`, `'SettingsOverlay'`, `'ResultsOverlay'` |
| `__scene.depth()` | Scenes on the stack |
| `__scene.items()` | The top menu's items: `{ id, x, y, w, h, cssX, cssY }[]` (buffer px, plus the CSS-px centre to click); `[]` outside menus |
| `__scene.flow` | The scene router (`flow.launch({ lessonId, seed, startT })`, `flow.title()`, `flow.intro({ page, then })`, `flow.course()`…) |
| `__game.world` | The running `World`, also under a pause or results overlay; `null` in menus |
| `__game.pause()` | `{ cssX, cssY }`: centre of the HUD pause button |
| `__game.buttons()` | What a tap can press right now: `{ id, enabled, x, y, w, h, cssX, cssY, cssW, cssH }[]` (`id` is the `Choice`; rect in buffer px; the CSS-px centre to tap and the CSS-px size). The open prompt's options, or the insurance pair, or the four actions (`enabled` when legal now), and always `book` (the book zone). `[]` in menus |
| `__game.press(choice)` | Queues a `Choice` (`'hit'`, `'stand'`, `'noInsure'`, `'opt2'`, `'next'`…) on the lesson in progress for the next tick, exactly as a tap on that button would. Ignored in menus, under an overlay and once the lesson is over |
| `__game.hint()` | The right `Choice` at this moment (`hintChoice` in `src/game/hint.ts`): the book's action, `'noInsure'`, the right `optN`, `'next'` when a wait can be skipped, or `null` when no press would do anything |
| `__perf()` | With `?perf` or `?debug`: the last one-second window (`fps`, `tps`, `sim`, `render`, `frame` ms and maxima), `entities`, `particles`, and `run` (totals since `__perf.reset()`: `frames`, `ticks`, `sim` ms per tick, `render` ms per frame, `frame`, `frameMax`, `slowFrames` over 50 ms of JavaScript, `lateFrames` over 25 ms after the one before, `intervalMax`) |

**Bot contract** (`tests/sim/bots.ts`; it may be loaded in a browser, so it must not import Node or Vitest): `Bot { name, god, start(w), decide(w) }`, `idleBot()`, `bookBot()`, `godBot()`, `wrongBot()`, `learnerBot(skill, seed?)` (a simulated student with `exportState()` / `importState()`), `SKILLS { novice, typical, expert }`. A bot writes `world.input.choice` in `decide` and draws randomness only from its own rng. The right answer comes from `src/game/hint.ts` (`rightChoice`, `canSkip`, `hintChoice`), the same function behind `__game.hint()`. In the browser GameScene writes `world.input.choice` from its own pending press, so a tool plays through the hooks: `tools/autopilot.mjs` (`installBot`) presses `__game.hint()` with `__game.press()` once a frame, with a human-looking pause before each answer.

## Testing

- Pure logic gets Vitest unit tests beside the source.
- `createHeadlessGame()` (`src/game/game.ts`) builds a DOM-free game: write `game.world.input.choice`, call `game.step(1/60)`, assert on state and events. `createWorld({ lessonId, memory, today })` plus a module's own functions is enough for most unit tests.
- `tests/sim/harness.ts`: `runSim(seed, bot, seconds, { lessonId, spec, memory, today, startT, onTick })` plays a lesson and returns the world, the event log, a determinism hash, the outcome, stats and the memory coming out; `createSimWorld(seed, opts)` builds the world as GameScene does.
- `tests/sim/playthrough.test.ts` plays every lesson id to its end by the book; `tests/sim/course.ts` (`simulateCourse`, `playLesson`, `chooseLesson`) plays a simulated student through days of lessons with the real `recordLesson` and unlock rules, and `tests/sim/course.test.ts` covers it. Both run in `npm run test`.
- `tests/sim/balance.test.ts` holds the design's balance targets over 10 seeds. It is skipped unless `SIM` is set: `npm run test:sim` runs it (about 4 s); `BALANCE_TABLE=<file> npm run test:sim` also writes the balance table as markdown.
- `tests/ids.test.ts` audits event, sfx, song and sprite ids across the source.
- `e2e/smoke.spec.ts`: boots, reaches the title, starts a run by touch, pauses and resumes, reaches results, plays a test through `__game.hint()` / `__game.press()`, with no console errors.
- The touch suite (`e2e/lesson.spec.ts`, `counting.spec.ts`, `menus.spec.ts`, `layout.spec.ts`) plays the real buttons on two phone projects (`iphone`, `pixel`): `e2e/helpers.ts` has `tapChoice`, `playHand`, `playLesson`, `playWhile`, `courseStates`, `results`. Answers always come from `__game.hint()`. The specs run four at a time and wait on game state, never on wall time.
- `e2e/hands.spec.ts`: the two deals the other specs only meet by chance. An insurance offer (`?lesson=u4-open&seed=e2e-4`: the pair of buttons, the hint's answer graded right, the other one wrong) and a split (`?lesson=u5-open&seed=e2e-2`: two hands, both played to the settle). No flag forces a hand: each seed's first deal is the one needed, and the spec asserts that first, so a change to the shoe or the scheduler fails there and calls for a new seed.
- `e2e/perf.spec.ts` (project `perf`, after the other two, alone): 60 rounds of the Floor on autoplay with Chromium's frame-rate cap off, asserting on `__perf().run`: one tick + one render under 4 ms (8 in CI), under 2% slow and late frames, at least 120 uncapped frames a second (60 in CI), no growth in hands or particles. It prints a `PERF {…}` line. `npx playwright test -c e2e/playwright.config.ts --project=perf --no-deps` runs it by itself.

## Tools

- `tools/gallery.html`: every palette, font and sprite, plus sections dropped into `tools/sections/` (each calls `registerGallerySection`). Sprites in any `src/**/*.sprites.ts` appear automatically. Any `tools/*.html` page is built and served without config.
- `tools/audio.html`: mixer, every sfx preset with a pitch slider, songs, a voice-limiter stress test.
- `tools/pwa/`: icons rendered from sprites, the service worker and the Vite plugin that emits both.
- `tools/release/`: store screenshots, feature graphic, App Store Connect scripts, `ios.sh`, `android.sh`. All read the game's identity from `game.config.json` (`config.mjs`).
- `tools/ads/`: `capture.mjs <clip>` films a clip from the dev server on a virtual clock (every frame exactly one 60 Hz frame; audio rendered through an `OfflineAudioContext` on the same clock), with the bot playing; clips are in `clips.mjs`. `edit.mjs` cuts clips to the beat of a music bed and exports 9:16, 1:1 and 16:9 (needs `ffmpeg`); `stills.mjs` composes image ads. Run against `npx vite --port 5141` (or set `SHOT_URL`).

## Deploy

Push to `main` → `.github/workflows/pages.yml` runs lint, test and build and publishes `dist/` to GitHub Pages. `.github/workflows/e2e.yml` runs the browser suite on the same push and on pull requests, as its own workflow: the deploy does not wait for it. There the two phone projects decide the result; the `perf` project runs afterwards and is reported, not enforced, and a failure uploads `test-results/` (the traces) as an artifact. Vite's `base` is `'./'` and every URL in the manifest, service worker and HTML is relative, so the same build works at `https://<user>.github.io/book-smart-blackjack/`, on the LAN and inside the Capacitor shell.
