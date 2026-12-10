# Sistemas de juego

Piezas sin Phaser sobre el combate: corren en el juego, en las pruebas y en los simuladores.

## Bestiario

`createBestiary` (`tenfold/battle/bestiary`) lleva la cuenta de los enemigos: cuántas veces se vio y se venció a cada
uno, en qué mapas, el nivel y la vida más altos con que apareció, y qué debilidades y resistencias se descubrieron.

```ts
import { createBestiary } from 'tenfold/battle/bestiary';

const libro = createBestiary({ exclude: ['prueba'], troops: GRUPOS });

// Después de cada combate (ganado o no):
libro.record(partida, combate, partida.map, resultado === 'win');

const { seen, complete, total, pct } = libro.completion(partida);
const sabe = libro.knowledge(partida, ENEMIGOS.slime);   // null si nunca se lo vio
```

- La partida guarda dos campos (`BestiaryState`): `foes` (el registro de cada uno) y `bestiary` (los elementos
  descubiertos, que es el `known` del combate: pásalo al armar cada `Battle`).
- El avance de un enemigo pesa 40 % verlo, 30 % vencerlo y 30 % descubrir sus elementos (`weights` lo cambia).
- Los jefes y los que no están en ningún grupo de `troops` se pelean una sola vez (`onceOnly`). Al vencerlos quedan
  completos, también sus refuerzos que no alcanzaron a aparecer: si no, el bestiario no se podría completar.
- `whereFoesAppear(combates)` dice en qué mapas sale cada uno, y `complete(partida, dónde, nivelDeZona)` lo llena entero
  (para un menú de depuración). `shownLevel` lleva el nivel a la escala que ve el jugador.
- Para mostrarlo, `bestiaryView` (mira [Menús](menus.md)).

## Jugador automático

`autoAction(integrante, combate, opciones)` (`tenfold/battle/auto`) elige una acción razonable: revive a un caído,
cura en grupo si hay varios heridos y a uno que está bajo, se defiende de un ataque cargado si está débil, se
mejora al empezar contra un jefe y si no golpea con la habilidad que más daño hace (contando debilidades,
resistencias y escudo) a quien carga un ataque, al roto o al más débil. Sirve para simular miles de combates y medir el balance, para el botón de «automático» y para
los integrantes que maneja la máquina.

```ts
const io: BattleIO = { choose: async (actor, b) => autoAction(actor, b, { revive: ['pluma'], heal: ['pocion_max', 'pocion'] }), show: async () => {} };
```

`heal` y `revive` son los objetos que puede gastar, en orden de preferencia; `avoid(objeto, objetivo)` descarta uno que
no conviene usar sobre alguien. `healAt`, `groupAt` y `groupCount` cambian cuándo cura.

## Combates seguidos

`runGauntlet(combates, orden, io, opciones)` (`tenfold/battle/gauntlet`) juega una serie de combates con el mismo equipo,
como un coliseo o una torre: cuatro pelean y el resto espera en la banca. Un caído que nadie revive sale y entra el
siguiente de la banca; se pierde cuando no queda nadie.

```ts
const r = await runGauntlet(SERIE, [...partida.party, ...partida.reserve], {
  build: (f, activos, banca) => new Battle({ party: armar(activos), enemies: grupo(f.troop), bench: armar(banca), rng }),
  fight: (b, n, total) => pelear(b, `${n + 1}/${total}`),
  sync: b => partida.syncFrom(b),
  heal: () => partida.healAll(),
  before: async (f, n) => { if (f.boss) await decir('¡Llega el campeón!'); },
}, { noRest: ['campeon'] });
// r: { won, reached, out }
```

- Solo se cura al empezar y después de cada jefe (`boss: true`), salvo los de `noRest`. `rested` avisa después de esa
  cura.
- Quien termina un combate en el suelo empieza el siguiente caído: si nadie lo revive, sale como cualquier caído.
- `before` puede devolver algo que hacer si se gana (un diálogo de despedida, por ejemplo), que ya ve el orden sin los
  que salieron.
