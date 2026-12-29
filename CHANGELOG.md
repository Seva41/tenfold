# Changelog

Tenfold is at 0.x: minor versions may include breaking changes. Each version has its tag `v<version>`.

## 0.16.0

**New**

- `scenes/battle`: `BattleSceneData` takes an optional `fail`, **called if the battle scene breaks** (an error while it is
  built or in the middle of the battle). Without it nothing changes: the error only reaches the console and `done` is
  never called, which left the map paused forever.

**Fixed**

- `desktop/main.cjs`: **closing the window asks again after a cancelled shutdown**. The permission to close without asking
  used to last until the app quit; now it expires 20 seconds after the system announces the shutdown.
- `desktop/main.cjs`: **closing the window no longer loses progress when the game is slow to answer**. If the page took more
  than two seconds, the app closed without asking. Now a system dialog offers to wait or to quit without saving, and goes
  away if the game answers. Its texts are `frozen`, `frozenDetail` and `wait` in `text` (English by default). If you copied
  the template into your game, copy it again.
- `desktop/main.cjs`: holding F11, Alt+Enter or Ctrl+Cmd+F toggles fullscreen once, not on every key repeat.
- `scenes/map`: removed a line without effect from the `tint` effect.
- `ui/menus/bestiary`: a row's text wider than its column now wraps. It used to drop to the next line, leaving the first
  one empty, and run past the edge of the panel.
- `ui/menus/equip` and `ui/menus/options`: **they fit screens smaller than 1152×648**. At 960×540 the stats, the third slot
  and the last options used to fall outside their panel. Equipment shows fewer cards and slots at a time and scrolls (also
  with more than three slots on any screen, or a very large party), and on narrow portrait screens the stats go below.
  Options bring their rows closer and then scroll. Where they already fit, they look the same. `equipLayout` and
  `optionsLayout` give the measurements.

Battles don't change: seeded ones give the same results as in 0.15.0.

## 0.15.0

**New**

- `ui/menus/member`: `memberSheet`, **a member's sheet**: HP, MP, experience, stats, what they wear and their skills with
  cost, tags and description. Left and right go through the party.
- `ui/menus/formation`: with `sheet` in the store, picking a card asks whether to swap it or view the sheet (the hero,
  who doesn't move, goes straight to the sheet). `fresh` marks who has new skills. Without them, nothing changes.
- `scenes/battle`: **the victory screen shows which stats went up**. When someone levels up, one screen has it all: a row
  per member with the level, each stat and its gain, and what they learned. `memberIcon` is the hook for their faces.
- `rpg/state`: `LevelUp` has `from`, `stats` and `gains`. Skills learned by levelling up stay as new in the save
  (`fresh`) until the player sees them: `isFresh(id, skill)` and `seeSkills(id)`.

**Changed**

- `uiText.battle` no longer has `levelUp` and `learns`: the level-up table uses `levelUps`, `levelRange` and `learned`.

Battles don't change: seeded ones give the same results as in 0.14.0.

## 0.14.0

**New**

- `battle/rules`: `mpGuardDecay`, **guarding can restore less magic each time**. Every time a member recovers magic by
  guarding, the next one in the same battle gives this fraction of the previous one (0.5: 20%, 10%, 5%...). It is 1 by
  default: always the same, as before. Guarding with full magic doesn't count.
- `Battle.guardMp(c)`: how much magic a member would recover by guarding now.
- `scenes/battle`: the `commandHelp(i, battle)` hook, the help text of each command in the bar.

No behavior changes otherwise: seeded battles give the same results as in 0.13.0.

## 0.13.0

**New** (guide: [Drawn cinematics](docs/cinematics.md))

- `render/pixels`: **tools to draw pixel by pixel** from the time alone, without Phaser: smoke, rocks, shockwaves, light,
  sparkles, small drawings written as text, noise and dither, on an image of any size.
- `render/sheet`: `PixelSheet`, an image in the scene that is drawn again on each frame.
- `render/timeline`: `Timeline`, **the clock of a cinematic**. It runs each cue at its second and wakes up whoever waits,
  also if the scene shuts down halfway. `FrameCap` limits how often you draw.
- `scenes/cutaway`: `CutawayScene`, **a cinematic in another map**, on top of the current one and without changing the
  save, and `playCutaway`, which shows it and goes back.
- `map/tiled` (`preloadTiled`, `drawTiled`) and `balloonText` in `map/effects`: what `GridMapScene` did inside, for other
  scenes.
- The example has a cinematic: the rock that closes the path blows up when the block is on the plate.

No behavior changes otherwise: seeded battles give the same results as in 0.12.0.

## 0.12.0

**Desktop template** (copy `desktop/main.cjs` and `desktop/preload.cjs` again to get these)

- **Electron's default menu is gone.** It carried Reload (Ctrl/Cmd+R), which dropped unsaved progress without asking,
  and page zoom. macOS keeps a minimal menu (About, Hide, Quit, Window) and Windows and Linux have none; `cfg.menu`
  sets your own. A zoom left over from before is reset. In an unpackaged app, F12 opens the developer tools.
- **Closing the window asks the game first.** `onCloseRequest(cb)` (`platform/desktop`) registers who decides; the
  window closes when the game calls `quitGame()`, or by itself if nobody registered or the page doesn't answer within
  two seconds. `confirmQuit(message, detail)` is a system dialog for when the game can't ask with its own.
- **If the game's page crashes**, a dialog offers to open it again instead of leaving a dead window.
- `cfg.text` changes the texts of those dialogs (English by default).

**Fixes**

- `battle/battle`: **a summoned enemy takes a letter that's free among the ones still standing**. Fallen ones counted
  too, so in a long fight the ninth summon of a kind was called "… undefined".
- `input/gamepad`: **the gamepad does nothing while the window isn't focused**, and what was held is released. Browsers
  report it to unfocused windows too.
- `input/gamepad`, `render/glyphs`: the key names written in texts and the run/walk notice follow the language
  (`uiText.pad`); they were always in Spanish. A full `UiText` table of your own needs the new `pad` group.
- `audio/sound`: a sound effect that failed to load is tried again next time, and keys pressed while a zone's music is
  decoding no longer skip to its next track.
- `scenes/map`: an auto event that throws isn't run again until the map is entered anew (it repeated every 50 ms
  forever). `MapWorld.autoEvent(skip?)` can leave some out.
- `rpg/state`: `addGold` ignores an amount that isn't a finite number.

No balance change: seeded battles give the same results as in 0.11.1.

## 0.11.1

**Fixes**

- `ui/kit`: **a `list` row that doesn't fit the box shrinks its font** (down to `LIST_MIN_SCALE`, 70 % of the theme
  size) instead of spilling past the right edge, centered on its line. The new `fit(text, maxW)` does the same for any
  one-line text.
- `ui/menus/slots`: the chosen slot shown as the header title (Load / Delete) also fits its box.

No behavior changes otherwise: seeded battles give the same results as in 0.11.0.

## 0.11.0

**New**

- `ui/menus/credits`: **a credit style can be an image**. With `image` (a loaded texture key) and `scale`, the line
  draws that texture, centered, instead of its text: a game logo in the credits. If the texture isn't loaded, the text
  is drawn as before.

No behavior changes otherwise: seeded battles give the same results as in 0.10.1.

## 0.10.1

**Security**

- `desktop/main.cjs`: **`DEFAULT_CSP` turns on Trusted Types** with no policy (`require-trusted-types-for 'script';
  trusted-types 'none'`): writing HTML or code as a string (`innerHTML`, `DOMParser`, `eval`) throws, so an HTML
  injection can't run even if a string reaches a DOM sink. A game that uses Phaser's DOM objects or loads CSS, HTML or
  XML files needs its own policy (`csp`).
- `desktop/main.cjs`: **`createServe` sends the policy with SVG files too**, not only HTML: opened as a document, an SVG
  can run scripts.
- CI: the GitHub Packages release runs `npm publish --ignore-scripts`, like the npm one.

## 0.10.0

**Security**

From a security review of the engine. No change touches combat: seeded battles give the same results as in 0.9.0.

- `rpg/state`: **`readActors(data)`** reads each party member's saved progress validated: only members `actorDef` knows;
  a whole level from 1 to `maxLevel`; finite experience, zero or more; in each slot, an item that member can wear; HP
  and MP from 0 to the maximum (full when missing). Before, the engine validated only what `PartyState` saves, and the
  example copied `actors` with `Object.assign`: a `"__proto__"` key in an edited save replaced a member's prototype and
  bad values left their stats as `NaN`.
- `rpg/state`: **`canEquip(actor, slot, item)`**, what `equippable` and `readActors` use. An item the game doesn't
  know (its `itemDef` returns nothing or throws) can't be worn and no longer breaks `equippable`.
- `save/sanitize`: **`UNSAFE_KEYS` covers everything a plain object inherits** (`constructor`, `hasOwnProperty`,
  `toString`...), not only `__proto__`, `constructor` and `prototype`: `record` no longer copies a key that hides an
  inherited method. New **`own(record, key)`** (an own key's value, never an inherited one) and **`safeKey`**. `str`
  no longer cuts a character in two.
- `events/interp` and `rpg/state`: switches, variables, self switches, items, party members and custom commands are
  looked up by own keys only. Before, a switch called `constructor` that nobody set was on, `varValue('toString')`
  returned a function and a custom command `{ t: 'toString' }` ran as if it had a handler. A party member called like
  something inherited doesn't exist. A `loop` whose `max` isn't a finite number uses the default cap.
- `text/markup`: the hero's name and the money's name are inserted as they are. A name like `$'` used to be read as a
  replacement pattern and repeated the rest of the line.
- `save/slots`: a slot whose `savedAt` isn't a finite number reads as 0. With `Infinity` it was always the latest and the
  autosave was always "at risk".
- `desktop/main.cjs`:
  - every response carries `X-Content-Type-Options: nosniff`, and HTML carries a content security policy
    (`DEFAULT_CSP`, the one the guide recommended plus `object-src`, `frame-src`, `worker-src`, `base-uri` and
    `form-action`; another one with `csp`, none with `csp: false`);
  - only `GET` and `HEAD` are answered;
  - a symbolic link inside `dist` can't serve a file from outside;
  - `app.enableSandbox()`: every window is sandboxed;
  - `cfg.ipc` receives a third argument, `game`, whose `on` and `handle` only let the game's main page through;
  - `createServe(dist, { csp })` is exported with `DEFAULT_CSP`, and Electron is loaded inside `createDesktopApp`, so
    the protocol can be tested in Node (`tests/desktop.test.ts`).

  If you copied the template, copy it again; your `ipc` callback keeps working.
- The example reads its save with `readParty`, `readActors` and `record`, and clamps the position to the map.
- CI: actions pinned by commit SHA, checkouts without stored credentials, and each `v*` tag published to npm with
  Trusted Publishing and provenance. Dependabot waits a few days before proposing a fresh release.

**Breaking**

- `UNSAFE_KEYS` is larger: a saved key such as `toString` or `valueOf` is now dropped by `record`.
- The template's built-in channels answer frames that aren't the game with `null` (`fullscreen:get`) or a rejected
  `invoke` (`fullscreen:toggle`), instead of `false`.

## 0.9.0

**Phaser 4.3**

- Requires Phaser **4.3** (`peerDependencies.phaser` is `^4.3.0`). Types, tests and the example pass unchanged.
- Phaser 4.3 draws circles, arcs, rounded rectangles and stroked paths as signed distance fields (`render.sdfShapes`,
  on by default). In pixel art (`antialias: false`) their edge is hard, but an odd-width stroke on whole coordinates
  has its edge exactly on the pixel centers, which then come out at 50 %: a 3 px border gained a half-transparent row
  on each side. The example and the README now create the game with `render: { sdfShapes: false }`, which draws shapes
  as triangles, crisp as before; that is the recommended setting for pixel art.
- `render/graphics`: arcs are written as points only when they help, with WebGL and `sdfShapes: false` (Phaser then goes
  back to 100 points per arc). With SDF shapes on, Phaser needs the arc commands to recognise a rounded rectangle and
  draw it as one quad, and Canvas 2D uses `context.arc`, so arcs are left alone there. `render/arcs` exports
  `arcsAsPoints(renderer)`, which makes that choice.
- The other Phaser patches in `render/graphics` (whole text heights, the text shadow color, vertex rounding with zoom,
  `image-rendering`) are still needed in 4.3 and apply unchanged.

With `sdfShapes: false`, menus and battles draw the same pixels as with 4.2.1. In a game's performance check, battle
CPU per frame went from ~0.8 ms to ~0.6–0.7 ms. With SDF shapes on it was ~0.5 ms, at the cost of the soft edges
above. Seeded battles give the same results as in 0.8.1.

## 0.8.1

- The package is published on npm as **`tenfold-engine`** (`npm install --save-dev tenfold-engine`); `tenfold` was
  taken. Imports become `tenfold-engine/battle/battle` and so on. A game can keep `tenfold/...` imports with an npm
  alias: `"tenfold": "npm:tenfold-engine@^0.8.1"`.
- `package.json` adds keywords, homepage, issues and the minimum Node version (20.19).
- The guide's imports use `tenfold-engine/...`; the README explains installing from npm, from GitHub and with an alias.

No code changes: seeded battles give the same results as in 0.8.0.

## 0.8.0

**New**

- `scenes/splash`: `style: 'logo'` shows the engine's logo large with its name centered below, instead of the seal.
  `engineMark` draws that logo and name in any scene.
- `scenes/battle`: `layout` and `minLayout`. On a screen smaller than 960×540 in either direction, or portrait, the
  scene draws on a larger area and the camera zooms out to fit it, so nothing overlaps. Larger screens don't change.
- `scenes/battle`: without icon art, the command bar shows each command's initial instead of empty buttons.
- Continuous integration with GitHub Actions: types, tests and the example played in Chromium on every push and pull
  request.
- The example is now in English (`examples/basic/`, with `setLocale('en')` and the English battle rules), takes
  `?size=WxH` to build the game at another resolution, and its check (`tools/check-example.ts`) also plays a battle at
  1280×720, 640×360 and 540×960.

**Fixed**

- The splash seal's text ("hecho con…") was written in the code; it now comes from `uiText.splash.madeWith`, so it is
  "made with…" in English.
- `scenes/battle`: on a narrow screen the command help no longer covers the turn order.
- The 0.7.0 commit included the example's screenshots by mistake; they are gone and ignored.

**Changed**

- The example moved from `examples/basico/` to `examples/basic/` and its query parameter from `?semilla=` to `?seed=`.
- `TurnBattleScene`'s default `battleConfig` scales from `this.layout` instead of the screen size. A game that
  overrides it with `this.scale.width` keeps working on screens of at least 960×540.

**No behavior changes**: seeded battles give the same results as in 0.7.0.

## 0.7.0

**New**

- `scenes/title`: `TitleScene`, an abstract title scene.
  - It draws the background, the game's name and version, and the title menu.
  - Your game gives it the `UiKit`, a store with its saves, and `start(slot)`.
  - Hooks: `queueAssets`, `draw`, `onOpen` and `openUi`.
- `ui/menus/title`:
  - `titleMenu`: Continue, New game, Options, Credits and Quit. It asks before replacing an autosave with progress no
    slot has, and says so when a slot can't be read.
  - `confirmLeave`: Save, Leave without saving or Cancel before returning to the title.
- `ui/menus/debug`: `debugMenu`, a debug menu with an info box.
  - Ready-made entries: `toggleEntry`, `buttonsEntry` (which gamepad the texts show) and `fpsEntry`.
  - `pickFrom` and `flagsMenu` (every switch, flipped with accept).
- `dev/debug` (without Phaser): `flagsUsed`, `arrivalOf` (where to land when teleporting) and `findScene` (the
  cutscene that contains a line, to replay it).
- `platform/desktop`: `isDesktop`, `canQuit` and `quitGame`, for the desktop app's bridge.
- `node/capture`: `openGame` starts Vite and Chromium with Playwright to play the game from a script and take
  screenshots (`press`, `keys`, `hold`, `until`, `shot`). With `storage` (saves and settings before the first load)
  and `asPlayer` (scenes skipped in tests, like the splash, show). `parseArgs` reads a tool's arguments.
- `desktop/`: an Electron template (`createDesktopApp` and its preload).
  - The game is served from `app://game/`, with sandbox, `contextIsolation` and no navigation.
  - It denies every permission except fullscreen and allows a single instance.
  - The bridge gives the game the window's fullscreen and quitting.
- `uiText` adds the `title` and `debug` groups, in Spanish and English.
- `package.json`: exports `tenfold/node/*` and `tenfold/desktop/*`. Playwright and Vite are optional peer
  dependencies.
- The example adds a title with Continue and a debug menu on F9 (teleport, no random battles, heal, gold, fps), and
  its check loads a saved game.
- The README and the guide in `docs/` are now in English, with new pages for the debug menu and the desktop app.

**Changed**

- Guide pages were renamed to English (`combate.md` → `battles.md`, and so on).

**No behavior changes**: seeded battles give the same results as in 0.6.0.

## 0.6.0

**New**

- `scenes/battle`: `TurnBattleScene`, a drawn battle scene.
  - It shows the turn order, the party cards, the command bar with icons, the boss bar with phases, plates with
    shield and weaknesses, the status screen and the victory screen.
  - Art, sounds, effects and tutorials go in hooks.
  - `BattleSceneConfig` and `scaleConfig` scale it to other screen sizes.
- `ui/menus/*`: full menus over a store with the game's data.
  - Items, equipment, formation and shop.
  - Save and load slots, and options with slider, toggle, cycle and action rows.
  - Naming with an on-screen keyboard.
  - Bestiary, travel map with fog, and credits.
- `ui/card` (`infoCard`, tutorial cards) and `ui/zone` (`ZoneBanner`, the zone name on arrival).
- `UiKit`:
  - new methods `ask`, `okOrCancel`, `wait`, `shade`, `keyLabel`, `rich`, `para`, `bar` and `sound`;
  - the theme adds colors (`faint`, `body`, `soft`, `good`, `bad`, `info`), fills (`fill`), `shade`, and the
    `error` and `done` sounds.
- `text/locale`: the engine's texts in Spanish and English (`uiText`, `setLocale`, with partial changes on top).
- Battle texts in English:
  - `EN_TEXT` and `EN_STATUSES` in `battle/rules`;
  - `MENU_BATTLE_TEXT_EN` and `describeEventEn` in `ui/battle`.
- `battle/bestiary`: `createBestiary` keeps track of what was seen, defeated and discovered about each enemy, and the
  progress.
- `battle/auto`: `autoAction`, an automatic player for simulating and balancing.
- `battle/gauntlet`: `runGauntlet`, back-to-back battles with a bench.
- `battle/battle`: `battleCatalog()` returns the current catalog.
- `map/ambient`: animated surroundings.
  - Water, lava and poison.
  - Leaves, butterflies, weather and clouds.
- `scenes/splash`: `SplashScene`, the splash screen, and the engine's seal `madeWith`.
- `engine`: `ENGINE_NAME`, without Phaser.
- Tools:
  - `dev/walker`: an automatic story walker;
  - `dev/lint`: map checks;
  - `dev/autotile`: 47-piece autotile;
  - `audio/synth` and `audio/compose`: music from code.
- The example adds the splash, the battle scene, the items, formation and bestiary menus, and the zone name.
- The guide moves from the README to `docs/`, one file per topic.

**No behavior changes**: seeded battles give the same results as in 0.5.0.

## 0.5.0

- `scenes/map`: `GridMapScene`, a tile map scene to extend with hooks.
- `scenes/ui`: `UiScene` with the `UiKit`. `scenes/host`: `createHost` builds the events' `Host`.
- `ui/battle`: a menu-driven battle interface (`menuBattleIO`, `describeEvent`).
- `map/codemap`: maps written as characters (`parseCodeMap`, `drawCodeMap`).
- Events: the `battle` command has `win`, `lose` and `escape` branches; `walkCmds` walks them.
- `framesToMs` without rounding error.
- `examples/basico`: a small game made only with the engine (`npm run example`, `npm run example:check`).

## 0.4.0

- `ui/kit`: `UiKit` with dialogue in boxes, lists with a cursor, choices, confirmations and toasts.
- `ui/keys`: menu keys (`MenuInput`, `MENU_KEYS`).
- `ui/theme`: the theme (`DEFAULT_THEME`, `resolveTheme`).

## 0.3.0

- Battles:
  - rules and texts configurable per game or per battle (`battle/rules`, `DEFAULT_RULES`);
  - open elements and status effects;
  - catalog per battle, and `new Battle({ ... })` with named options.
- Events:
  - `gold`, `all`, `any` and `not` conditions, and `checkCond`;
  - `var` with `mul`, `div`, `mod` and `rand`;
  - `loop` and `break`;
  - `createInterpreter` with a handler per command.
- Save and progress:
  - `rpg/state` (`PartyState`, `RpgState`) and `rpg/progress` (`createProgression`);
  - save slots with a cache, and `dirtyTracker`;
  - `save/sanitize` to check what was read.
- Map:
  - `MapWorld`: passability, current pages, triggers, blocks, plates, ice and wandering;
  - encounters;
  - `GridActor` and `stepActor`;
  - fades and camera;
  - `ActionInput` with a press queue.

## 0.2.0

- Phaser 4.2.1.
- Everything is drawn on whole pixels, also with zoom.

## 0.1.0

- First version: battles, events, text, sound, settings, gamepad and the Phaser patches.
