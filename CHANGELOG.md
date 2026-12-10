# Cambios

Tenfold está en 0.x: entre versiones menores puede haber cambios incompatibles. Cada versión lleva su etiqueta
`v<versión>`.

## 0.6.0

**Nuevo**

- `scenes/battle`: `TurnBattleScene`, una escena de combate dibujada.
  - Muestra el orden de turnos, las tarjetas del equipo, la barra de comandos con íconos, la barra de jefe con fases,
    las placas con escudo y debilidades, la ficha de estado y la pantalla de victoria.
  - El arte, los sonidos, los efectos y los tutoriales van en ganchos.
  - `BattleSceneConfig` y `scaleConfig` la llevan a otros tamaños de pantalla.
- `ui/menus/*`: menús completos sobre un store con los datos del juego.
  - Objetos, equipo, formación y tienda.
  - Ranuras de guardar y cargar, y opciones con filas de barra, interruptor, ciclo y acción.
  - Nombre con teclado en pantalla.
  - Bestiario, mapa de viaje con niebla y créditos.
- `ui/card` (`infoCard`, fichas de tutorial) y `ui/zone` (`ZoneBanner`, el nombre de la zona al entrar).
- `UiKit`:
  - nuevos métodos `ask`, `okOrCancel`, `wait`, `shade`, `keyLabel`, `rich`, `para`, `bar` y `sound`;
  - el tema suma colores (`faint`, `body`, `soft`, `good`, `bad`, `info`), rellenos (`fill`), `shade` y los sonidos
    `error` y `done`.
- `text/locale`: los textos del motor en español y en inglés (`uiText`, `setLocale`, con cambios sueltos encima).
- Textos del combate en inglés:
  - `EN_TEXT` y `EN_STATUSES` en `battle/rules`;
  - `MENU_BATTLE_TEXT_EN` y `describeEventEn` en `ui/battle`.
- `battle/bestiary`: `createBestiary` lleva la cuenta de lo visto, lo vencido y lo descubierto de cada enemigo, y el
  avance.
- `battle/auto`: `autoAction`, un jugador automático para simular y equilibrar.
- `battle/gauntlet`: `runGauntlet`, combates seguidos con banca.
- `battle/battle`: `battleCatalog()` devuelve el catálogo vigente.
- `map/ambient`: entorno animado.
  - Agua, lava y veneno.
  - Hojas, mariposas, clima y nubes.
- `scenes/splash`: `SplashScene`, la pantalla de presentación, y el sello del motor `madeWith`.
- `engine`: `ENGINE_NAME`, sin Phaser.
- Herramientas:
  - `dev/walker`: un recorrido automático de la historia;
  - `dev/lint`: la revisión de mapas;
  - `dev/autotile`: autotile de 47 piezas;
  - `audio/synth` y `audio/compose`: música por código.
- El ejemplo suma la presentación, la escena de combate, los menús de objetos, formación y bestiario, y el nombre de
  la zona.
- La guía pasa del README a `docs/`, un archivo por tema.

**Sin cambios de comportamiento**: los combates con semilla dan lo mismo que en 0.5.0.

## 0.5.0

- `scenes/map`: `GridMapScene`, escena de mapa por casillas para extender con ganchos.
- `scenes/ui`: `UiScene` con el `UiKit`. `scenes/host`: `createHost` arma el `Host` de los eventos.
- `ui/battle`: interfaz de combate por menús (`menuBattleIO`, `describeEvent`).
- `map/codemap`: mapas escritos con caracteres (`parseCodeMap`, `drawCodeMap`).
- Eventos: el comando `battle` lleva ramas `win`, `lose` y `escape`; `walkCmds` las recorre.
- `framesToMs` sin error de redondeo.
- `examples/basico`: un juego chico hecho solo con el motor (`npm run example`, `npm run example:check`).

## 0.4.0

- `ui/kit`: `UiKit` con diálogos por cuadros, listas con cursor, elecciones, confirmaciones y avisos.
- `ui/keys`: teclas de los menús (`MenuInput`, `MENU_KEYS`).
- `ui/theme`: el tema (`DEFAULT_THEME`, `resolveTheme`).

## 0.3.0

- Combate:
  - reglas y textos configurables por juego o por combate (`battle/rules`, `DEFAULT_RULES`);
  - elementos y estados abiertos;
  - catálogo por combate y `new Battle({ ... })` con opciones con nombre.
- Eventos:
  - condiciones `gold`, `all`, `any` y `not`, y `checkCond`;
  - `var` con `mul`, `div`, `mod` y `rand`;
  - `loop` y `break`;
  - `createInterpreter` con un manejador por comando.
- Partida y progreso:
  - `rpg/state` (`PartyState`, `RpgState`) y `rpg/progress` (`createProgression`);
  - ranuras de guardado con caché y `dirtyTracker`;
  - `save/sanitize` para revisar lo leído.
- Mapa:
  - `MapWorld`: paso, páginas vigentes, disparadores, bloques, losas, hielo y paseo;
  - encuentros;
  - `GridActor` y `stepActor`;
  - fundidos y cámara;
  - `ActionInput` con cola de toques.

## 0.2.0

- Phaser 4.2.1.
- Todo se dibuja en píxeles enteros también con zoom.

## 0.1.0

- Primera versión: el combate, los eventos, el texto, el sonido, los ajustes, el mando y los parches de Phaser.
