# Contributing to Tenfold Engine

Thanks for your interest! Bug reports, ideas and pull requests are welcome. Issues and pull requests can be written in
English or Spanish.

## Setup

```bash
git clone https://github.com/Seva41/tenfold.git
cd tenfold
npm install
npx playwright install chromium   # once, for the example check
```

## Checks

Run these before opening a pull request; CI runs the same ones.

```bash
npx tsc --noEmit        # types
npx vitest run          # unit tests
npm run example:check   # plays the example in headless Chromium, also at other resolutions
```

`npm run example` opens the playable example in the browser.

## Ground rules

- **Game-agnostic.** Nothing in `src/` imports anything outside the engine except Phaser (`tests/limite.test.ts`
  checks it). What changes from one game to another comes in through configuration or a parameter.
- **Logic without Phaser stays without Phaser.** Battles, events, map logic, saves and tools must keep running in Node
  (tests, simulators, bots).
- **Determinism.** Seeded battles must give the same results unless a change is meant to affect balance.
  `tests/battle.test.ts` keeps a snapshot of a seeded battle: if it changes by accident, the order of random calls
  changed.
- **Player-facing text** goes in `src/text/locale.ts`, in both the Spanish and English tables (a test checks that they
  have the same keys). Battle messages go in `src/battle/rules.ts` (`DEFAULT_TEXT` and `EN_TEXT`).
- **New hooks** on `GridMapScene` or `TurnBattleScene` are protected methods whose body is the previous behavior, so
  games that don't override them don't change.
- **Language.** Documentation (`README.md`, `docs/`, `CHANGELOG.md`) is in English. Source comments are in Spanish;
  please follow that in the files you touch, or write in English and we'll sort it out in review.
- **Documentation.** A new module or an API change is recorded in the README, the matching page in `docs/` and
  `CHANGELOG.md`.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep the change focused; describe what it does and how you tested it.
3. Make sure the checks above pass.

## Releases

Maintainers bump `version` in `package.json`, add the section to `CHANGELOG.md`, tag `v<version>` and push. CI then
creates the GitHub release and publishes to GitHub Packages; the npm package (`tenfold-engine`) is published with
`npm publish`.
