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
  <img alt="Versión 0.6.0" src="https://img.shields.io/badge/versi%C3%B3n-0.6.0-e8803a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white">
  <img alt="Phaser 4" src="https://img.shields.io/badge/Phaser-4.2-8a2be2">
</p>

<p align="center">
  <a href="#características">Características</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#ejemplo">Ejemplo</a> ·
  <a href="#módulos">Módulos</a> ·
  <a href="docs/README.md">Guía</a> ·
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
> etiqueta al instalarlo. Los cambios de cada versión están en el [CHANGELOG](CHANGELOG.md). Los textos que trae el
> motor están en español y en inglés ([Idiomas](docs/idiomas.md)).

## Características

**Combate por turnos** · `battle/`
- Turnos por agilidad, con el orden de la ronda siguiente previsto de antemano.
- Escudos y ruptura: rompes la guardia de un enemigo y pierde lo que le queda de la ronda y la siguiente.
- Ataques cargados que se anuncian un turno antes y se pueden interrumpir, tanto de enemigos como del equipo.
- Jefes por fases, que al bajar de cierta vida cambian sus acciones, debilidades, escudo o llaman refuerzos.
- Estados (veneno, sueño, mudez, aturdimiento), mejoras que se acumulan por capas, provocación y robo.
- Aliados caídos que se levantan solos, o una banca de reemplazos para combates seguidos.
- Bestiario: debilidades y resistencias descubiertas, cuántas veces se vio y se venció a cada enemigo, y el avance.
- Un jugador automático para simular y equilibrar, y series de combates seguidos con banca (coliseos, torres).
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
- Una escena de combate dibujada: orden de turnos, tarjetas del equipo, barra de comandos con íconos, barra de jefe
  con fases, placas con escudo y debilidades, ficha de estado y pantalla de victoria. Tu juego pone el arte, los
  sonidos y los tutoriales con ganchos.
- Una interfaz de combate con menús para jugar los combates antes de dibujar nada.
- Una pantalla de presentación que carga mientras se ve, con el sello «hecho con Tenfold Engine».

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
- Menús completos que solo piden tus datos: objetos en pestañas, equipo con comparación, formación, tienda, ranuras
  de guardado, opciones, nombre con teclado en pantalla, bestiario, mapa de viaje con niebla y créditos.
- Fichas de tutorial y el nombre de la zona al entrar.

**Texto** · `text/`, `render/`
- Códigos de texto al estilo RPG Maker (`\C[n]` para el color, `\N[1]` para el protagonista, `\G` para la moneda),
  con color por tramos y corte en líneas.
- Botones dibujados en cualquier texto: `{ok}` se ve como la tecla Enter o como el botón A, ✕ o B, según lo último que
  usó el jugador.
- Signos ¡ y ¿ que faltan, agregados solos.
- Los textos del motor en español y en inglés, con cambios sueltos encima.

**Sonido** · `audio/`
- Música por zonas con loops sin costura, que retoma donde iba al volver a una zona.
- Tope de memoria para la música decodificada, efectos con alias y canales de volumen general, música y efectos.

**Entorno animado** · `map/ambient`
- Ondas y destellos en el agua, burbujas en la lava, hojas que caen, mariposas, clima (nieve, ceniza, arena, polvo,
  chispas) y sombras de nubes, solo dentro de la cámara y con tope.

**Herramientas** · `dev/`, `audio/synth`, `audio/compose`
- Un bot que juega tu historia sin gráficos y guarda puntos de control.
- Revisión de mapas: eventos y transferencias a los que no se llega, bordes sin salida.
- Autotile de 47 piezas leído de los píxeles de un tileset.
- Un sintetizador y un arreglador para componer música por código, con loops sin costura.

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
  "tenfold": "github:Seva41/tenfold#v0.6.0"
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
// `ajustes`: tus opciones guardadas (ver docs/sonido-y-ajustes.md). 0 = libre; se lee en cada refresco.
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
fase. Muestra la presentación, las escenas base, los mapas escritos con caracteres, `createHost`, la escena de combate,
los menús de objetos, formación y bestiario, el nombre de la zona, `RpgState` con `createProgression`, el bestiario y
las ranuras de guardado, en unas 550 líneas.

```bash
npm install
npm run example         # lo abre con Vite; ?semilla=N en la dirección repite los mismos combates
npm run example:check   # lo juega en Chromium sin interfaz y guarda capturas (antes: npx playwright install chromium)
```

| Archivo | Qué hay |
| --- | --- |
| `datos.ts` | Habilidades, enemigos, objetos, integrantes, la curva de niveles, la partida, los mapas y sus eventos. |
| `escenas.ts` | El host de los eventos, la presentación, el combate, la escena de interfaz (con su menú) y la de mapa. |
| `arte.ts` | Tiles y personajes dibujados en un canvas. |
| `main.ts` | El juego de Phaser con los parches del motor. |

## Módulos

| Ruta | Qué hay | Usa Phaser |
| --- | --- | :---: |
| `battle/battle`, `battle/types` | El combate completo y los tipos de sus datos: estadísticas, elementos, efectos, habilidades, enemigos, objetos, integrantes. | no |
| `battle/rules` | Reglas y textos del combate de fábrica (`DEFAULT_RULES`, `DEFAULT_STATUSES`) y en inglés (`EN_TEXT`, `EN_STATUSES`). | no |
| `battle/bestiary`, `battle/auto`, `battle/gauntlet` | Bestiario y avance; jugador automático; combates seguidos con banca. | no |
| `events/dsl`, `events/interp`, `events/worldmap` | Lenguaje de eventos, intérprete y ubicación de cada mapa en el mapa mundi. | no |
| `map/grid`, `map/world` | Direcciones y colisión por lados; el mapa vivo (eventos, paso, disparadores, bloques, hielo, encuentros). | no |
| `map/actor`, `map/effects` | Personaje por casillas con sombra y profundidad, el paso animado; fundidos y cámara. | sí |
| `map/ambient` | Entorno animado: agua, lava, hojas, mariposas, clima y nubes. | sí |
| `map/codemap` | Mapas escritos con caracteres: `parseCodeMap` (sin Phaser) y `drawCodeMap`. | en parte |
| `scenes/map`, `scenes/ui`, `scenes/host` | Escena de mapa (`GridMapScene`) y de interfaz (`UiScene`) para extender, y el `Host` de los eventos armado con ellas. | sí |
| `scenes/battle` | Escena de combate dibujada (`TurnBattleScene`), con su configuración y ganchos. | sí |
| `scenes/splash` | Pantalla de presentación (`SplashScene`) y el sello del motor (`madeWith`). | sí |
| `rpg/state`, `rpg/progress` | Estado de partida base (`PartyState`, `RpgState`) y curva de niveles (`createProgression`). | no |
| `save/slots`, `save/sanitize` | Ranuras de guardado y revisión de datos leídos. | no |
| `text/markup`, `text/spanish` | Códigos de texto en tramos con color y corte en líneas; signos ¡ y ¿. | no |
| `text/locale` | Textos del motor en español e inglés (`uiText`, `setLocale`). | no |
| `audio/sound` | Música por zonas y efectos con Web Audio. | no |
| `audio/synth`, `audio/compose` | Sintetizador y arreglador para componer música por código. | no |
| `platform/settings`, `platform/fullscreen` | Ajustes en `localStorage`; pantalla completa en el navegador y en Electron. | no |
| `input/gamepad`, `input/pointer` | Mando como teclas sintéticas; puntero que se esconde. | no |
| `input/actions` | Acciones con sus teclas y cola de toques. | sí |
| `ui/kit`, `ui/keys`, `ui/theme` | Diálogos, listas, elecciones, confirmaciones y avisos; teclas de los menús; tema. | sí |
| `ui/card`, `ui/zone` | Ficha centrada (tutoriales) y el nombre de la zona al entrar. | sí |
| `ui/menus/*` | Menús completos: `items`, `equip`, `formation`, `shop`, `slots`, `options`, `name`, `bestiary`, `travel`, `credits`. | sí |
| `ui/battle` | Interfaz de combate con menús sobre `UiKit` (`menuBattleIO`) y los textos de lo que pasa (`describeEvent`). | sí |
| `render/richtext`, `render/glyphs` | Texto con color y botones dibujados. | sí |
| `render/graphics`, `render/arcs`, `render/textmetrics` | Parches de Phaser: arcos, altura de textos, píxeles enteros con zoom. | sí |
| `render/framerate`, `render/fps` | Tope de fps y contador. | sí |
| `dev/walker`, `dev/lint`, `dev/autotile` | Herramientas: recorrido automático de la historia, revisión de mapas, autotile. | no |
| `engine` | El nombre del motor (`ENGINE_NAME`). | no |
| `brand/*` | El logo en SVG y en PNG de 512, 256, 128 y 64 px. | — |

Lo que no usa Phaser corre también en Node. Puedes probar la lógica del juego, simular combates o recorrer la historia
con un bot, sin navegador.

## Guía

La guía está en [`docs/`](docs/README.md), un archivo por tema:

- [Combate](docs/combate.md) · [Escena de combate](docs/escena-de-combate.md) · [Sistemas de juego](docs/sistemas.md)
- [Eventos y comandos propios](docs/eventos.md) · [Partida, progreso y guardado](docs/partida.md)
- [Mapa por casillas](docs/mapa.md) · [Escenas base](docs/escenas.md) · [Entorno y presentación](docs/entorno-y-presentacion.md)
- [Interfaz](docs/interfaz.md) · [Menús](docs/menus.md) · [Texto y botones](docs/texto.md) · [Idiomas](docs/idiomas.md)
- [Sonido y ajustes](docs/sonido-y-ajustes.md) · [Fps, mando y CSS](docs/plataforma.md) · [Herramientas](docs/herramientas.md)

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
- [x] Una escena de combate dibujada: orden de turnos, tarjetas del equipo, barra de comandos, barra de jefe con fases.
- [x] Menús completos: objetos, equipo, formación, tienda, ranuras, opciones, nombre, bestiario, mapa de viaje, créditos.
- [x] Entorno animado: clima, agua y partículas por mapa.
- [x] Bestiario, jugador automático y combates seguidos.
- [x] Textos en español y en inglés.
- [x] Herramientas: recorrido automático, revisión de mapas, autotile y música por código.
- [ ] Publicación en npm.
- [ ] Escena de título armada (hoy cada juego dibuja la suya con los menús de ranuras y opciones).

## Desarrollo

```bash
npm install
npx tsc --noEmit   # tipos
npx vitest run     # pruebas (combate, eventos, mapa, partida, guardado, interfaz, menús, idiomas, sistemas, herramientas, render)
npm run example         # el ejemplo jugable (Vite)
npm run example:check   # lo juega en Chromium sin interfaz (Playwright)
npx tsx tools/logo.ts [--preview=<png>]   # regenera el logo
```

Para probar cambios en un juego a la vez, enlaza el motor con `npm link ../tenfold` desde el juego. Cada versión que un
juego use sube `version` en `package.json` y se publica con la etiqueta `v<versión>`; el juego cambia esa etiqueta en su
`package.json`.

Cada versión anota sus cambios en `CHANGELOG.md`. Los comentarios y la documentación van en español.

## Logo

Un abanico de diez pliegues, «ten fold», en `src/brand/`: `logo.svg` y PNG de 512, 256, 128 y 64 px. Lo puedes mostrar
en tu juego (`tenfold/brand/logo-64.png`), por ejemplo en una pantalla de «hecho con Tenfold Engine».

## Licencia

[MIT](LICENSE) © 2026 Sebastian Dinator
