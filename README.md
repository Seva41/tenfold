# Tenfold Engine

Motor de RPG por turnos en 2D, en TypeScript sobre Phaser 4. Nació dentro de un juego y se separó para llevarlo a otros
proyectos: lo propio de cada juego (datos, historia, escenas) queda en el juego y entra al motor por configuración.

Logo: `brand/logo.svg` (y PNG de 512, 256, 128 y 64 px), un abanico de diez pliegues. Se regenera con
`npx tsx tools/logo.ts [--preview=<png>]`.

**Regla:** nada de `src/` importa de afuera; solo otros archivos del motor y Phaser. `tests/limite.test.ts` lo revisa. Lo que cambia de un juego a otro (pistas, fuente,
colores, comandos propios, ajustes) entra por configuración, nunca por una importación.

## Módulos

Cada archivo de `src/` se importa por su ruta, sin extensión: `tenfold/battle/battle`, `tenfold/render/glyphs`.

| Carpeta | Qué hay | Phaser |
| --- | --- | --- |
| `battle/` | Combate por turnos (`battle.ts`: orden por agilidad, escudo y ruptura, cargas, estados, mejoras por capas, fases de jefes, refuerzos, robo, caídos que se levantan solos, banca de reemplazo) y los tipos de sus datos (`types.ts`: estadísticas, elementos, efectos, habilidades, enemigos, objetos, integrantes) | no |
| `events/` | Lenguaje de eventos (`dsl.ts`: páginas, condiciones, comandos), intérprete (`interp.ts`) y ubicación de cada mapa en el mapa mundi (`worldmap.ts`) | no |
| `text/` | Códigos de texto de RPG Maker en tramos con color y corte en líneas (`markup.ts`); signos ¡ y ¿ que faltan (`spanish.ts`) | no |
| `audio/` | Música por zonas con loops, retomar donde iba, tope de memoria y efectos, con Web Audio (`sound.ts`) | no |
| `platform/` | Ajustes guardados en `localStorage` y revisados al leerlos (`settings.ts`); pantalla completa en el navegador y en Electron (`fullscreen.ts`) | no |
| `input/` | Mando como teclas sintéticas, con el estilo de botones de cada marca (`gamepad.ts`); puntero que se esconde (`pointer.ts`) | no |
| `render/` | Botones dibujados en los textos (`glyphs.ts`), texto con color y botones (`richtext.ts`), arcos más baratos, altura de textos y píxeles enteros con zoom para Phaser (`graphics.ts`, `arcs.ts`, `textmetrics.ts`), tope de fps (`framerate.ts`) y contador de fps (`fps.ts`) | sí |

## Instalar

Se usa como código fuente TypeScript (no trae build): el bundler del juego lo compila junto con el resto.

```json
"devDependencies": {
  "phaser": "^4.2.1",
  "tenfold": "github:Seva41/tenfold#v0.2.0"
}
```

- **Vite** lo compila sin configuración.
- **Vitest** no transforma TypeScript de `node_modules` por defecto: agregar `test: { server: { deps: { inline: ['tenfold'] } } }`
  en `vite.config.ts`.
- **TypeScript** con `"moduleResolution": "bundler"` (lee el `exports` de `package.json`).
- En una app de Electron, ponerlo en `devDependencies`: va dentro del bundle y así electron-builder no lo copia aparte.
- Para trabajar en el motor y en un juego a la vez: `npm link ../tenfold` desde el juego. Cada cambio que un juego use
  se publica con una etiqueta (`v0.1.1`…) y el juego sube la versión en su `package.json`.

## Cómo lo usa un juego

- **Eventos** (`tenfold/events/dsl`, `tenfold/events/interp`). Los comandos comunes vienen en `CoreCmd`. Los propios
  de un juego se suman como parámetro: `type Cmd = T.Cmd<MiCmd>` (y `EventPage<MiCmd>`, `MapEvent<MiCmd>`); `run` se
  los pasa a `Ctx.custom`. El estado de la partida cumple `EventState` y la parte visible implementa `Host`;
  `activePage` elige la página de un evento según sus condiciones.
- **Combate** (`tenfold/battle/battle`, tipos en `tenfold/battle/types`). `setBattleCatalog({ enemies, skills, item,
  enemyStats, enemyExp, enemyGold })` una vez, antes del primer combate; `skills` tiene que traer `attack`, el ataque
  básico. El juego arma un `Battle` con sus combatientes (`makeEnemy` para los enemigos) y lo juega con `runBattle` y un
  `BattleIO`, que recibe los eventos (`BEvent`) para dibujarlos y pide las acciones del jugador. Los números de balance
  (daño de los enemigos, magia que se recupera, rondas para levantarse) son constantes del motor.
- **Texto** (`tenfold/text/markup`, `tenfold/render/richtext`). `parseText(raw, héroe, color, { highlight, money })`:
  `highlight` colorea palabras propias del juego. `richTextConfig` fija la fuente y el lector que usa `richText`; se
  configura una vez, antes del primer texto. `tenfold/text/spanish` agrega los signos ¡ y ¿ que falten.
- **Sonido** (`tenfold/audio/sound`). `new SoundEngine({ music, sfx, zones, zoneAliases, sfxAliases, preloadZones,
  settings })`. Llamar `unlock()` al mostrar la primera pantalla y con cada tecla.
- **Ajustes** (`tenfold/platform/settings`). `createSettings(clave, valoresDeFábrica, revisar)` devuelve `{ data, set,
  reset, onChange }`. Cumple lo que el sonido necesita (`master`, `music`, `sfx`, `mute`) si el juego tiene esos campos.
- **Cuadros por segundo** (`tenfold/render/framerate`, `tenfold/render/fps`). `installFrameLimiter(game, () => tope)`
  justo después de crear el `Phaser.Game`; `toggleFps(game)` muestra el contador.
- **Importar por su efecto.** `tenfold/input/gamepad`, `tenfold/input/pointer` y `tenfold/render/graphics` se cargan
  con `import '…'` en el punto de entrada.
- **CSS del juego.** `html.sin-puntero, html.sin-puntero * { cursor: none }` para el puntero, y la clase `fps` (con
  `bien`, `medio` y `bajo`) para el contador.
- **Logo** (`tenfold/brand/logo-64.png` y los demás tamaños), para una pantalla de «hecho con Tenfold Engine».

## Qué falta

El equipo en combate, la experiencia, el estado de la partida y las escenas todavía viven en el juego donde nació el
motor, porque leen sus datos y tienen reglas propias. Se pueden traer cuando un segundo proyecto los necesite. También
convendría que los números de balance del combate se puedan configurar por juego.

## Desarrollo

```bash
npm install
npx tsc --noEmit
npx vitest run
```

## Licencia

MIT (ver `LICENSE`).
