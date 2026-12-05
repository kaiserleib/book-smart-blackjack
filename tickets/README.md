# Tickets

Each ticket is a self-contained brief for one subagent. Tickets inside a wave run **in parallel**, each in its own git worktree; the coordinator merges a wave before starting the next. Write tickets from `TEMPLATE.md`.

## Waves

```
Wave 0  T00 contracts + stubs                                   (done, by the coordinator)

Wave 1  T01 cards      T02 srs        T03 art kit    T04 vig art + lines   T05 sfx
        T06 music      T07 save       T08 chart      T09 menu theme

Wave 2  T10 table      T11 count      T12 table view T13 controls          T14 vig
        T15 book panel T16 hud        T17 juice

Wave 3  T18 director   T19 menus + flow              T20 book + stats screens

Wave 4  T21 integration, bots, balance

Wave 5  T22 pwa, icon, readme, deploy check   ∥   T23 e2e + perf

Wave 6  T24 intro (after the first tester feedback)
```

**Wave 0 was the coordinator's:** the docs, the contracts (`src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts`), the content tables that everything is graded against (`src/content/`: the book, the rules, the course, the numbers), the palette, table fixtures (`src/sim/fixtures.ts`), and a stub `GameModule` in every feature folder, already listed in `src/game/modules.ts`. A ticket replaces its own stub and never edits the module list, so parallel tickets don't conflict.

| ID | Title | Depends on | Status |
|---|---|---|---|
| T00 | Scaffold, contracts, module stubs | — | done |
| T01 | Cards: the rules engine | T00 | done |
| T02 | SRS: the scheduler | T00 | done |
| T03 | Art kit: cards, chips, table pieces, icons | T00 | done |
| T04 | Vig: his sprites and everything he says | T00 | done |
| T05 | Sound effects | T00 | done |
| T06 | Music: three loops | T00 | done |
| T07 | Save data: memory, progress, streak | T00 | done |
| T08 | The chart widget | T00 | done |
| T09 | Menu theme: felt, panels, buttons, logo | T00 | done |
| T10 | Table: the round | T01, T05 | done |
| T11 | Count checks and the tag drill | T05 | done |
| T12 | Table view: felt, cards, totals | T01, T03 | done |
| T13 | Controls: the buttons | T03, T09 | done |
| T14 | Vig at the table | T04 | done |
| T15 | The book panel | T03, T08 | done |
| T16 | HUD: progress, strikes, pause | T03 | done |
| T17 | Juice: stamps, ticks, spotlight, chips | T03, T05 | done |
| T18 | The director: lessons | T02, T10, T11 | done |
| T19 | Menus and flow: title, course, results | T02, T07, T09, T13, T14 | done |
| T20 | The Book and Stats screens | T07, T08, T09 | done |
| T21 | Integration, bots and balance | all before | done |
| T22 | PWA, icon, README and deploy check | T21 | done |
| T23 | End-to-end tests and performance | T21 | done |
| T24 | The intro: what the book is and how the course teaches it | T19, T20 | done |

## Rules for every ticket

1. Read `CLAUDE.md`, `docs/design.md`, `docs/tech-stack.md` (especially Contracts and Rules of the road), `docs/art-direction.md` if you draw anything, and your ticket. If there is a `tickets/WAVE<N>-NOTES.md` for your wave, read it: it says how the earlier waves' APIs actually landed.
2. Stay inside your ticket's **Owns** paths. Everything else is read-only. If you truly need a change elsewhere, make the smallest additive change and list it under "Contract changes" in your ticket file.
3. Code against the contracts as written. If a contract is wrong, say so in your ticket's notes rather than working around it silently.
4. **The book lives in `src/content/book.ts`.** Never write a strategy answer anywhere else, in code or in a test's expectations, except by looking it up there. (`src/content/book.test.ts` is the one place answers are spelled out.)
5. A stub (`STUB` in a comment) names the ticket that fills it. Code against its exported signatures, not its behavior.
6. Done means: `npm run build`, `npm run test` and `npm run lint` all pass; the acceptance boxes are ticked (and an unticked box says honestly what was not verified); the ticket's `Status:` says `done`; your work is **committed** on your branch (one or a few commits, message starting with the ticket id); and your final message lists what you built, any contract changes, and follow-ups for later tickets.
7. Run `npm run format` before committing: lint checks formatting.
8. Don't push, don't touch other branches, don't install new dependencies.
9. If `node` or `npm` is not found, run `export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH` first.
10. Looking at your work in a browser: `npm run dev -- --port <your port>` and open `http://localhost:<port>/tools/gallery.html?mute` (or `/?mute&…` for the game). Use your own port and your own browser tab, and stop the server when you are done. If no browser tool is available to you, say so in Notes and tick no "looked at it" box.

## Running a ticket with a subagent

See `~/git/game-factory/pipeline/4-build.md`. Each agent makes its own worktree: `git worktree add .claude/worktrees/TNN -b TNN main`, then links `node_modules` from the main checkout. Ticket TNN uses dev-server port 51NN and `E2E_PORT` 51NN+50.

After each wave, the coordinator merges, runs the full suite and `npm run e2e` on the result, updates the table above, and writes `WAVE<N>-NOTES.md` for the next wave.
