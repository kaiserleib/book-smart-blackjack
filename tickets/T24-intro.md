# T24 — The intro: what the book is and how the course teaches it
Status: done
Wave: 6 · Depends on: T19, T20 · Blocks: —

## Goal
A first-time player is told what basic strategy is, what the book is and how the course will get it memorized before anything is graded. It exists because a tester sat down, played a hand and was told "wrong" without knowing what they were being graded against.

## Owns
`src/content/intro.ts`, `src/scenes/IntroScene.ts`, and these registrations: `flow.intro` (`src/scenes/flow.ts`), the title's PLAY and HOW IT WORKS (`src/scenes/TitleScene.ts`), `introSeen` (`src/meta/schema.ts`, `src/meta/index.ts`), the gallery's Menus section, the e2e specs that pass through PLAY.

## Read first
`docs/design.md` → "Menus and flow" (the Intro row), "The course", "Spaced repetition".

## Requirements
1. Seven pages in `src/content/intro.ts`: THE GAME, FOUR PLAYS, BASIC STRATEGY, THE BOOK, HOW I GRADE, THE PLAN, IT COMES BACK. Each has Vig's line (4 rows of 29), a figure and body text (rows of 33, at most 11).
2. One example hand throughout (10 and 6 against a 10). Its row, its play and every course number in the text are looked up (`book.ts`, `course.ts`, `srs.ts`), never written out.
3. `IntroScene` is a `MenuScene` with two items, `back` (SKIP on page 1) and `next` (LET'S PLAY on the last page). Esc is `back`.
4. PLAY opens it for a save without `introSeen`; HOW IT WORKS opens it for anyone and returns to the title. Leaving it by either button sets `introSeen`. A save with a finished lesson counts as seen.

## Tests
`src/content/intro.test.ts` (fit, upper case, placeholders, the example comes from the book, the numbers come from the course), `src/meta` tests for `introSeen`, `e2e/menus.spec.ts` and `e2e/lesson.spec.ts` for the flow. Every page is in the gallery's Menus section.

## Acceptance criteria
- [x] A new player's PLAY shows the intro; its last page leads to the course
- [x] SKIP leads to the course; PLAY goes straight there afterwards
- [x] HOW IT WORKS shows it again and returns to the title
- [x] A player with a finished lesson is not shown it
- [x] Every page looked at in the browser at 360×640 and 430×932
- [x] build, test, lint pass; committed

## Out of scope
A guided first hand at the table (hands-on coaching inside `u1-open`); localisation.

## Contracts touched
None of the five contract files.

## Contract changes
- Dev hooks: `__scene.name()` can now be `'IntroScene'`; `flow.intro({ page, then })` is new. Additive.
- Save: `introSeen: boolean`, normalized on load (default false; true when a lesson is finished).
- The title has a fifth item, `intro`; its buttons are 32 px apart instead of 34.

## Notes
- The store screenshots of the title (shot 6) were taken before HOW IT WORKS existed. Retake them with `tools/release/screenshots.mjs` before the next upload.
- The uploaded 1.0.0 (build 1) does not contain this. It needs a new build.
- Not verified on a real phone.
