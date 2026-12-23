<p align="center">
  <img src="src/brand/logo-256.png" alt="Tenfold Engine logo: a fan with ten folds" width="128" height="128">
</p>

<h1 align="center">Tenfold Engine</h1>

<p align="center">
  <strong>A 2D turn-based RPG engine in TypeScript, built on Phaser 4.</strong><br>
  Battles with shields and breaks, tile maps, scripted events, saves and progression, text with drawn buttons,
  zone music and gamepad support.
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-2f6feb"></a>
  <a href="https://github.com/Seva41/tenfold/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Seva41/tenfold/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://www.npmjs.com/package/tenfold-engine"><img alt="npm" src="https://img.shields.io/npm/v/tenfold-engine?color=e8803a"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white">
  <img alt="Phaser 4" src="https://img.shields.io/badge/Phaser-4.3-8a2be2">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#example">Example</a> ·
  <a href="#modules">Modules</a> ·
  <a href="docs/README.md">Guide</a> ·
  <a href="#development">Development</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

Tenfold gathers what a turn-based RPG needs and what doesn't change from one game to the next:

- battles;
- the tile map;
- the event interpreter;
- the save and the party's progression;
- the UI, the text and the sound;
- the settings and the controls.

Your game supplies the data (enemies, skills, maps, story) and the scenes, and hands them to the engine through
configuration. The engine never imports anything from your game.

It ships as uncompiled TypeScript. Your project's bundler (Vite, for example) compiles it along with the rest of your
code, so you can read it, debug it and step through it as if it were your own.

> [!NOTE]
> Tenfold is under active development (0.x), so minor versions may break compatibility. Always pin a tag when you
> install it. Each version's changes are in the [CHANGELOG](CHANGELOG.md).
>
> The engine's player-facing texts come in Spanish and English ([Localization](docs/localization.md)). The playable
> example is in English; source comments are in Spanish.

## Features

**Turn-based battles** · `battle/`
- Turns by agility, with the next round's order known in advance.
- Shields and breaks: break an enemy's guard and it loses the rest of this round and the next.
- Charged attacks, announced a turn ahead, that can be interrupted. Both enemies and the party use them.
- Bosses with phases that change their actions, weaknesses or shield, or call reinforcements, at certain HP thresholds.
- Status effects (poison, sleep, silence, stun), buffs that stack in layers, taunt and steal.
- Fallen allies get back up on their own, or a bench swaps in replacements for back-to-back battles.
- Bestiary:
  - weaknesses and resistances found;
  - how many times each enemy was seen and beaten;
  - completion progress.
- An auto player for simulation and balancing, and back-to-back battle series with a bench (arenas, towers).
- Every balance number and every text can be changed per game or per battle, and your game can add its own elements
  and status effects.
- Deterministic with a seed: the same battle with the same seed always plays out the same way, so you can simulate
  thousands of fights to balance your game.

**Events** · `events/`
- An event language as data:
  - pages with conditions;
  - dialogue, choices, branches and loops;
  - switches, variables, items, gold and party changes;
  - transfers, move routes, battles, shops, tutorials and more.
- Compound conditions (all, any, none) over switches, variables, gold, items and the party.
- Typed custom commands for your game, with one handler per command, without touching the engine.

**Tile map** · `map/`, `input/actions`
- Collision per tile side, events that block or can be walked through, and pages that update with the save.
- Event triggers:
  - on the action button (also across a counter);
  - on touch or when stepped on;
  - autorun and parallel.
- Pushable blocks, pressure plates they press, ice floors that slide you until you hit something, and wandering
  characters.
- A random encounter counter per region.
- Tile-based characters in Phaser: a shadow, depth by row and steps that chain without stutter.
- Keyboard (and gamepad) actions with a press queue that neither drops quick taps nor counts key repeat.
- Maps from Tiled, or written as characters in code, with no editor.

**Base scenes** · `scenes/`
- A map scene ready to extend.
  - It loads the map, moves the player and triggers events.
  - It pushes blocks, slides on ice and counts random battles.
  - It handles transfers, move routes, balloons and effects.
  - Your game changes whatever it wants through hooks.
- A UI scene with the components, and a `Host` built from both: a minimal game runs without writing the visible layer
  of its events.
- A drawn battle scene:
  - turn order, party cards and a command bar with icons;
  - a boss bar with phases, and plates with shield and weaknesses;
  - a status screen and a victory screen.

  Your game supplies the art, sounds and tutorials through hooks.
- A menu-driven battle UI, to play battles before you draw anything.
- Cinematics drawn pixel by pixel: smoke, rocks, shockwaves and light from code, a clock with cues, and a scene that
  shows another map on top of the current one and goes back.
- A splash screen that loads while it shows: the "made with Tenfold Engine" seal, or the logo large with the name.
- A title scene with Continue, New game, Options, Credits and, in a desktop app, Quit.

**Save and progression** · `save/`, `rpg/`
- A base state with switches, variables, gold, items and an active and reserve party, ready for events.
- Levels, experience, stats with equipment and skills by level, on your own curve.
- Building the party for a battle, saving how it ended and sharing out experience, gold and loot.
- Save slots with an autosave, an unsaved-progress warning and cached reads.
- Validation of saved data: a broken or tampered save doesn't break the game.

**UI** · `ui/`
- Paged dialogue boxes with a face, a speaker name, colored text and drawn buttons, wrapped into lines and boxes
  automatically.
- Lists with a cursor and scrolling, disabled options, choices over the dialogue, yes/no questions and toasts.
- Everything waits for the player with `await` and looks like your game: font, colors, panels, sizes and sounds in a
  theme.
- Complete menus that only ask for your data:
  - items in tabs, equipment with comparison, formation and shop;
  - save slots, options and name entry with an on-screen keyboard;
  - bestiary, travel map with fog, and credits.
- Tutorial cards and the zone name on entry.
- A debug menu with ready-made entries (toggles, on-screen buttons, FPS counter, switches) and helpers to teleport and
  replay scenes.

**Text** · `text/`, `render/`
- RPG Maker–style text codes, with colored runs and line wrapping:
  - `\C[n]` for color;
  - `\N[1]` for the hero;
  - `\G` for the currency.
- Drawn buttons in any text: `{ok}` shows as the Enter key or as the A, ✕ or B button, depending on what the player
  used last.
- Missing Spanish opening marks (¡ and ¿) added automatically.
- The engine's texts in Spanish and English, with individual overrides on top.

**Sound** · `audio/`
- Zone music with seamless loops that resumes where it left off when you return to a zone.
- A memory cap for decoded music, sound effects with aliases, and master, music and effects volume channels.

**Animated surroundings** · `map/ambient`
- Ripples and glints on water, bubbles in lava, falling leaves and butterflies.
- Weather (snow, ash, sand, dust, embers) and cloud shadows.
- Only inside the camera, and capped.

**Platform and controls** · `platform/`, `input/`, `desktop/`
- Xbox, PlayStation or Nintendo gamepads turned into keys, with each brand's button style.
- Fullscreen in the browser and in Electron.
- A hardened Electron desktop app template:
  - served from `app://` with a content security policy, with sandbox and locked navigation;
  - IPC that only the game's main page reaches;
  - a single running copy;
  - fullscreen and Quit through a minimal bridge.
- Saved settings that are validated when read.
- The mouse pointer hides itself when it isn't being used.

**Performance and crispness in Phaser** · `render/`
- Arcs with just enough points when shapes are drawn as triangles (`render: { sdfShapes: false }`, the setting for
  pixel art): in a UI full of rounded rectangles, the frame went from ~5 to ~0.7 ms of CPU.
- Crisp pixel art, also with zoom.
- Text height that doesn't cut descenders in Firefox, and no console errors from the text shadow or `image-rendering`.
- A live-selectable FPS cap with tolerance that keeps the same speed on 30 to 240 Hz displays.
- An FPS counter that detects the display's refresh rate.

**Tools** · `dev/`, `node/`, `audio/synth`, `audio/compose`
- A bot that plays through your story without graphics and saves checkpoints.
- Map checks: events and transfers you can't reach, and edges that lead nowhere.
- Headless Chromium captures and smoke tests of your game.
- 47-piece autotiling read from a tileset's pixels.
- A synthesizer and an arranger to compose music in code, with seamless loops.

## Installation

You need **Phaser 4** and a bundler that compiles TypeScript (Vite does it with no configuration). The package is
`tenfold-engine` on npm:

```bash
npm install --save-dev phaser tenfold-engine
```

```json
"devDependencies": {
  "phaser": "^4.3.0",
  "tenfold-engine": "^0.9.0"
}
```

You can also install a tag straight from GitHub (`"tenfold-engine": "github:Seva41/tenfold#v0.9.0"`). To import it
under a shorter name, use an npm alias: with `"tenfold": "npm:tenfold-engine@^0.9.0"`, your imports are
`tenfold/battle/battle`.

| Tool | What you need |
| --- | --- |
| **TypeScript** | `"moduleResolution": "bundler"`, so it reads the `exports` field of `package.json`. |
| **Vite** | Nothing. If you work with a local copy of the engine linked into your game, add `resolve: { dedupe: ['phaser'] }` so it uses your project's Phaser and not the one in its own folder. |
| **Vitest** | Vitest doesn't transform TypeScript from `node_modules`: add `test: { server: { deps: { inline: ['tenfold-engine'] } } }` (or the alias you import it by). |
| **Electron** | Put Tenfold in `devDependencies`: it goes inside the bundle and electron-builder doesn't copy it separately. For the desktop template, see [Desktop app](docs/desktop.md). |
| **Playwright** | Only for the capture tools (`tenfold-engine/node/capture`): `npx playwright install chromium` once. |

## Quick start

Every file in `src/` is imported by its path, without the extension: `tenfold-engine/battle/battle`,
`tenfold-engine/events/interp`.

**1. Entry point.** Three modules are loaded for their side effects, and the FPS cap is installed right after creating
the game:

```ts
import Phaser from 'phaser';
import 'tenfold-engine/render/graphics';   // Phaser patches: arcs, text, whole pixels (docs/platform.md)
import 'tenfold-engine/input/gamepad';     // the gamepad arrives as keys
import 'tenfold-engine/input/pointer';     // the pointer hides when unused
import { installFrameLimiter } from 'tenfold-engine/render/framerate';

// sdfShapes: false keeps odd-width strokes crisp in pixel art (Phaser 4.3 draws shapes as SDF by default).
const game = new Phaser.Game({ type: Phaser.AUTO, pixelArt: true, render: { sdfShapes: false }, scene: [/* your scenes */] });
// `settings`: your saved options (see docs/sound-and-settings.md). 0 = uncapped; read on every refresh.
installFrameLimiter(game, () => settings.data.fpsLimit);
```

**2. A battle.** You hand over your data once and play each battle with a `BattleIO`, which draws what happens and asks
for the player's actions:

```ts
import { Battle, makeEnemy, runBattle, seeded, setBattleCatalog, type BattleIO } from 'tenfold-engine/battle/battle';

setBattleCatalog({ enemies, skills, item: id => items[id], enemyStats, enemyExp, enemyGold });

const foes = [makeEnemy('slime', 3, 0, ' A'), makeEnemy('slime', 3, 1, ' B')];
const battle = new Battle({ party, enemies: foes, rng: seeded(42), items: inventory });

const io: BattleIO = {
  choose: async (actor, b) => ({ kind: 'skill', skill: 'attack', target: b.living('enemy')[0] }),
  show: async events => { /* damage, statuses, KOs, phases… */ },
};
const result = await runBattle(battle, io); // 'win' | 'lose' | 'escape'
```

**3. An event.** Events are data; the interpreter runs them against your save state (`EventState`) and your visible
layer (`Host`):

```ts
import { activePage, run } from 'tenfold-engine/events/interp';
import type { Cmd } from 'tenfold-engine/events/dsl';

const guard: Cmd[] = [
  { t: 'say', who: 'Guard', text: 'Do you have the key?' },
  { t: 'if', cond: { k: 'item', id: 'key', v: true },
    then: [{ t: 'self', key: 'A', v: true }, { t: 'transfer', map: 12, x: 5, y: 9 }],
    else: [{ t: 'say', who: 'Guard', text: 'No key, no entry.' }] },
];

const page = activePage(event, state, map); // the last page whose conditions hold
if (page) await run(page.cmds, { state, host, map, event: event.id });
```

## Example

`examples/basic/` is a small game made only with the engine, with art drawn in code (no image files):

- a village with an elder who wanders;
- a chest and a companion who joins;
- a block you push onto a pressure plate to open the way, with a short drawn cinematic;
- a house with a bed to rest and save;
- tall grass with random battles, and a boss with a phase.

In about 700 lines it shows:

- the splash, the title and the base scenes;
- maps written as characters and `createHost`;
- the battle scene and the bestiary;
- the item, formation, bestiary and debug menus, and the zone name;
- `RpgState` with `createProgression`, and save slots.

It runs in English (`setLocale('en')` and the English battle rules). With `?size=1280x720` in the URL (any size,
portrait too) the game is built at that resolution.

```bash
npm install
npm run example         # opens it with Vite; ?seed=N in the URL repeats the same battles
npm run example:check   # plays it in headless Chromium at several resolutions and saves captures to example-shots/
                        # (first: npx playwright install chromium)
```

| File | Contents |
| --- | --- |
| `data.ts` | Skills, enemies, items, party members, the level curve, the save, the maps and their events. |
| `scenes.ts` | The event host, the splash, the title, the battle, the UI scene (with its menu and debug menu) and the map scene. |
| `art.ts` | Tiles and characters drawn on a canvas. |
| `cinematic.ts` | The drawings of the cinematic: a rock that blows up. |
| `main.ts` | The Phaser game with the engine's patches. |

## Modules

| Path | Contents | Uses Phaser |
| --- | --- | :---: |
| `battle/battle`, `battle/types` | The full battle system and its data types: stats, elements, effects, skills, enemies, items, party members. | no |
| `battle/rules` | Default battle rules and texts (`DEFAULT_RULES`, `DEFAULT_STATUSES`) and English ones (`EN_TEXT`, `EN_STATUSES`). | no |
| `battle/bestiary`, `battle/auto`, `battle/gauntlet` | Bestiary and completion; auto player; back-to-back battles with a bench. | no |
| `events/dsl`, `events/interp`, `events/worldmap` | Event language, interpreter, and where each map sits on the world map. | no |
| `map/grid`, `map/world` | Directions and per-side collision; the live map (events, passability, triggers, blocks, ice, encounters). | no |
| `map/actor`, `map/effects`, `map/tiled` | Tile-based character with shadow and depth, the animated step; fades, camera and balloons; loading and drawing Tiled maps. | yes |
| `map/ambient` | Animated surroundings: water, lava, leaves, butterflies, weather and clouds. | yes |
| `map/codemap` | Maps written as characters: `parseCodeMap` (no Phaser) and `drawCodeMap`. | partly |
| `scenes/map`, `scenes/ui`, `scenes/host` | Map scene (`GridMapScene`) and UI scene (`UiScene`) to extend, and the events' `Host` built from them. | yes |
| `scenes/battle` | Drawn battle scene (`TurnBattleScene`), with its configuration and hooks. | yes |
| `scenes/cutaway` | A cinematic in another map (`CutawayScene`, `playCutaway`). | yes |
| `render/pixels`, `render/timeline` | Pixel-by-pixel drawing tools; the clock of a cinematic with its cues (`Timeline`) and a drawing cap (`FrameCap`). | no |
| `render/sheet` | An image in the scene drawn again on each frame (`PixelSheet`). | yes |
| `scenes/splash`, `scenes/title` | Splash screen (`SplashScene`), engine seal (`madeWith`) and large logo (`engineMark`); title scene (`TitleScene`). | yes |
| `rpg/state`, `rpg/progress` | Base save state (`PartyState`, `RpgState`) and level curve (`createProgression`). | no |
| `save/slots`, `save/sanitize` | Save slots and validation of what is read (never inherited keys such as `__proto__` or `constructor`). | no |
| `text/markup`, `text/spanish` | Text codes in colored runs and line wrapping; Spanish opening marks. | no |
| `text/locale` | The engine's texts in Spanish and English (`uiText`, `setLocale`). | no |
| `audio/sound` | Zone music and sound effects with Web Audio. | no |
| `audio/synth`, `audio/compose` | Synthesizer and arranger to compose music in code. | no |
| `platform/settings`, `platform/fullscreen`, `platform/desktop` | Settings in `localStorage`; fullscreen in the browser and in Electron; the desktop app bridge (`canQuit`, `quitGame`, `onCloseRequest`, `confirmQuit`). | no |
| `input/gamepad`, `input/pointer` | Gamepad as synthetic keys; a pointer that hides. | no |
| `input/actions` | Actions with their keys and a press queue. | yes |
| `ui/kit`, `ui/keys`, `ui/theme` | Dialogue, lists, choices, confirmations and toasts; menu keys; theme. | yes |
| `ui/card`, `ui/zone` | Centered card (tutorials) and the zone name on entry. | yes |
| `ui/menus/*` | Complete menus: `items`, `equip`, `formation`, `member`, `shop`, `slots`, `options`, `name`, `bestiary`, `travel`, `credits`, `title`, `debug`. | yes |
| `ui/battle` | Menu-driven battle UI on `UiKit` (`menuBattleIO`) and the narration of what happens (`describeEvent`). | yes |
| `render/richtext`, `render/glyphs` | Colored text and drawn buttons. | yes |
| `render/graphics`, `render/arcs`, `render/textmetrics` | Phaser patches: arcs (`arcsAsPoints`), text height and shadow, whole pixels with zoom, `image-rendering`. | yes |
| `render/framerate`, `render/fps` | FPS cap and counter. | yes |
| `dev/walker`, `dev/lint`, `dev/autotile`, `dev/debug` | Tools: automatic story playthrough, map checks, autotile, and what a debug menu needs from the events. | no |
| `engine` | The engine's name (`ENGINE_NAME`). | no |
| `node/capture` | Headless Chromium captures and smoke tests (Node only; needs Playwright and Vite). | — |
| `desktop/main.cjs`, `desktop/preload.cjs` | Electron desktop app template (Electron main process and preload). | — |
| `brand/*` | The logo as SVG and as 512, 256, 128 and 64 px PNGs. | — |

What doesn't use Phaser also runs in Node. You can test your game's logic, simulate battles or play through the story
with a bot, without a browser.

## Guide

The guide lives in [`docs/`](docs/README.md), one file per topic:

- Battles:
  - [Battles](docs/battles.md)
  - [Battle scene](docs/battle-scene.md)
  - [Game systems](docs/systems.md)
- Events and saves:
  - [Events and custom commands](docs/events.md)
  - [Save, progression and slots](docs/save-and-progress.md)
- Map and scenes:
  - [Tile map](docs/map.md)
  - [Base scenes](docs/scenes.md)
  - [Title, splash and surroundings](docs/title-splash-ambient.md)
  - [Drawn cinematics](docs/cinematics.md)
- Interface and text:
  - [UI](docs/ui.md)
  - [Menus](docs/menus.md)
  - [Debug menu](docs/debug.md)
  - [Text and buttons](docs/text.md)
  - [Localization](docs/localization.md)
- Sound, platform and tools:
  - [Sound and settings](docs/sound-and-settings.md)
  - [Phaser patches, FPS, gamepad and CSS](docs/platform.md)
  - [Desktop app](docs/desktop.md)
  - [Tools](docs/tools.md)

## Principles

- **No dependencies on your game.** Nothing in `src/` imports from outside except Phaser and other engine files
  (`tests/limite.test.ts` checks it). What changes from game to game comes in through configuration or parameters.
- **Logic without Phaser.** Battles, events, the map, the save, text and settings are plain TypeScript: they are
  tested and simulated in Node.
- **Determinism.** Battles only use the generator you pass in (`seeded(seed)`). A change that shouldn't affect balance
  leaves your simulators' output identical.
- **Code in plain sight.** No build and no minification: what runs is what you read.

## Roadmap

- [x] Battle balance numbers, texts, elements and status effects configurable per game.
- [x] Battle party building and experience curve as optional modules.
- [x] Save state, save slots and tile map logic.
- [x] UI components: dialogue box with choices, lists and menus with a cursor.
- [x] Base map and UI scenes, a `Host` built from them and a menu-driven battle UI.
- [x] A playable example (`examples/basic`), in English and checked at several resolutions.
- [x] A drawn battle scene: turn order, party cards, command bar, boss bar with phases.
- [x] Complete menus: items, equipment, formation, shop, slots, options, name, bestiary, travel map, credits.
- [x] Animated surroundings: weather, water and particles per map.
- [x] Bestiary, auto player and back-to-back battles.
- [x] Texts in Spanish and English.
- [x] Drawn cinematics, also in another map.
- [x] Tools: automatic playthrough, map checks, autotile and music in code.
- [x] Title scene, debug menu, headless captures and an Electron desktop template.
- [x] Continuous integration: types, tests and the example played in Chromium on every push.
- [x] Published on npm as `tenfold-engine`.

## Development

```bash
npm install
npx tsc --noEmit   # types
npx vitest run     # tests (battles, events, map, save, UI, menus, title, localization, systems, tools, render)
npm run example         # the playable example (Vite)
npm run example:check   # plays it in headless Chromium (Playwright), also at other resolutions
npx tsx tools/logo.ts [--preview=<png>]   # regenerates the logo
```

To test changes in a game at the same time, link the engine from the game with
`npm install --no-save tenfold-engine@file:../tenfold` (it symlinks the folder; a plain `npm install` undoes it; with
an alias, use the alias name: `tenfold@file:../tenfold`). Each
version bumps `version` in `package.json`, gets the tag `v<version>` and is published on npm (`npm publish`); the game
then updates its own `package.json`.

GitHub Actions runs the same checks on every push and pull request (`.github/workflows/ci.yml`). Each `v*` tag is also
published to GitHub Packages as `@seva41/tenfold-engine`, so it shows in the repository's sidebar; install it from npm. Each version records
its changes in `CHANGELOG.md`. Documentation is in English; source comments are in Spanish.

## Logo

A fan with ten folds ("ten fold"), in `src/brand/`: `logo.svg` and 512, 256, 128 and 64 px PNGs. You can show it in
your game (`tenfold-engine/brand/logo-256.png`), for example on a "made with Tenfold Engine" screen: `SplashScene` with
`style: 'logo'` shows it large with the engine's name below.

## Contributing

Issues and pull requests are welcome, in English or Spanish. See [CONTRIBUTING.md](CONTRIBUTING.md) for the setup,
the checks and the ground rules, and the [Code of Conduct](CODE_OF_CONDUCT.md). To report a vulnerability, follow the
[Security Policy](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Sebastian Dinator
