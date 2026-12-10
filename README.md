<p align="center">
  <img src="src/brand/logo-256.png" alt="Logo de Tenfold Engine: un abanico de diez pliegues" width="128" height="128">
</p>

<h1 align="center">Tenfold Engine</h1>

<p align="center">
  <strong>Motor de RPG por turnos en 2D, en TypeScript sobre Phaser 4.</strong><br>
  Combate con escudos y rupturas, eventos guionados, texto con botones dibujados, música por zonas y soporte de mando.
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-2f6feb"></a>
  <img alt="Versión 0.2.0" src="https://img.shields.io/badge/versi%C3%B3n-0.2.0-e8803a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white">
  <img alt="Phaser 4" src="https://img.shields.io/badge/Phaser-4.2-8a2be2">
</p>

<p align="center">
  <a href="#características">Características</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#módulos">Módulos</a> ·
  <a href="#guía">Guía</a> ·
  <a href="#desarrollo">Desarrollo</a>
</p>

---

Tenfold reúne lo que un RPG por turnos necesita y que no cambia de un juego a otro: el combate, el intérprete de eventos,
el texto, el sonido, los ajustes y los controles. Tu juego pone los datos (enemigos, habilidades, mapas, historia) y las
escenas, y se los entrega al motor por configuración. El motor nunca importa nada de tu juego.

Se distribuye como código TypeScript sin compilar. El bundler de tu proyecto (Vite, por ejemplo) lo compila junto con el
resto, así que puedes leerlo, depurarlo y seguirlo paso a paso como si fuera tu propio código.

> [!NOTE]
> Tenfold está en desarrollo activo (0.x): entre versiones menores puede haber cambios incompatibles. Fija siempre una
> etiqueta al instalarlo. Los textos que trae el motor (estados de combate, signos de apertura) están en español.

## Características

**Combate por turnos** · `battle/`
- Turnos por agilidad, con el orden de la ronda siguiente previsto de antemano.
- Escudos y ruptura: rompes la guardia de un enemigo y pierde lo que le queda de la ronda y la siguiente.
- Ataques cargados que se anuncian un turno antes y se pueden interrumpir, tanto de enemigos como del equipo.
- Jefes por fases, que al bajar de cierta vida cambian sus acciones, debilidades, escudo o llaman refuerzos.
- Estados (veneno, sueño, mudez, aturdimiento), mejoras que se acumulan por capas, provocación y robo.
- Aliados caídos que se levantan solos, o una banca de reemplazos para combates seguidos.
- Bestiario de debilidades y resistencias descubiertas.
- Determinista con semilla: el mismo combate con la misma semilla da siempre lo mismo, así que puedes simular miles
  de peleas para equilibrar tu juego.

**Eventos** · `events/`
- Un lenguaje de eventos en datos: páginas con condiciones, diálogos, elecciones, ramas, interruptores, variables,
  objetos, oro, cambios de equipo, transferencias, rutas, combates, tiendas, tutoriales y más.
- Comandos propios de tu juego, tipados, sin tocar el motor.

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
  "tenfold": "github:Seva41/tenfold#v0.2.0"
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

const enemigos = [makeEnemy('slime', 3, 0, 'A'), makeEnemy('slime', 3, 1, 'B')];
const combate = new Battle(equipo, enemigos, seeded(42), inventario);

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

## Módulos

| Ruta | Qué hay | Usa Phaser |
| --- | --- | :---: |
| `battle/battle`, `battle/types` | El combate completo y los tipos de sus datos: estadísticas, elementos, efectos, habilidades, enemigos, objetos, integrantes. | no |
| `events/dsl`, `events/interp`, `events/worldmap` | Lenguaje de eventos, intérprete y ubicación de cada mapa en el mapa mundi. | no |
| `text/markup`, `text/spanish` | Códigos de texto en tramos con color y corte en líneas; signos ¡ y ¿. | no |
| `audio/sound` | Música por zonas y efectos con Web Audio. | no |
| `platform/settings`, `platform/fullscreen` | Ajustes en `localStorage`; pantalla completa en el navegador y en Electron. | no |
| `input/gamepad`, `input/pointer` | Mando como teclas sintéticas; puntero que se esconde. | no |
| `render/richtext`, `render/glyphs` | Texto con color y botones dibujados. | sí |
| `render/graphics`, `render/arcs`, `render/textmetrics` | Parches de Phaser: arcos, altura de textos, píxeles enteros con zoom. | sí |
| `render/framerate`, `render/fps` | Tope de fps y contador. | sí |
| `brand/*` | El logo en SVG y en PNG de 512, 256, 128 y 64 px. | — |

Lo que no usa Phaser corre también en Node. Puedes probar la lógica del juego, simular combates o recorrer la historia
con un bot, sin navegador.

## Guía

<details>
<summary><strong>Combate</strong></summary>

- `setBattleCatalog({ enemies, skills, item, enemyStats, enemyExp, enemyGold })` se llama una vez, antes del primer
  combate. `skills` tiene que traer `attack`, el ataque básico.
- `new Battle(equipo, enemigos, rng, inventario?, puedeHuir?, bestiario?)` arma un combate. Los integrantes los arma tu
  juego como `Combatant`; los enemigos, `makeEnemy(id, nivelDeZona, índice, etiqueta?)`.
- `runBattle(combate, io)` lo juega entero. `io.choose` pide la acción de un integrante, `io.show` recibe los eventos
  (`BEvent`) para dibujarlos, y `io.round` e `io.turn` (opcionales) avisan cada ronda y cada turno.
- Con `combate.bench` (una lista de reemplazos), los caídos no se levantan solos: salen y entra el primero de la banca.
- `combate.known` es el bestiario. Se modifica en el lugar, así que puedes guardarlo con la partida.
- Los números de balance (daño de los enemigos, magia que se recupera, rondas para levantarse) son constantes
  exportadas del módulo.

</details>

<details>
<summary><strong>Eventos y comandos propios</strong></summary>

- Los comandos comunes vienen en `CoreCmd`. Los de tu juego se suman como parámetro de tipo:
  `type Cmd = T.Cmd<MiCmd>`, y también `EventPage<MiCmd>` y `MapEvent<MiCmd>`.
- `run(cmds, ctx)` le pasa cada comando propio a `ctx.custom`. Si `custom` devuelve `true`, se sale del evento.
- Tu estado de partida cumple `EventState` (interruptores, variables, interruptores propios de cada evento, objetos,
  equipo) y tu capa visible implementa `Host` (diálogos, elecciones, transferencias, combates, tiendas…).
- `activePage(evento, estado, mapa)` elige la página vigente de un evento.

```ts
type Pesca = { t: 'pesca'; lugar: string };

await run<Pesca>(pagina.cmds, {
  state: estado, host, map: mapa, event: evento.id,
  custom: async cmd => { await pescar(cmd.lugar); },
});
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
- **Lógica sin Phaser.** El combate, los eventos, el texto y los ajustes son TypeScript puro: se prueban y se simulan en
  Node.
- **Determinismo.** El combate solo usa el generador que le pasas (`seeded(semilla)`). Un cambio que no debería tocar el
  balance deja idéntica la salida de tus simuladores.
- **Código a la vista.** Sin build ni minificado: lo que corre es lo que lees.

## Hoja de ruta

- [ ] Números de balance del combate configurables por juego (hoy son constantes del motor).
- [ ] Armado del equipo en combate y curva de experiencia como módulos opcionales.
- [ ] Estado de partida y escenas base, para que un juego nuevo parta con menos código.

## Desarrollo

```bash
npm install
npx tsc --noEmit   # tipos
npx vitest run     # pruebas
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
