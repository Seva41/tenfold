<p align="center">
  <img src="src/brand/logo-256.png" alt="Logo de Tenfold Engine: un abanico de diez pliegues" width="128" height="128">
</p>

<h1 align="center">Tenfold Engine</h1>

<p align="center">
  <strong>Motor de RPG por turnos en 2D, en TypeScript sobre Phaser 4.</strong><br>
  Combate con escudos y rupturas, mapas por casillas, eventos guionados, partidas y progreso, texto con botones
  dibujados, música por zonas y soporte de mando.
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-2f6feb"></a>
  <img alt="Versión 0.5.0" src="https://img.shields.io/badge/versi%C3%B3n-0.5.0-e8803a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white">
  <img alt="Phaser 4" src="https://img.shields.io/badge/Phaser-4.2-8a2be2">
</p>

<p align="center">
  <a href="#características">Características</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#ejemplo">Ejemplo</a> ·
  <a href="#módulos">Módulos</a> ·
  <a href="#guía">Guía</a> ·
  <a href="#desarrollo">Desarrollo</a>
</p>

---

Tenfold reúne lo que un RPG por turnos necesita y que no cambia de un juego a otro: el combate, el mapa por casillas, el
intérprete de eventos, la partida y el progreso del grupo, la interfaz, el texto, el sonido, los ajustes y los controles. Tu juego pone los datos (enemigos, habilidades, mapas, historia) y las
escenas, y se los entrega al motor por configuración. El motor nunca importa nada de tu juego.

Se distribuye como código TypeScript sin compilar. El bundler de tu proyecto (Vite, por ejemplo) lo compila junto con el
resto, así que puedes leerlo, depurarlo y seguirlo paso a paso como si fuera tu propio código.

> [!NOTE]
> Tenfold está en desarrollo activo (0.x): entre versiones menores puede haber cambios incompatibles. Fija siempre una
> etiqueta al instalarlo. Los textos que trae el motor (mensajes y estados del combate, signos de apertura) están en español; los del combate
> se cambian con las reglas (`rules.text`).

## Características

**Combate por turnos** · `battle/`
- Turnos por agilidad, con el orden de la ronda siguiente previsto de antemano.
- Escudos y ruptura: rompes la guardia de un enemigo y pierde lo que le queda de la ronda y la siguiente.
- Ataques cargados que se anuncian un turno antes y se pueden interrumpir, tanto de enemigos como del equipo.
- Jefes por fases, que al bajar de cierta vida cambian sus acciones, debilidades, escudo o llaman refuerzos.
- Estados (veneno, sueño, mudez, aturdimiento), mejoras que se acumulan por capas, provocación y robo.
- Aliados caídos que se levantan solos, o una banca de reemplazos para combates seguidos.
- Bestiario de debilidades y resistencias descubiertas.
- Cada número de balance y cada texto se cambian por juego o por combate; elementos y estados propios del juego.
- Determinista con semilla: el mismo combate con la misma semilla da siempre lo mismo, así que puedes simular miles
  de peleas para equilibrar tu juego.

**Eventos** · `events/`
- Un lenguaje de eventos en datos: páginas con condiciones, diálogos, elecciones, ramas, bucles, interruptores,
  variables, objetos, oro, cambios de equipo, transferencias, rutas, combates, tiendas, tutoriales y más.
- Condiciones compuestas (todas, alguna, ninguna) sobre interruptores, variables, oro, objetos y el equipo.
- Comandos propios de tu juego, tipados, con un manejador por comando y sin tocar el motor.

**Mapa por casillas** · `map/`, `input/actions`
- Colisión por lados de casilla, eventos que bloquean o se atraviesan, páginas que cambian solas con la partida.
- Qué evento se activa: al apretar el botón (también por encima de un mostrador), al chocarlo, al pisarlo,
  automáticos y en paralelo.
- Bloques empujables, losas que se aprietan con ellos, suelo de hielo que desliza hasta chocar, personajes que
  pasean.
- Contador de encuentros al azar por región.
- Personajes por casillas en Phaser: sombra, profundidad por fila y un paso que encadena el siguiente sin saltos.
- Acciones del teclado (y del mando) con una cola de toques que no pierde los rápidos ni cuenta la repetición.
- Mapas de Tiled o escritos con caracteres en el código, sin editor.

**Escenas base** · `scenes/`
- Una escena de mapa lista para extender: carga el mapa, mueve al jugador, activa eventos, empuja bloques, desliza en
  el hielo, cuenta los combates al azar y atiende transferencias, rutas, globos y efectos. Tu juego cambia lo que
  quiera con ganchos.
- Una escena de interfaz con los componentes y un `Host` armado con las dos: un juego mínimo funciona sin escribir
  la capa visible de los eventos.
- Una interfaz de combate con menús para jugar los combates antes de dibujar tu propia escena.

**Partida y progreso** · `save/`, `rpg/`
- Estado base con interruptores, variables, oro, objetos y equipo activo y de reserva, listo para los eventos.
- Niveles, experiencia, estadísticas con el equipo puesto y habilidades por nivel, con tu propia curva.
- Armar el equipo para un combate, guardar cómo terminó y repartir la experiencia, el oro y el botín.
- Ranuras de guardado con autoguardado, aviso de avance sin guardar y lectura en caché.
- Revisión de los datos guardados: una partida rota o manipulada no rompe el juego.

**Interfaz** · `ui/`
- Diálogos por cuadros con cara, nombre de quien habla, texto con color y botones dibujados, y corte en líneas y
  cuadros solo.
- Listas con cursor y desplazamiento, opciones apagadas, elecciones sobre el diálogo, preguntas de sí o no y avisos.
- Todo espera al jugador con `await` y se ve como tu juego: letra, colores, paneles, medidas y sonidos en un tema.

**Texto** · `text/`, `render/`
- Códigos de texto al estilo RPG Maker (`\C[n]` para el color, `\N[1]` para el protagonista, `\G` para la moneda),
  con color por tramos y corte en líneas.
- Botones dibujados en cualquier texto: `{ok}` se ve como la tecla Enter o como el botón A, ✕ o B, según lo último que
  usó el jugador.
- Signos ¡ y ¿ que faltan, agregados solos.

**Sonido** · `audio/`
- Música por zonas con loops sin costura, que retoma donde iba al volver a una zona.
- Tope de memoria para la música decodificada, efectos con alias y canales de volumen general, música y efectos.

**Plataforma y controles** · `platform/`, `input/`
- Mando de Xbox, PlayStation o Nintendo convertido en teclas, con el estilo de botones de cada marca.
- Pantalla completa en el navegador y en Electron.
- Ajustes guardados que se revisan al leerlos.
- El puntero se esconde solo cuando no se usa.

**Rendimiento y nitidez en Phaser** · `render/`
- Arcos con los puntos justos: en una interfaz llena de rectángulos redondeados, el cuadro bajó de ~5 a ~0,7 ms de CPU.
- Pixel art nítido también con zoom.
- Altura de los textos sin cortar las letras con cola en Firefox.
- Tope de fps elegible en vivo, con tolerancia, que va a la misma velocidad en pantallas de 30 a 240 Hz.
- Contador de fps que detecta la frecuencia de la pantalla.

## Instalación

Necesitas **Phaser 4** y un bundler que compile TypeScript (Vite lo hace sin configuración).

```json
"devDependencies": {
  "phaser": "^4.2.1",
  "tenfold": "github:Seva41/tenfold#v0.5.0"
}
```

| Herramienta | Qué hace falta |
| --- | --- |
| **TypeScript** | `"moduleResolution": "bundler"`, para que lea el `exports` de `package.json`. |
| **Vite** | Nada. Si trabajas con el motor enlazado (`npm link`), agrega `resolve: { dedupe: ['phaser'] }` para que use el Phaser de tu proyecto y no el de su carpeta. |
| **Vitest** | Vitest no transforma TypeScript de `node_modules`: agrega `test: { server: { deps: { inline: ['tenfold'] } } }`. |
| **Electron** | Ponlo en `devDependencies`: va dentro del bundle y electron-builder no lo copia aparte. |

## Inicio rápido

Cada archivo de `src/` se importa por su ruta, sin extensión: `tenfold/battle/battle`, `tenfold/events/interp`.

**1. Punto de entrada.** Tres módulos se cargan por su efecto, y el tope de fps se instala justo después de crear el juego:

```ts
import Phaser from 'phaser';
import 'tenfold/render/graphics';   // arcos baratos, textos completos, píxeles enteros con zoom
import 'tenfold/input/gamepad';     // el mando llega como teclas
import 'tenfold/input/pointer';     // el puntero se esconde cuando no se usa
import { installFrameLimiter } from 'tenfold/render/framerate';

const game = new Phaser.Game({ type: Phaser.AUTO, pixelArt: true, scene: [/* tus escenas */] });
// `ajustes`: tus opciones guardadas (ver «Sonido y ajustes» en la guía). 0 = libre; se lee en cada refresco.
installFrameLimiter(game, () => ajustes.data.fpsLimit);
```

**2. Un combate.** Le entregas tus datos una vez y juegas cada combate con un `BattleIO`, que dibuja lo que pasa y pide
las acciones del jugador:

```ts
import { Battle, makeEnemy, runBattle, seeded, setBattleCatalog, type BattleIO } from 'tenfold/battle/battle';

setBattleCatalog({ enemies, skills, item: id => items[id], enemyStats, enemyExp, enemyGold });

const enemigos = [makeEnemy('slime', 3, 0, ' A'), makeEnemy('slime', 3, 1, ' B')];
const combate = new Battle({ party: equipo, enemies: enemigos, rng: seeded(42), items: inventario });

const io: BattleIO = {
  choose: async (actor, b) => ({ kind: 'skill', skill: 'attack', target: b.living('enemy')[0] }),
  show: async eventos => { /* daño, estados, caídas, fases… */ },
};
const resultado = await runBattle(combate, io); // 'win' | 'lose' | 'escape'
```

**3. Un evento.** Los eventos son datos; el intérprete los ejecuta contra tu estado de partida (`EventState`) y tu capa
visible (`Host`):

```ts
import { activePage, run } from 'tenfold/events/interp';
import type { Cmd } from 'tenfold/events/dsl';

const guardia: Cmd[] = [
  { t: 'say', who: 'Guardia', text: '¿Traes la llave?' },
  { t: 'if', cond: { k: 'item', id: 'llave', v: true },
    then: [{ t: 'self', key: 'A', v: true }, { t: 'transfer', map: 12, x: 5, y: 9 }],
    else: [{ t: 'say', who: 'Guardia', text: 'Sin llave no pasas.' }] },
];

const pagina = activePage(evento, estado, mapa); // la última página cuyas condiciones se cumplen
if (pagina) await run(pagina.cmds, { state: estado, host, map: mapa, event: evento.id });
```

## Ejemplo

`examples/basico/` es un juego chico hecho solo con el motor, con arte dibujado en el código (sin archivos de
imagen): una aldea con un anciano que pasea, un cofre, un compañero que se une, un bloque que se empuja sobre una losa
para abrir el camino, una casa con una cama para descansar y guardar, pasto alto con combates al azar y un jefe con una
fase. Muestra las escenas base, los mapas escritos con caracteres, `createHost`, la interfaz de combate por menús,
`RpgState` con `createProgression` y las ranuras de guardado, en menos de 500 líneas.

```bash
npm install
npm run example         # lo abre con Vite; ?semilla=N en la dirección repite los mismos combates
npm run example:check   # lo juega en Chromium sin interfaz y guarda capturas (antes: npx playwright install chromium)
```

| Archivo | Qué hay |
| --- | --- |
| `datos.ts` | Habilidades, enemigos, objetos, integrantes, la curva de niveles, la partida, los mapas y sus eventos. |
| `escenas.ts` | El host de los eventos, el combate, la escena de interfaz (con su menú) y la de mapa. |
| `arte.ts` | Tiles y personajes dibujados en un canvas. |
| `main.ts` | El juego de Phaser con los parches del motor. |

## Módulos

| Ruta | Qué hay | Usa Phaser |
| --- | --- | :---: |
| `battle/battle`, `battle/types` | El combate completo y los tipos de sus datos: estadísticas, elementos, efectos, habilidades, enemigos, objetos, integrantes. | no |
| `battle/rules` | Reglas y textos del combate de fábrica (`DEFAULT_RULES`, `DEFAULT_STATUSES`). | no |
| `events/dsl`, `events/interp`, `events/worldmap` | Lenguaje de eventos, intérprete y ubicación de cada mapa en el mapa mundi. | no |
| `map/grid`, `map/world` | Direcciones y colisión por lados; el mapa vivo (eventos, paso, disparadores, bloques, hielo, encuentros). | no |
| `map/actor`, `map/effects` | Personaje por casillas con sombra y profundidad, el paso animado; fundidos y cámara. | sí |
| `map/codemap` | Mapas escritos con caracteres: `parseCodeMap` (sin Phaser) y `drawCodeMap`. | en parte |
| `scenes/map`, `scenes/ui`, `scenes/host` | Escena de mapa (`GridMapScene`) y de interfaz (`UiScene`) para extender, y el `Host` de los eventos armado con ellas. | sí |
| `rpg/state`, `rpg/progress` | Estado de partida base (`PartyState`, `RpgState`) y curva de niveles (`createProgression`). | no |
| `save/slots`, `save/sanitize` | Ranuras de guardado y revisión de datos leídos. | no |
| `text/markup`, `text/spanish` | Códigos de texto en tramos con color y corte en líneas; signos ¡ y ¿. | no |
| `audio/sound` | Música por zonas y efectos con Web Audio. | no |
| `platform/settings`, `platform/fullscreen` | Ajustes en `localStorage`; pantalla completa en el navegador y en Electron. | no |
| `input/gamepad`, `input/pointer` | Mando como teclas sintéticas; puntero que se esconde. | no |
| `input/actions` | Acciones con sus teclas y cola de toques. | sí |
| `ui/kit`, `ui/keys`, `ui/theme` | Diálogos, listas, elecciones, confirmaciones y avisos; teclas de los menús; tema. | sí |
| `ui/battle` | Interfaz de combate con menús sobre `UiKit` (`menuBattleIO`) y los textos de lo que pasa (`describeEvent`). | sí |
| `render/richtext`, `render/glyphs` | Texto con color y botones dibujados. | sí |
| `render/graphics`, `render/arcs`, `render/textmetrics` | Parches de Phaser: arcos, altura de textos, píxeles enteros con zoom. | sí |
| `render/framerate`, `render/fps` | Tope de fps y contador. | sí |
| `brand/*` | El logo en SVG y en PNG de 512, 256, 128 y 64 px. | — |

Lo que no usa Phaser corre también en Node. Puedes probar la lógica del juego, simular combates o recorrer la historia
con un bot, sin navegador.

## Guía

<details>
<summary><strong>Combate</strong></summary>

- `setBattleCatalog({ enemies, skills, item, enemyStats, enemyExp, enemyGold, statuses?, rules? })` fija el catálogo
  por defecto, una vez, antes del primer combate. `skills` tiene que traer `attack`, el ataque básico. Un combate
  también puede traer su propio catálogo (`catalog`), por ejemplo en las pruebas.
- `new Battle({ party, enemies, rng, items?, canEscape?, known?, bench?, sizeFactor?, zoneLevel?, catalog?, rules? })`
  arma un combate (también acepta la forma de antes, con parámetros en orden). Los integrantes los arma tu juego como
  `Combatant`; los enemigos, `makeEnemy(id, nivelDeZona, índice, etiqueta?, nivelMínimo?)`.
- `runBattle(combate, io)` lo juega entero. `io.choose` pide la acción de un integrante, `io.show` recibe los eventos
  (`BEvent`) para dibujarlos, y `io.round` e `io.turn` (opcionales) avisan cada ronda y cada turno.
- Con `bench` (una lista de reemplazos), los caídos no se levantan solos: salen y entra el primero de la banca.
- `known` es el bestiario. Se modifica en el lugar, así que puedes guardarlo con la partida.

**Reglas.** Cada número de balance (daño de los enemigos, crítico, debilidad, magia que se recupera, rondas para
levantarse, probabilidad de robar o de huir, capas de mejoras, escudo por rango…) y cada texto que el combate escribe
está en `DEFAULT_RULES` (`tenfold/battle/rules`). Cambia los que quieras en el catálogo (`rules`, para todos los
combates) o en un combate (`rules`, solo ese); lo que no cambies queda igual. `combate.rules` y `battleRules()` dan las
vigentes. La fórmula del daño (`damageBase`) y el escudo por defecto (`shieldOf`) también son reglas.

```ts
setBattleCatalog({ ...datos, rules: { critChance: 0.1, enemyDamage: 0.8, text: { escapeFailed: 'Cannot escape!' } } });
```

**Elementos y estados propios.** Los de fábrica son físico, fuego, hielo, rayo y oscuridad, y veneno, sueño, mudez y
aturdimiento. Un juego suma los suyos ampliando los registros de tipos y describe cada estado nuevo con un
`StatusDef` (pierde el turno, no deja usar magia, daño por turno, se quita con un golpe, interrumpe una carga…):

```ts
declare module 'tenfold/battle/types' {
  interface ElementRegistry { water: true }
  interface StatusRegistry { burn: true }
}

setBattleCatalog({ ...datos, statuses: { burn: { name: 'quemadura', dot: { pct: 0.08 } } } });
```

`statusName(id)` da el nombre de un estado para mostrarlo.

</details>

<details>
<summary><strong>Eventos y comandos propios</strong></summary>

- Los comandos comunes vienen en `CoreCmd`. Los de tu juego se suman como parámetro de tipo:
  `type Cmd = T.Cmd<MiCmd>`, y también `EventPage<MiCmd>` y `MapEvent<MiCmd>`.
- Tu estado de partida cumple `EventState` (interruptores, variables, interruptores propios de cada evento, objetos,
  equipo) y tu capa visible implementa `Host` (diálogos, elecciones, transferencias, combates, tiendas…).
- `checkCond(cond, estado, mapa, evento)` resuelve todas las condiciones del motor: tu `check` suele ser solo eso.
  Si alguna variable se calcula en vez de guardarse, dale a tu estado un `varValue(nombre)`.
- Condiciones: `flag`, `self`, `var` y `gold` (con `==`, `>=`, `<=`, `>`, `<`, `!=`), `item`, `actor`, `active` y las
  compuestas `{ k: 'all' | 'any', of: [...] }` y `{ k: 'not', c }`.
- Variables: `set`, `add`, `sub`, `mul`, `div` (entera), `mod` y `rand` (de `v` a `max`; el azar sale de `ctx.rng`).
- `{ t: 'loop', cmds }` repite hasta un `{ t: 'break' }` (con un tope de vueltas, `max`).
- `{ t: 'battle', troop, canEscape, canLose, win?, lose?, escape? }` sigue la rama del resultado que devolvió el host.
- `createInterpreter` arma `run` y `activePage` con tus comandos, tu estado y tu host ya tipados, un manejador por
  comando. Si un manejador devuelve `true`, se sale del evento.
- `walkCmds(cmds, f)` recorre todos los comandos, también los de ramas, elecciones, bucles y resultados de combate (para buscar
  transferencias o combates en los datos). `tutorialFlag(id)` es el interruptor de un tutorial ya visto y
  `framesToMs` pasa los cuadros de los eventos (60 por segundo) a milisegundos.

```ts
import { checkCond, createInterpreter, type Host } from 'tenfold/events/interp';

type Pesca = { t: 'pesca'; lugar: string };
interface MiHost extends Host { pescar(lugar: string): Promise<number> }

class Partida implements EventState {
  /* … */
  check(c: Cond, mapa: number, evento: number) { return checkCond(c, this, mapa, evento); }
}

export const { run, activePage } = createInterpreter<Pesca, Partida, MiHost>({
  pesca: async (cmd, { state, host }) => { state.addItem('pez', await host.pescar(cmd.lugar)); },
});
```

</details>

<details>
<summary><strong>Partida, progreso y guardado</strong></summary>

- `PartyState` (`tenfold/rpg/state`) ya cumple `EventState`: interruptores, variables, oro, objetos, equipo activo y
  reserva (`maxActive`, 4 por defecto), `join`, `leave`, `swap` y `check` con todas las condiciones del motor.
  `partyJSON()` da lo que guarda y `readParty(datos, existe)` lo lee revisado.
- `RpgState` le suma el progreso de cada integrante. Tu clase le da tres cosas: la curva (`progression`), los datos de
  un integrante (`actorDef`) y los de un objeto (`itemDef`). A cambio tienes `stats`, `combatants`, `syncFrom`,
  `applyVictory`, `healAll`, `equippable` y `equip`. `onJoin` se llama cuando se une alguien nuevo (para darle su
  equipo inicial, por ejemplo).
- `createProgression` (`tenfold/rpg/progress`) arma la curva: `maxLevel`, `expToNext(nivel)` y `bonus(objeto)` son
  obligatorios; `statsAt`, `learnLevel`, `combatLevel` y los espacios de equipo (`slots`) son opcionales.

```ts
import { RpgState } from 'tenfold/rpg/state';
import { createProgression } from 'tenfold/rpg/progress';

const curva = createProgression({ maxLevel: 50, expToNext: n => 20 * n * n, bonus: id => items[id]?.bonus });

class Partida extends RpgState {
  get progression() { return curva; }
  actorDef(id: string) { return actores[id]; }
  itemDef(id: string) { return items[id]; }
}

const partida = new Partida();
partida.join('heroe');
const combate = new Battle({ party: partida.combatants(id => actores[id].name), enemies, rng: seeded(7) });
if (await runBattle(combate, io) === 'win') partida.applyVictory(combate); // vida, experiencia, oro y botín
```

- `createSaveSlots({ prefix, slots, autoSlot? })` (`tenfold/save/slots`) guarda cada ranura en `localStorage` (o en el
  `storage` que le pases) como `{ savedAt, data }`. `read`, `write`, `remove`, `latest`, `any` y `autosaveAtRisk`
  (el autoguardado tiene avance que no está en ninguna otra ranura). Lo leído queda en caché hasta que cambia.
- `dirtyTracker(() => texto)` dice si la partida cambió desde que se guardó o cargó (`mark()` al guardar, `clean()`
  para preguntar), por ejemplo antes de volver al título.
- `tenfold/save/sanitize` trae las piezas para revisar lo que se lee: `isRecord`, `finite`, `int`, `str`, `oneOf`,
  `record`, `numList` y `UNSAFE_KEYS` (claves que no se copian nunca, como `__proto__`).

</details>

<details>
<summary><strong>Mapa por casillas</strong></summary>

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

</details>

<details>
<summary><strong>Interfaz: diálogos, listas y elecciones</strong></summary>

`UiKit` (`tenfold/ui/kit`) dibuja los componentes de interfaz en una escena de Phaser. Cada uno devuelve una promesa
que se cumple cuando el jugador termina, y deja la escena como estaba.

```ts
import { UiKit } from 'tenfold/ui/kit';

class Interfaz extends Phaser.Scene {
  kit!: UiKit;
  create() {
    this.kit = new UiKit(this, {
      theme: { size: 24, colors: { accent: '#7fd4ff' }, sound: id => sonido.se(id) },
      hero: () => partida.heroName,
    });
  }
}

// `ui`: la escena de interfaz, ya creada (por ejemplo, desde el host de los eventos).
await ui.kit.say({ who: 'Guardia', face: (x, y) => ui.add.sprite(x, y, 'caras', 3), text: 'Hola, \\N[1]. ¿Traes la llave?', hold: true });
const i = await ui.kit.choice(['Sí', 'No'], 1);   // cancelar elige «No»
if (await ui.kit.confirm('¿Guardar la partida?')) guardar();
const elegido = await ui.kit.list(nombres, { x: 40, bottom: 600, width: 400, allowCancel: true, onMove: i => describir(i) });
void ui.kit.toast('Partida guardada');
```

- `say` parte el texto en líneas y en cuadros (`dialog.lines` por cuadro), con códigos (`\C[n]`, `\N[1]`) y marcas
  de botones (`{ok}`). `pos` lo lleva arriba o al medio y `dim` oscurece detrás. Con `hold`, el último cuadro queda a
  la vista mientras se elige.
- `list` crece hacia arriba desde `bottom` y se desplaza con más de `list.rows` opciones. `cancel` es el índice que
  devuelve cancelar (o -1 con `allowCancel`); `dim` apaga opciones; `initial` elige la resaltada al abrir.
- `panel` y `label` dan las piezas con el mismo aspecto, para armar tus propios menús. `kit.key()` espera la próxima
  tecla de menú (`ok`, `cancel` o una dirección) y `kit.input.raw()` la próxima tecla cualquiera (para escribir).
- El tema (`resolveTheme`, `DEFAULT_THEME` en `tenfold/ui/theme`): letra (`font`, `size`, `lineH`), panel (fondo,
  borde, radio), colores (`text`, `dim`, `accent`, `hint`), cursor, medidas del diálogo y de las listas, duración de
  los avisos y `sound(id)`, que se llama con `cursor`, `ok`, `cancel` y `advance` (pasar un cuadro).
- Las teclas son las de `MENU_KEYS` (Enter, Z y Espacio aceptan; Escape y X cancelan; flechas y WASD); pásale tu
  propio `MenuInput` para cambiarlas. Aceptar y cancelar no repiten al mantenerlos; las flechas sí.

</details>

<details>
<summary><strong>Escenas base</strong></summary>

Las escenas base juntan las piezas de arriba. Tu juego las extiende y cambia solo lo suyo: con ellas, un juego chico
no escribe la capa visible de los eventos (mira el [ejemplo](#ejemplo)).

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

</details>

<details>
<summary><strong>Texto y botones</strong></summary>

- `richTextConfig` fija una vez la fuente y el lector de códigos. Por defecto el lector es `parseText` de
  `tenfold/text/markup`; envuélvelo con tu propio `highlight` para colorear palabras de tu juego (nombres de objetos,
  por ejemplo).
- `richText(escena, texto, x, y, { width, size, maxH? })` dibuja el texto en un contenedor y devuelve su alto. Con
  `maxH`, la letra se achica hasta caber en vez de pisar lo que hay debajo.
- Marcas de controles: `{ok}`, `{cancel}`, `{menu}`, `{run}`, `{move}`, `{dirs}` y otras. Se dibujan como la tecla
  o el botón del mando que se usó por última vez. `{key:F11}` dibuja una tecla con nombre.
- `keyLine` dibuja una línea con botones; `keyText` cambia las marcas por texto donde no se puede dibujar.
- `openingMarks` (`tenfold/text/spanish`) agrega los ¡ y ¿ que falten.

</details>

<details>
<summary><strong>Sonido y ajustes</strong></summary>

```ts
import { createSettings } from 'tenfold/platform/settings';
import { SoundEngine } from 'tenfold/audio/sound';

const ajustes = createSettings('mijuego.opciones', { master: 10, music: 8, sfx: 8, mute: false, fpsLimit: 0 }, revisar);

const sonido = new SoundEngine({
  music: { pueblo: { url: 'music/pueblo.ogg', gain: 1, loopStart: 2.4, loopEnd: 96 } },
  sfx: { ok: 'sfx/ok.ogg' },
  zones: { pueblo: ['pueblo'] },
  settings: ajustes,
});

sonido.unlock();      // en la primera pantalla y con cada tecla (los navegadores piden un gesto)
sonido.bgm('pueblo'); // retoma donde iba si se dejó hace poco
sonido.se('ok');
```

- `createSettings(clave, deFábrica, revisar)` devuelve `{ data, set, reset, onChange }`. `revisar` recibe lo guardado
  (o `null`) y devuelve valores válidos.
- El sonido escucha esos ajustes si traen `master`, `music`, `sfx` y `mute`.
- `push` y `pop` guardan la música actual para volver a ella (por ejemplo, tras un combate).

</details>

<details>
<summary><strong>Fps, mando y CSS</strong></summary>

- `installFrameLimiter(game, () => tope)` se llama justo después de crear el `Phaser.Game`. `toggleFps(game)` muestra
  u oculta el contador.
- El mando convierte la cruceta y la palanca en flechas, A en Enter y B y Start en Escape. Tu juego solo escucha
  teclas. `Pad.shown()` dice si los textos muestran botones de mando.
- CSS que tu página necesita (los colores son un ejemplo):

```css
html.sin-puntero, html.sin-puntero * { cursor: none; }
.fps { position: fixed; top: 4px; right: 4px; font: 12px monospace; }
.fps.bien { color: #5ee38a; } .fps.medio { color: #ffc94a; } .fps.bajo { color: #ff5a5a; }
```

</details>

## Principios

- **Sin dependencias de tu juego.** Nada de `src/` importa de afuera salvo Phaser y otros archivos del motor
  (`tests/limite.test.ts` lo revisa). Lo que cambia de un juego a otro entra por configuración o por parámetro.
- **Lógica sin Phaser.** El combate, los eventos, el mapa, la partida, el texto y los ajustes son TypeScript puro: se
  prueban y se simulan en Node.
- **Determinismo.** El combate solo usa el generador que le pasas (`seeded(semilla)`). Un cambio que no debería tocar el
  balance deja idéntica la salida de tus simuladores.
- **Código a la vista.** Sin build ni minificado: lo que corre es lo que lees.

## Hoja de ruta

- [x] Números de balance, textos, elementos y estados del combate configurables por juego.
- [x] Armado del equipo en combate y curva de experiencia como módulos opcionales.
- [x] Estado de partida, ranuras de guardado y lógica del mapa por casillas.
- [x] Componentes de interfaz: cuadro de diálogo con elecciones, listas y menús con cursor.
- [x] Escenas base de mapa e interfaz, un `Host` armado con ellas y una interfaz de combate por menús.
- [x] Un ejemplo jugable (`examples/basico`).
- [ ] Una escena de combate dibujada: orden de turnos, tarjetas del equipo, barra de comandos, barra de jefe con fases.
- [ ] Más piezas de interfaz: teclado en pantalla para escribir un nombre, menús de ranuras y de ajustes, pestañas.
- [ ] Entorno animado: clima, agua y partículas por mapa.

## Desarrollo

```bash
npm install
npx tsc --noEmit   # tipos
npx vitest run     # pruebas (combate, eventos, mapa, partida, guardado, interfaz, texto, ajustes, render)
npm run example         # el ejemplo jugable (Vite)
npm run example:check   # lo juega en Chromium sin interfaz (Playwright)
npx tsx tools/logo.ts [--preview=<png>]   # regenera el logo
```

Para probar cambios en un juego a la vez, enlaza el motor con `npm link ../tenfold` desde el juego. Cada versión que un
juego use sube `version` en `package.json` y se publica con la etiqueta `v<versión>`; el juego cambia esa etiqueta en su
`package.json`.

Los comentarios y la documentación van en español.

## Logo

Un abanico de diez pliegues, «ten fold», en `src/brand/`: `logo.svg` y PNG de 512, 256, 128 y 64 px. Lo puedes mostrar
en tu juego (`tenfold/brand/logo-64.png`), por ejemplo en una pantalla de «hecho con Tenfold Engine».

## Licencia

[MIT](LICENSE) © 2026 Sebastian Dinator
