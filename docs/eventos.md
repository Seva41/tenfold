# Eventos y comandos propios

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
