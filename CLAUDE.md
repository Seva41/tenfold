# CLAUDE.md

Tenfold Engine: motor de RPG por turnos en 2D (TypeScript + Phaser 4.3). El código y sus comentarios van en español; la
documentación (`README.md`, `docs/` y `CHANGELOG.md`) va en inglés. Presentación en `README.md`; guía por tema en
`docs/` (índice en `docs/README.md`); cambios por versión en `CHANGELOG.md`. Un módulo nuevo o un cambio de API se
anota en los tres.

- Nada de `src/` importa de afuera salvo Phaser y otros archivos del motor (`tests/limite.test.ts`). Lo que cambia de
  un juego a otro entra por configuración o parámetro, nunca por una importación. Los comentarios no nombran un juego
  en particular: el repo es público y los juegos que lo usan pueden ser privados.
- Se publica como TypeScript sin build: `exports` en `package.json` lleva `tenfold-engine/<ruta>` a
  `src/<ruta>.ts`, `tenfold-engine/node/<ruta>` a `node/<ruta>.ts` y `tenfold-engine/desktop/*` a `desktop/`. Se publica
  en npm como `tenfold-engine` (el nombre `tenfold` estaba tomado; un juego puede importarlo como `tenfold` con un alias
  de npm); cada cambio que un juego necesite sube `version`, lleva su etiqueta `v<versión>` (después de `npm pack --dry-run`
  para revisar qué entra) y lo publica la CI al subir la etiqueta: no se publica con `npm publish` desde un clon.
- El combate es determinista con semilla: un cambio que no debería tocar el balance tiene que dejar idéntica la salida
  de los simuladores del juego.
- `render/graphics` parcha prototipos de Phaser (arcos, alto y sombra de los textos, redondeo con zoom,
  `image-rendering`). Al subir Phaser, revisar que lo que parcha siga existiendo y haga falta (en la 4.3: `shadowColor = 0`,
  `this.metrics = MeasureText(...)`, `willRoundVertices` con `safeAuto`, `CanvasInterpolation.setCrisp`) y comparar
  capturas de un juego antes y después. Desde la 4.3 las figuras son SDF de fábrica; en pixel art se crea el juego con
  `render: { sdfShapes: false }` (los trazos de ancho impar quedaban al 50 % en el borde) y solo entonces los arcos
  van como puntos (`arcsAsPoints`).
- Verificar: `npx tsc --noEmit && npx vitest run`. Logo: `npx tsx tools/logo.ts [--preview=<png>]`.
- Módulos: `battle/` (combate; reglas, textos y estados de fábrica en `battle/rules.ts`: un número de balance nuevo va
  ahí, no como constante; `bestiary`, `auto` y `gauntlet`: bestiario, jugador automático y combates seguidos), `events/` (lenguaje e intérprete; `createInterpreter` para los comandos de un juego),
  `map/` (`grid` y `world` sin Phaser; `actor`, `effects` y `tiled` con Phaser), `rpg/` (estado de partida y curva de niveles),
  `save/` (ranuras y revisión de lo leído), `ui/` (diálogos, listas, elecciones y avisos con `UiKit`; tema y teclas
  de los menús; `ui/battle`, combate por menús; `ui/menus/*`, menús completos sobre un store; `ui/card`, `ui/zone`;
  `ui/menus/title` y `ui/menus/debug`: menú del título y de depuración),
  `scenes/` (`GridMapScene`, `UiScene`, `TurnBattleScene`, `CutawayScene`, `SplashScene` y `TitleScene` para extender
  con ganchos, `createHost`; los ganchos que `CutawayScene` comparte con `GridMapScene` se llaman igual),
  `text/` (`locale`: textos del motor en español e inglés, `uiText`), `audio/` (`synth` y `compose`: música por
  código), `platform/` (`desktop`: el puente de la app de escritorio), `input/`, `render/` (`pixels`, `sheet` y `timeline`: cinemáticas dibujadas; `pixels` y `timeline` sin Phaser, y todo
  dibujo sale solo del tiempo), `dev/` (herramientas:
  `walker`, `lint`, `autotile`, `debug`; sin `fs`: reciben los datos) y `engine.ts` (`ENGINE_NAME`). Fuera de `src/`:
  `node/` (herramientas que sí usan Node: `capture`, con Vite y Playwright como dependencias opcionales; no entran a
  `tests/limite.test.ts`) y `desktop/` (plantilla de Electron en CommonJS: `main.cjs` y `preload.cjs`, que un juego
  copia; el preload con sandbox no puede cargar otros módulos). `map/codemap` arma mapas escritos con
  caracteres. Lo que no usa Phaser tiene que poder correr en Node (simuladores, bots).
- Un texto que ve el jugador va en `text/locale.ts`, en las dos tablas (`ES` y `EN`; `tests/menus.test.ts` revisa que
  tengan las mismas claves). Los del combate sin Phaser van en `battle/rules.ts` (`DEFAULT_TEXT` y `EN_TEXT`).
- Un gancho nuevo de `GridMapScene` o `TurnBattleScene` es un método protegido con el comportamiento de antes como cuerpo: un juego que no
  lo sobrescribe no cambia.
- Ejemplo jugable en `examples/basic/` (`npm run example`), en inglés: sus textos y nombres van en inglés y sus
  comentarios en español, como el resto. `npm run example:check` (`tools/check-example.ts`) lo juega con Playwright y
  falla si algo no pasó, también en otras resoluciones (`?size=WxH`); deja las capturas en `example-shots/`, ignorada.
  Correrlo después de cambiar escenas, interfaz, eventos o mapa. Usa `?seed=7` para que el combate del jefe sea
  siempre el mismo; si un cambio en el combate lo hace perder, ajustar el ejemplo, no la prueba.
- GitHub Actions (`.github/workflows/ci.yml`) corre tipos, pruebas y el ejemplo en cada push y pull request. Con cada etiqueta `v*`
  (o a mano, con «Run workflow») publica además en GitHub Packages como `@seva41/tenfold-engine`, solo para que el
  paquete salga en el lateral del repo, y en npm (`tenfold-engine`, trabajo `npm`, entorno `npm`) con Trusted Publishing
  (OIDC, sin token) y procedencia; falla si la etiqueta no coincide con `version`. Con cada etiqueta crea también la release
  de GitHub con la sección de esa versión del CHANGELOG (el título de cada sección tiene que ser `## <versión>`).
  Contribución, conducta y seguridad: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` (en inglés); plantillas de
  issues y PR y Dependabot en `.github/`.
- Seguridad: las acciones de GitHub van fijadas por SHA con la versión en un comentario (Dependabot las sube); los
  `checkout` llevan `persist-credentials: false`. Lo leído de una partida se revisa con `save/sanitize`, `readParty` y
  `readActors` (nunca `Object.assign` de algo guardado); un registro con nombres que vienen de afuera se lee con `own`.
  La plantilla de escritorio se prueba en Node con `createServe` (`tests/desktop.test.ts`).
- Commits: agregar los archivos por nombre o carpeta, no con `git add -A` (en la 0.7.0 se colaron capturas).
- Pruebas en `tests/` con un catálogo mínimo propio (`tests/fixtures/catalog.ts`). `tests/battle.test.ts` guarda una
  instantánea de un combate con semilla: si cambia sin querer, se tocó el orden de las llamadas al azar.
