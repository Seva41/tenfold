# Changelog

Tenfold is at 0.x: minor versions may include breaking changes. Each version has its tag `v<version>`.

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
