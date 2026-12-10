# Partida, progreso y guardado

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
