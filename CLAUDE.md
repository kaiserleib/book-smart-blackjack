# Book Smart Blackjack

A mobile-first blackjack trainer (basic strategy and card counting, taught in lessons with spaced repetition), developed in the browser and wrapped for iOS and Android with Capacitor. Built docs first, contracts before features, then self-contained tickets run in dependency waves by parallel subagents.

**Read before working:**
- `docs/design.md`: game design, numbers, content roster
- `docs/tech-stack.md`: stack, layout, **contracts**, rules of the road, dev flags and hooks
- `docs/art-direction.md`: pixel art rules, palette, sprite id list
- `tickets/README.md`: ticket index, dependency waves, rules for every ticket

Code marked `STUB` is a wave-0 stand-in: it names the ticket that fills it. Don't build on a stub's behavior; build on the contracts.

This machine has no Node on the default PATH. Prefix commands with `export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH` if `node` is not found.

## Conventions
- TypeScript strict. Vite. Vitest. No game framework. Canvas 2D at 240×400 logical px.
- **All art is code.** Sprites are string-grid pixel maps compiled by `src/gfx/sprite.ts`. Don't add image or audio files.
- **Each piece of world state has one writer** (`docs/tech-stack.md` → `World`). Read anything; write only your own.
- **All sim randomness goes through `world.rng`.** Never call `Math.random()` inside `src/sim`, `src/game` or `src/content` (lint enforces this).
- **No allocations in per-tick hot paths.** Use pools and scratch variables, and don't create closures, arrays or option objects per entity per frame.
- **Tunables live in `src/content/`.** Systems read numbers from content definitions.
- **Cross-module communication uses `world.events`.** Don't import another feature folder's internals. Import only from `engine/`, `sim/`, `gfx/`, `content/`, `platform/`, and a folder's `index.ts` exports.
- **The book is in one place.** `src/content/book.ts` is the strategy chart, the hand classifier and the grader. Never restate a chart answer anywhere else in code; look it up.
- **Contracts** (`src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts`, `src/gfx/renderer.ts`, `src/game/module.ts`, and the exported command signatures in `docs/tech-stack.md` → "Feature folders") change only additively. Note any change in your ticket's "Contract changes" section.
- **The dev hooks and the bot interface are contracts too** (`docs/tech-stack.md` → "Dev hooks"): e2e, store screenshots and ad capture depend on them.
- Pointer Events only for input, and mobile constraints always apply (see tech-stack.md, "Mobile-port requirements").
- The game's name, slug and bundle id come from `game.config.json`. Don't hardcode them elsewhere.
- Match the existing code style. Keep comments sparse and explain *why*, not what.

## Commands

```
npm run dev        # vite --host (reachable from phones on the LAN)
npm run build      # tsc --noEmit && vite build
npm run test       # vitest run
npm run test:sim   # headless sim suite with the balance targets
npm run lint       # eslint + prettier --check
npm run format     # prettier --write
npm run e2e        # playwright smoke
```

In a new worktree, run `npm ci` first.

## Definition of done (every ticket)
`npm run build`, `npm run test` and `npm run lint` pass. New logic has Vitest coverage where it is pure. Visual work appears in `tools/gallery.html` (a file in `tools/sections/`) or its own tools page. The ticket's acceptance boxes are ticked, its `Status:` is `done`, and the work is committed. Say plainly what was not verified.
