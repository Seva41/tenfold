// Intérprete de eventos: recorre los comandos de una página y le pide al `Host` lo que se ve o se oye (diálogos,
// transferencias, combates...). No sabe de Phaser: el juego implementa el host con sus escenas; las herramientas
// (pruebas, un bot que juega solo), sin gráficos.
import { own } from '../save/sanitize';
import type { CmpOp, Cmd, Cond, CoreCmd, CustomCmd, Dir, EffectCmd, EventPage, MapEvent, RouteStep, SayCmd, Target } from './dsl';

export type BattleResult = 'win' | 'lose' | 'escape';

/** Lo que el intérprete necesita del estado de la partida. */
export interface EventState {
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  /** Interruptores propios de cada evento, por `selfKey`. */
  self: Record<string, boolean>;
  /** Por lo general, `checkCond(c, this, map, event)`. */
  check(c: Cond, map: number, event: number): boolean;
  addGold(n: number): void;
  addItem(id: string, n: number): void;
  join(actor: string): void;
  leave(actor: string): void;
}

/** Clave de un interruptor propio de un evento. */
export const selfKey = (map: number, event: number, key: string) => `${map}:${event}:${key}`;

/** Interruptor que marca un tutorial ya visto (cada uno sale una sola vez por partida). */
export const tutorialFlag = (id: string) => `Tutorial_${id}`;

/** Los eventos cuentan el tiempo en cuadros de 60 por segundo (como RPG Maker): esto lo pasa a milisegundos. */
export const framesToMs = (frames: number) => (frames * 1000) / 60;

/** Lo que las condiciones comunes leen de la partida. Lo que falte cuenta como vacío. */
export interface CondSource {
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  self: Record<string, boolean>;
  gold?: number;
  items?: Record<string, number>;
  /** Equipo activo (para `active`). */
  party?: string[];
  /** Valor de una variable, si algunas se calculan en vez de guardarse. Por defecto, `vars[name] ?? 0`. */
  varValue?(name: string): number;
  /** Cantidad de un objeto. Por defecto, `items[id] ?? 0`. */
  count?(id: string): number;
  /** Reclutado (activo o en reserva). Por defecto, está en `party`. */
  hasActor?(id: string): boolean;
}

export function compare(a: number, op: CmpOp, v: number): boolean {
  switch (op) {
    case '==': return a === v;
    case '>=': return a >= v;
    case '<=': return a <= v;
    case '>': return a > v;
    case '<': return a < v;
    case '!=': return a !== v;
  }
}

/**
 * Resuelve una condición del motor sobre una partida. Los registros se leen solo por claves propias: un interruptor
 * llamado `constructor` que nadie activó es falso, no lo que el objeto hereda.
 */
export function checkCond(c: Cond, s: CondSource, map: number, event: number): boolean {
  switch (c.k) {
    case 'flag': return !!own(s.flags, c.name) === c.v;
    case 'self': return !!own(s.self, selfKey(map, event, c.key)) === c.v;
    case 'actor': return (s.hasActor ? s.hasActor(c.id) : !!s.party?.includes(c.id)) === c.v;
    case 'active': return !!s.party?.includes(c.id) === c.v;
    case 'item': return ((s.count ? s.count(c.id) : own(s.items, c.id) ?? 0) > 0) === c.v;
    case 'var': return compare(s.varValue ? s.varValue(c.name) : own(s.vars, c.name) ?? 0, c.op, c.v);
    case 'gold': return compare(s.gold ?? 0, c.op, c.v);
    case 'all': return c.of.every(x => checkCond(x, s, map, event));
    case 'any': return c.of.some(x => checkCond(x, s, map, event));
    case 'not': return !checkCond(c.c, s, map, event);
  }
}

/** Lo que el intérprete necesita del mundo exterior. */
export interface Host {
  say(cmd: SayCmd): Promise<void>;
  choice(options: string[], cancel?: number): Promise<number>;
  transfer(map: number, x: number, y: number, dir?: Dir): Promise<void>;
  route(target: Target, steps: RouteStep[], wait: boolean, eventId: number): Promise<void>;
  balloon(target: Target, id: number, eventId: number): Promise<void>;
  wait(frames: number): Promise<void>;
  effect(cmd: EffectCmd): Promise<void>;
  erase(eventId: number): void;
  battle(troop: string, canEscape: boolean, canLose: boolean): Promise<BattleResult>;
  shop(goods: { id: string; price?: number }[]): Promise<void>;
  nameInput(actor: string, max: number): Promise<void>;
  save(): Promise<void>;
  credits(): Promise<void>;
  /** Muestra la ficha de un tutorial. */
  tutorial(id: string): Promise<void>;
  hp(n: number, allowDeath: boolean): void;
  healAll(): void;
  /** Se llama tras cambiar flags, variables, objetos o equipo, para que el mapa actualice sus eventos. */
  refresh(): void;
}

export interface Ctx<X extends CustomCmd = never, S extends EventState = EventState, H extends Host = Host> {
  state: S;
  host: H;
  map: number;
  event: number;
  /** Los comandos propios del juego. Devuelve true si se pidió salir del evento. */
  custom?: (cmd: X) => Promise<boolean | void> | boolean | void;
  /** Azar de `var` con `rand` (por defecto, Math.random). */
  rng?: () => number;
}

const CORE = new Set<string>(['say', 'choice', 'if', 'flag', 'self', 'var', 'gold', 'item', 'party', 'transfer', 'route', 'balloon',
  'erase', 'exit', 'wait', 'tint', 'flash', 'shake', 'transparent', 'audio', 'battle', 'shop', 'name', 'hp', 'healAll', 'save',
  'credits', 'tutorial', 'loop', 'break'] satisfies CoreCmd['t'][]);

/** Es un comando del motor (y no uno propio del juego). */
export const isCoreCmd = <X extends CustomCmd>(c: Cmd<X>): c is CoreCmd<X> => CORE.has(c.t);

/**
 * Recorre una lista de comandos y todas las que lleva dentro (ramas de `if`, elecciones, bucles), en orden. `f` recibe
 * cada comando; si devuelve true, el recorrido se corta y `walkCmds` también devuelve true.
 */
export function walkCmds<X extends CustomCmd>(cmds: Cmd<X>[], f: (c: Cmd<X>) => boolean | void): boolean {
  for (const c of cmds) {
    if (f(c)) return true;
    if (!isCoreCmd(c)) continue;
    if (c.t === 'choice' && c.branches.some(b => walkCmds(b, f))) return true;
    if (c.t === 'if' && (walkCmds(c.then, f) || walkCmds(c.else ?? [], f))) return true;
    if (c.t === 'loop' && walkCmds(c.cmds, f)) return true;
    if (c.t === 'battle' && [c.win, c.lose, c.escape].some(b => b && walkCmds(b, f))) return true;
  }
  return false;
}

/** Página activa de un evento: la última cuyas condiciones se cumplen. */
export function activePage<X extends CustomCmd>(ev: MapEvent<X>, state: Pick<EventState, 'check'>, map: number): EventPage<X> | null {
  for (let i = ev.pages.length - 1; i >= 0; i--) {
    if (ev.pages[i].conds.every(c => state.check(c, map, ev.id))) return ev.pages[i];
  }
  return null;
}

/** Cómo termina una lista de comandos: sigue, se sale del evento o se sale del bucle. */
const Flow = { Next: 0, Exit: 1, Break: 2 } as const;
type Flow = (typeof Flow)[keyof typeof Flow];
const LOOP_MAX = 10000;

/** Ejecuta una lista de comandos. Devuelve true si se pidió salir del evento. */
export async function run<X extends CustomCmd, S extends EventState = EventState, H extends Host = Host>(cmds: Cmd<X>[], ctx: Ctx<X, S, H>): Promise<boolean> {
  return (await exec(cmds, ctx as unknown as Ctx<X>)) === Flow.Exit;
}

async function exec<X extends CustomCmd>(cmds: Cmd<X>[], ctx: Ctx<X>): Promise<Flow> {
  const { state, host } = ctx;
  for (const [k, cmd] of cmds.entries()) {
    if (!isCoreCmd(cmd)) {
      if (await ctx.custom?.(cmd as X)) return Flow.Exit;
      continue;
    }
    const c = cmd;
    switch (c.t) {
      // La pregunta queda a la vista mientras se elige (antes la lista salía sola, sin el texto).
      case 'say': await host.say(cmds[k + 1]?.t === 'choice' ? { ...c, hold: true } : c); break;
      case 'choice': {
        const i = await host.choice(c.options, c.cancel);
        const f = c.branches[i] ? await exec(c.branches[i], ctx) : Flow.Next;
        if (f !== Flow.Next) return f;
        break;
      }
      case 'if': {
        const branch = state.check(c.cond, ctx.map, ctx.event) ? c.then : c.else;
        const f = branch ? await exec(branch, ctx) : Flow.Next;
        if (f !== Flow.Next) return f;
        break;
      }
      case 'loop': {
        for (let i = 0, max = Number.isFinite(c.max) ? c.max! : LOOP_MAX; i < max; i++) {
          const f = await exec(c.cmds, ctx);
          if (f === Flow.Exit) return f;
          if (f === Flow.Break) break;
        }
        break;
      }
      case 'break': return Flow.Break;
      case 'flag': state.flags[c.name] = c.v; host.refresh(); break;
      case 'self': state.self[selfKey(ctx.map, ctx.event, c.key)] = c.v; host.refresh(); break;
      case 'var': {
        const a = own(state.vars, c.name) ?? 0;
        state.vars[c.name] = c.op === 'rand' ? c.v + Math.floor((ctx.rng ?? Math.random)() * (c.max - c.v + 1)) : applyOp(a, c.op, c.v);
        host.refresh();
        break;
      }
      case 'gold': state.addGold(c.n); break;
      case 'item': state.addItem(c.id, c.n); host.refresh(); break;
      case 'party': if (c.add) state.join(c.actor); else state.leave(c.actor); host.refresh(); break;
      case 'transfer': await host.transfer(c.map, c.x, c.y, c.dir); break;
      case 'route': await host.route(c.target, c.steps, c.wait, ctx.event); break;
      case 'balloon': await host.balloon(c.target, c.id, ctx.event); break;
      case 'erase': host.erase(ctx.event); break;
      case 'exit': return Flow.Exit;
      case 'wait': await host.wait(c.frames); break;
      case 'tint': case 'flash': case 'shake': case 'transparent': case 'audio': await host.effect(c); break;
      case 'battle': {
        const r = await host.battle(c.troop, c.canEscape, c.canLose);
        const branch = r === 'win' ? c.win : r === 'lose' ? c.lose : c.escape;
        const f = branch ? await exec(branch, ctx) : Flow.Next;
        if (f !== Flow.Next) return f;
        break;
      }
      case 'shop': await host.shop(c.goods.filter(g => !g.cond || state.check(g.cond, ctx.map, ctx.event)).map(({ id, price }) => ({ id, price }))); break;
      case 'name': await host.nameInput(c.actor, c.max); break;
      case 'hp': host.hp(c.n, c.allowDeath); break;
      case 'healAll': host.healAll(); break;
      case 'save': await host.save(); break;
      case 'credits': await host.credits(); break;
      case 'tutorial': {
        // Cada tutorial sale una sola vez por partida.
        const key = tutorialFlag(c.id);
        if (own(state.flags, key)) break;
        state.flags[key] = true;
        await host.tutorial(c.id);
        break;
      }
    }
  }
  return Flow.Next;
}

function applyOp(a: number, op: 'set' | 'add' | 'sub' | 'mul' | 'div' | 'mod', v: number): number {
  switch (op) {
    case 'set': return v;
    case 'add': return a + v;
    case 'sub': return a - v;
    case 'mul': return a * v;
    case 'div': return v ? Math.floor(a / v) : 0;
    case 'mod': return v ? a % v : 0;
  }
}

/** Un manejador por comando propio: recibe el comando y el contexto; true sale del evento. */
export type Handlers<X extends CustomCmd, S extends EventState, H extends Host> = {
  [K in X['t']]: (cmd: Extract<X, { t: K }>, ctx: Ctx<X, S, H>) => Promise<boolean | void> | boolean | void;
};

/**
 * Un intérprete con los comandos propios de un juego, ya tipado con su partida (`S`) y su host (`H`):
 *
 *   const { run, activePage } = createInterpreter<MiCmd, MiPartida, MiHost>({
 *     pesca: async (cmd, { host }) => { await host.pescar(cmd.lugar); },
 *   });
 */
export function createInterpreter<X extends CustomCmd = never, S extends EventState = EventState, H extends Host = Host>(handlers: Handlers<X, S, H>) {
  return {
    run(cmds: Cmd<X>[], ctx: Omit<Ctx<X, S, H>, 'custom'>): Promise<boolean> {
      const full: Ctx<X, S, H> = {
        ...ctx,
        custom: c => {
          // Solo los manejadores propios: `toString` o `constructor` no son comandos del juego.
          const h = own(handlers as unknown as Record<string, (cmd: X, ctx: Ctx<X, S, H>) => Promise<boolean | void> | boolean | void>, c.t);
          if (typeof h !== 'function') throw new Error(`Comando desconocido: ${c.t}`);
          return h(c, full);
        },
      };
      return run(cmds, full);
    },
    activePage: (ev: MapEvent<X>, state: Pick<S, 'check'>, map: number) => activePage(ev, state, map),
  };
}
