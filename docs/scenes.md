# Base scenes

The base scenes put the pieces above together. Your game extends them and changes only what is its own. With them, a
small game doesn't write the visible layer of its events (see the [example](../README.md#example)).

## `GridMapScene`

`GridMapScene` (`tenfold-engine/scenes/map`) is a tile map scene. You start it with `scene.start(key, { map, x, y, dir })`.
It is missing three things: the save state, each map's events, and how they run.

```ts
import { GridMapScene } from 'tenfold-engine/scenes/map';

class MapScene extends GridMapScene<MyCmd> {
  constructor() { super('map'); }
  protected get gameState() { return save; }
  protected mapEvents(id: number) { return EVENTS[id] ?? []; }
  protected runCommands(cmds: Cmd<MyCmd>[], event: number) { return run(cmds, { state: save, host, map: this.mapId, event }); }
  protected charRow(graphic: string) { return CHARACTERS[graphic]; }   // row in the character sheet
  protected async onMenu() { await ui().menu(); }
  protected async startEncounter(troop: string) { await fight(troop); }
}
```

It handles everything on the map:

- The player walks and runs.
- Events change page with the save and are triggered: action button, touch, autorun and parallel.
- Blocks are pushed, pressure plates are pressed (`onPlates`) and ice slides.
- Characters wander and random battles are counted per region.
- It handles transfers (with a fade), move routes, balloons, screen effects and erased events.

`busy` tells whether an event is running.

`mapConfig` changes:

- zoom, speeds and fades;
- the character sheet and its layout (`layout`), and the shadow;
- where maps load from (`mapPath`, the tileset, and which layers go below or above);
- the ice region.

By default it loads Tiled maps (`maps/<id>.json` and `maps/<id>.meta.json`). For another source, override
`preloadMap`, `loadMeta` and `buildMap`; the example draws maps written as characters.

Hooks for what is your game's own:

| Hook | When |
| --- | --- |
| `afterBuild`, `onCreate` | When the map is built. |
| `onFrame` | Every frame. |
| `onIdle` | With the player free: tutorials, notices. |
| `onInput` | Your own keys, with your own actions from `actions()` (for example, F9 for the [debug menu](debug.md)). |
| `onExamine` | Action button with no event in front. |
| `afterMove` | Every step. |
| `wantsRun` | Whether the player runs. |
| `encounterList`, `encounterAmount`, `encountersOff` | Random battles. |
| `onTransfer` | Door sounds. |
| `playAudio`, `shake`, `savePosition`, `noclip` | Audio, screen shake, saving the position and walking through walls. |

## `UiScene`

`UiScene` (`tenfold-engine/scenes/ui`) is a scene with a `UiKit` (`kit`) and its components at hand: `say`, `choice`, `list`,
`confirm`, `toast` and `wait`. You pass it the theme when you construct it: `super('ui', { theme, hero })`.

## `createHost`

`createHost` (`tenfold-engine/scenes/host`) builds the events' `Host` from both scenes:

- dialogue and choices go to the UI;
- transfers, move routes, balloons, effects and erasing go to the map.

You pass it what only your game knows how to do. Whatever is missing does nothing; a battle without `battle` counts as
won, with a console warning.

```ts
const host = createHost({
  map: () => (game.scene.isActive('map') ? game.scene.getScene('map') as MapScene : null),
  ui: () => game.scene.getScene('ui') as Ui,
  face: (key, scene, x, y) => scene.add.image(x, y, 'faces', key),
  battle: fight, save: saveGame, healAll: () => save.healAll(),
});
```

## `menuBattleIO`

`menuBattleIO` (`tenfold-engine/ui/battle`) is a `BattleIO` with menus on a `UiKit`. It has:

- a panel with the party and the enemies;
- the commands: attack, skills, items, guard and flee;
- target selection;
- what happens, told in dialogue boxes.

It lets you play battles from day one; later you replace it with your own scene. Change the texts with `text` and how
each event is told with `describe`.

```ts
const io = menuBattleIO(ui.kit);
const result = await runBattle(new Battle({ party, enemies, rng: seeded(seed), items }), io);
io.close();
```

For the drawn battle scene, see [Battle scene](battle-scene.md). For `CutawayScene`, a scene that plays in another map,
see [Drawn cinematics](cinematics.md). For the splash and the title, see
[Title, splash and surroundings](title-splash-ambient.md).
