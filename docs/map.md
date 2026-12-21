# Tile map

## Map logic

`MapWorld` (`tenfold-engine/map/world`) is the map logic, without Phaser. You give it:

- the collision (`MapMeta`);
- the player's body;
- each event with its body (`GridBody`: position, direction, whether it passes through and whether it is mid-step).

What it does:

- `refresh(state, map)` picks each event's page again and returns the ones that changed, so you can redraw them.
- `passable(x, y, dir, who)` tells whether a step is possible.
- To trigger events:
  - `actionTarget()`: the action button, also across a counter;
  - `bumpTarget(dir)`: walking into it;
  - `touchAt(x, y)`: stepping on it;
  - `autoEvent()` and `parallelEvents()`.
- Puzzles:
  - `pushTarget(dir)`: a block that can be pushed (never onto an exit or next to one);
  - `platesDone()`: groups of covered pressure plates;
  - `slides(x, y, dir)`: ice, using the `iceRegion` region.
- `wanderers(time)` tells who wanders and where to.

`EncounterCounter` counts steps until the next random battle, and `pickEncounter` picks the troop by weight and region.

## Characters and input in Phaser

`GridActor` (`tenfold-engine/map/actor`) is a `GridBody` with a sprite, a shadow and depth by row. `SpriteLayout` changes the
tile size and the frame sheet.

`stepActor(scene, actor, dir, ms, { then })` takes the step. `then` runs in the same frame the step ends, so one step
chains into the next without the player being free in between.

`ActionInput` (`tenfold-engine/input/actions`) groups keys by action. `DEFAULT_ACTIONS` are arrows and WASD, Z/Enter/Space,
X/Escape and Shift.

- `take('ok')` consumes a press. It isn't lost even if the key is released within the same frame, and keyboard
  repeat doesn't count.
- `dir()` returns the held direction.
- `running()` combines Shift and the gamepad's L3.

```ts
const world = new MapWorld(meta, player, { iceRegion: 9 });
for (const ev of events) world.add(ev, new GridActor(this.add.sprite(0, 0, 'chars'), ev.x, ev.y));
world.refresh(save, mapId);

// in update(), with the player standing still:
const dir = input.dir();
if (input.take('ok')) { const t = world.actionTarget(); if (t) await run(t.e.page!.cmds, ctx); }
else if (dir && world.passable(player.x, player.y, dir, player)) {
  stepActor(this, player, dir, 200, { then: () => { const e = world.touchAt(player.x, player.y); /* … */ } });
}
```

## Helpers

- `tenfold-engine/map/grid`:
  - `DIRS`, `DELTA`, `REVERSE` and `dirToward`;
  - `edgeBlocked`: the per-side collision bits, for a bot that walks the map.
- `tenfold-engine/map/effects`: `fadeOut` and `fadeIn` as promises, `followCamera`, and `balloonText` (the balloon over a
  character).
- `tenfold-engine/map/tiled`: `preloadTiled` and `drawTiled`, how `GridMapScene` loads and draws a Tiled map.

## Maps without Tiled

With `tenfold-engine/map/codemap`, each row is a string and each character a tile. The legend says which tile goes on each
layer, whether it blocks, whether it is a counter, and its region.

- `parseCodeMap` returns the layers and the `MapMeta`. It has no Phaser, so it works in tests and bots.
- `drawCodeMap(scene, map, tileset)` draws it.

```ts
const village = parseCodeMap({
  id: 1, name: 'Village', encounters: [{ troop: 'slimes', weight: 1, regions: [1] }], encounterStep: 12,
  legend: { '.': { tiles: 0 }, '"': { tiles: 1, region: 1 }, 'T': { tiles: [0, 7], solid: true } },
  rows: [
    'TTTTTT',
    'T..""T',
    'T..""T',
    'TTTTTT',
  ],
});
```

For the animated surroundings (water, leaves, weather), see [Title, splash and surroundings](title-splash-ambient.md).
