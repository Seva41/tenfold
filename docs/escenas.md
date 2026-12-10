# Escenas base

Las escenas base juntan las piezas de arriba. Tu juego las extiende y cambia solo lo suyo: con ellas, un juego chico
no escribe la capa visible de los eventos (mira el [ejemplo](../README.md#ejemplo)).

**`GridMapScene`** (`tenfold/scenes/map`) es una escena de mapa por casillas. Se empieza con
`scene.start(clave, { map, x, y, dir })` y le faltan tres cosas: el estado de la partida, los eventos de cada mapa y
cómo se corren.

```ts
import { GridMapScene } from 'tenfold/scenes/map';

class Mapa extends GridMapScene<MiCmd> {
  constructor() { super('mapa'); }
  protected get gameState() { return partida; }
  protected mapEvents(id: number) { return EVENTOS[id] ?? []; }
  protected runCommands(cmds: Cmd<MiCmd>[], evento: number) { return run(cmds, { state: partida, host, map: this.mapId, event: evento }); }
  protected charRow(grafico: string) { return PERSONAJES[grafico]; }   // fila de la hoja de personajes
  protected async onMenu() { await interfaz().menu(); }
  protected async startEncounter(grupo: string) { await pelear(grupo); }
}
```

- Hace todo lo del mapa: el jugador camina y corre, los eventos cambian de página con la partida y se activan
  (botón, contacto, automáticos, en paralelo), los bloques se empujan, las losas se aprietan (`onPlates`), el hielo
  desliza, los personajes pasean, los combates al azar se cuentan por región, y atiende transferencias (con fundido),
  rutas, globos, efectos de pantalla y eventos borrados. `busy` dice si un evento está corriendo.
- `mapConfig` cambia zoom, velocidades, fundidos, la hoja de personajes y su disposición (`layout`), la sombra, de
  dónde se cargan los mapas (`mapPath`, el tileset y qué capas van debajo o encima) y la región de hielo.
- Por defecto carga mapas de Tiled (`maps/<id>.json` y `maps/<id>.meta.json`). Para otra fuente, sobrescribe
  `preloadMap`, `loadMeta` y `buildMap` (el ejemplo dibuja mapas escritos con caracteres).
- Ganchos para lo propio de tu juego: `afterBuild` y `onCreate` (al armar el mapa), `onFrame` (cada cuadro),
  `onIdle` (con el jugador libre: tutoriales, avisos), `onInput` (teclas propias), `onExamine` (botón sin evento
  delante), `afterMove` (cada paso), `wantsRun`, `encounterList`/`encounterAmount`/`encountersOff`, `onTransfer`
  (sonidos de puertas), `playAudio`, `shake`, `savePosition` y `noclip`.

**`UiScene`** (`tenfold/scenes/ui`) es una escena con un `UiKit` (`kit`) y sus componentes a mano: `say`, `choice`,
`list`, `confirm`, `toast` y `wait`. Se le pasa el tema al construirla: `super('interfaz', { theme, hero })`.

**`createHost`** (`tenfold/scenes/host`) arma el `Host` de los eventos con las dos escenas: diálogos y elecciones van
a la interfaz; transferir, rutas, globos, efectos y borrar, al mapa. Lo que solo tu juego sabe hacer se le pasa; lo
que falte no hace nada (y un combate sin `battle` se da por ganado, con un aviso en la consola).

```ts
const host = createHost({
  map: () => (game.scene.isActive('mapa') ? game.scene.getScene('mapa') as Mapa : null),
  ui: () => game.scene.getScene('interfaz') as Interfaz,
  face: (clave, escena, x, y) => escena.add.image(x, y, 'caras', clave),
  battle: pelear, save: guardar, healAll: () => partida.healAll(),
});
```

**`menuBattleIO`** (`tenfold/ui/battle`) es un `BattleIO` con menús sobre un `UiKit`: un panel con el equipo y los
enemigos, los comandos (atacar, habilidades, objetos, defender, huir), la elección del objetivo y lo que pasa contado
en cuadros. Sirve para jugar los combates desde el primer día; después lo reemplazas por tu escena. Los textos se
cambian con `text` y la forma de contar cada evento con `describe`.

```ts
const io = menuBattleIO(ui.kit);
const resultado = await runBattle(new Battle({ party, enemies, rng: seeded(semilla), items }), io);
io.close();
```
