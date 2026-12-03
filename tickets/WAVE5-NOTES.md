# Notes for wave 5 (T22, T23)

Wave 4 is merged: read `tickets/T21-integration.md` → Notes first (what changed, the dev hooks, the open follow-ups). `tickets/WAVE2-NOTES.md` says how to look at your work with Playwright screenshots. **Keep scratch files in a subfolder named after your ticket.** The two tickets run in parallel:

- **T22** owns `tools/pwa/**`, `public/**`, `index.html`, `README.md`, `store/listing.md`, `tests/pwa.test.ts`, the Pages workflow, and may delete the unused `icon_life` sprite once the icon no longer draws it (`src/art/`, and its row in `docs/art-direction.md`). It does not touch `e2e/**` or `src/main.ts`; if it writes an offline check, put it in `tools/pwa/` or `tests/`, not in `e2e/`.
- **T23** owns `e2e/**` and may add a dev hook in `src/main.ts`. It does not touch `tools/pwa/**`, `public/**` or `README.md`.
- Dev hooks now exist: `__game.press(choice)`, `__game.hint()`; e2e helpers `hint(page)`, `press(page, choice)`, `playUntil`.
- `cashOut` on the Floor does nothing before the first answer (the pause menu quits instead): T23 should cover it.
- Course buttons scrolled out of view are parked off-screen; scroll or use `flow.launch({ lessonId })`.
- `npm run e2e` will not start while a dev server runs in the same worktree.
