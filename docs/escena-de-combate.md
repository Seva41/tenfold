# Escena de combate

`TurnBattleScene` (`tenfold/scenes/battle`) es una escena de combate dibujada, lista para extender. Juega un `Battle`
entero y muestra:

- los enemigos con su placa (vida, escudo y debilidades, con signo de pregunta hasta descubrirlas);
- la barra del jefe con las marcas de sus fases;
- el orden de turnos: lo que queda de la ronda y los primeros de la siguiente;
- las tarjetas del equipo, con vida, magia, estados y cuándo se levanta un caído;
- la barra de comandos con íconos y las listas de habilidades y objetos, con etiquetas (débil, quiebre, elemento);
- la ficha del objetivo y la pantalla de estado (aliados y enemigos, sin gastar el turno);
- la presentación de los jefes, los ataques cargados, las rupturas, los refuerzos y los cambios de fase;
- la pantalla de victoria con experiencia, oro, botín y niveles.

```ts
import { TurnBattleScene, DEFAULT_BATTLE_CONFIG, scaleConfig, type BattleSceneData } from 'tenfold/scenes/battle';

class Combate extends TurnBattleScene {
  constructor() { super('combate'); }
  protected override preloadArt() { this.load.spritesheet('enemigos', 'enemigos.png', { frameWidth: 32, frameHeight: 32 }); }
  protected override foeArt(c: Combatant) { return { key: 'enemigos', frame: ARTE[c.id], w: 32, h: 32 }; }
  protected override heroArt(c: Combatant) { return { key: 'personajes', frame: FILA[c.id] * 12 + 4 }; }
  protected override sfx(id: BattleSound) { sonido.se(id); }
}

// Para pelear: la escena se cierra sola con un fundido y llama a `done`.
const resultado = await new Promise<'win' | 'lose' | 'escape'>(done =>
  game.scene.run('combate', { battle: combate, done, rewards: () => partida.applyVictory(combate) } satisfies BattleSceneData));
game.scene.stop('combate');
```

Sin `rewards` no hay pantalla de victoria. La escena no toca la partida: después del combate, tu juego pasa al estado lo
que quedó (vida, magia, objetos) y anota el bestiario.

## Configuración

`battleConfig` (un getter) da letra, colores, color de cada elemento y estado, alto de los enemigos por rango, dónde
pisa cada integrante (`partyFeet`), las tarjetas (`cardY`, `cardH`, `cardW` y `cardSlots`, para cuántos hay lugar),
el ancho de las placas y la escala de los integrantes. `DEFAULT_BATTLE_CONFIG` está pensada para 1152×648;
`scaleConfig(config, ancho, alto)` la lleva a otro tamaño de pantalla. Por defecto la escena ya la escala a la suya.

```ts
protected override get battleConfig() {
  return { ...scaleConfig(DEFAULT_BATTLE_CONFIG, this.scale.width, this.scale.height), cardSlots: 2 };
}
```

## Ganchos

Cada gancho es un método protegido con un comportamiento de fábrica. Sobrescribe solo los que necesites.

| Gancho | Para qué |
| --- | --- |
| `preloadArt`, `prepareArt` | Cargar el arte, y armar las animaciones una vez cargado. |
| `drawBackground` | El fondo (de fábrica, un degradado). |
| `foeArt(c)` | Textura, cuadro, animación y tamaño de un enemigo (`FoeArt`). Sin arte, un rectángulo. |
| `heroArt(c)`, `heroShadow(c, x, y)` | El sprite de un integrante y su sombra. |
| `cardFace(c, x, y)`, `turnIcon(c, x, y, lado)` | La cara de un integrante en su tarjeta y el ícono de cada uno en el orden de turnos. |
| `iconFrame(nombre)`, `skillIcon(habilidad)` | Los íconos de comandos, elementos y estados. |
| `shownLevel(c)` | El nivel que se muestra (por si tu juego lleva otra escala). |
| `elementName(el)`, `elementColor(el)` | Nombre y color de un elemento. |
| `sfx(id)`, `victoryMusic()` | Sonidos (`BattleSound`) y la música de la pantalla de victoria. |
| `fxFor(uso)`, `onUse(uso)` | Qué efecto se dibuja con cada habilidad u objeto, y algo propio al usarlos. |
| `lesson(id)`, `commandTour()` | Tutoriales la primera vez que pasa algo (`BattleLesson`) y el recorrido por la barra de comandos. |
| `roundLabel(ronda)`, `memberName(id)`, `heroName()` | Textos: la ronda, un integrante y el protagonista (`\N[1]`). |
| `foeSlots(n, jefe)` | Dónde se para cada enemigo. |
| `shake(ms, fuerza)`, `key()` | La sacudida (por si el jugador la apagó) y de dónde salen las teclas. |

`lessonsOf(eventos, combate)` dice qué lecciones tocan con lo que acaba de pasar, por si quieres mostrarlas fuera de la
escena. `debugEnd()` deja a los enemigos sin vida: el combate se gana en el turno siguiente (para un menú de depuración).

Los textos de la escena (comandos, etiquetas, la pantalla de estado y la de victoria) salen de `uiText.battle` (mira
[Idiomas](idiomas.md)). Los mensajes de lo que pasa en el combate siguen saliendo de las reglas (`rules.text`, en
[Combate](combate.md)).
