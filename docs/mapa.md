# Mapa por casillas

- `MapWorld` (`tenfold/map/world`) es la lógica del mapa, sin Phaser: le das la colisión (`MapMeta`), el cuerpo del
  jugador y cada evento con su cuerpo (`GridBody`: posición, dirección, si atraviesa y si está a mitad de un paso).
- `refresh(estado, mapa)` vuelve a elegir la página de cada evento y devuelve los que cambiaron, para redibujarlos.
- `passable(x, y, dir, quién)` dice si se puede dar un paso. Para activar eventos: `actionTarget()` (botón, también
  por encima de un mostrador), `bumpTarget(dir)` (chocar), `touchAt(x, y)` (pisar), `autoEvent()` y
  `parallelEvents()`.
- Puzzles: `pushTarget(dir)` (un bloque que se puede empujar; nunca sobre una salida ni a su lado), `platesDone()`
  (grupos de losas cubiertas) y `slides(x, y, dir)` (hielo, con la región de `iceRegion`). `wanderers(tiempo)` dice
  quién pasea y hacia dónde.
- `EncounterCounter` cuenta los pasos hasta el próximo combate al azar y `pickEncounter` elige el grupo por peso y
  región.
- En Phaser, `GridActor` (`tenfold/map/actor`) es un `GridBody` con sprite, sombra y profundidad por fila (el tamaño
  de casilla y la hoja de cuadros se cambian con `SpriteLayout`), y `stepActor(escena, actor, dir, ms, { then })` da
  el paso: `then` corre en el mismo cuadro en que termina, así un paso encadena el siguiente sin que el jugador quede
  libre entremedio.
- `ActionInput` (`tenfold/input/actions`) junta las teclas por acción (`DEFAULT_ACTIONS`: flechas y WASD, Z/Enter/
  Espacio, X/Escape, Shift). `take('ok')` consume un toque (no se pierde aunque se suelte en el mismo cuadro, y la
  repetición del teclado no cuenta), `dir()` da la dirección apretada y `running()` suma Shift y L3 del mando.

```ts
const mundo = new MapWorld(meta, jugador, { iceRegion: 9 });
for (const ev of eventos) mundo.add(ev, new GridActor(this.add.sprite(0, 0, 'chars'), ev.x, ev.y));
mundo.refresh(partida, idMapa);

// en update(), con el jugador quieto:
const dir = entrada.dir();
if (entrada.take('ok')) { const t = mundo.actionTarget(); if (t) await run(t.e.page!.cmds, ctx); }
else if (dir && mundo.passable(jugador.x, jugador.y, dir, jugador)) {
  stepActor(this, jugador, dir, 200, { then: () => { const e = mundo.touchAt(jugador.x, jugador.y); /* … */ } });
}
```

- `tenfold/map/grid`: `DIRS`, `DELTA`, `REVERSE`, `edgeBlocked` (los bits de colisión por lado, para un bot que
  recorra el mapa) y `dirToward`. `tenfold/map/effects`: `fadeOut`/`fadeIn` como promesas y `followCamera`.
- Mapas sin Tiled (`tenfold/map/codemap`): cada fila es un texto y cada carácter una casilla; la leyenda dice qué tile
  va en cada capa, si bloquea, si es mostrador y su región. `parseCodeMap` da las capas y el `MapMeta` (sin Phaser,
  sirve en pruebas y bots) y `drawCodeMap(escena, mapa, tileset)` lo dibuja.

```ts
const aldea = parseCodeMap({
  id: 1, name: 'Aldea', encounters: [{ troop: 'slimes', weight: 1, regions: [1] }], encounterStep: 12,
  legend: { '.': { tiles: 0 }, '"': { tiles: 1, region: 1 }, 'T': { tiles: [0, 7], solid: true } },
  rows: [
    'TTTTTT',
    'T..""T',
    'T..""T',
    'TTTTTT',
  ],
});
```
