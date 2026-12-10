// Intérprete de eventos: recorre los comandos de una página y le pide al `Host` lo que se ve o se oye (diálogos,
// transferencias, combates...). No sabe de Phaser: el juego implementa el host con sus escenas; las herramientas
// (pruebas, un bot que juega solo), sin gráficos.
import type { Cmd, Cond, CoreCmd, CustomCmd, Dir, EffectCmd, EventPage, MapEvent, RouteStep, SayCmd, Target } from './dsl';

export type BattleResult = 'win' | 'lose' | 'escape';

/** Lo que el intérprete necesita del estado de la partida. */
export interface EventState {
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  /** Interruptores propios de cada evento, por `selfKey`. */
  self: Record<string, boolean>;
  check(c: Cond, map: number, event: number): boolean;
  addGold(n: number): void;
  addItem(id: string, n: number): void;
  join(actor: string): void;
  leave(actor: string): void;
}

/** Clave de un interruptor propio de un evento. */
export const selfKey = (map: number, event: number, key: string) => `${map}:${event}:${key}`;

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

export interface Ctx<X extends CustomCmd = never> {
  state: EventState;
  host: Host;
  map: number;
  event: number;
  /** Los comandos propios del juego. Devuelve true si se pidió salir del evento. */
  custom?: (cmd: X) => Promise<boolean | void>;
}

const CORE = new Set<string>(['say', 'choice', 'if', 'flag', 'self', 'var', 'gold', 'item', 'party', 'transfer', 'route', 'balloon',
  'erase', 'exit', 'wait', 'tint', 'flash', 'shake', 'transparent', 'audio', 'battle', 'shop', 'name', 'hp', 'healAll', 'save',
  'credits', 'tutorial'] satisfies CoreCmd['t'][]);

/** Página activa de un evento: la última cuyas condiciones se cumplen. */
export function activePage<X extends CustomCmd>(ev: MapEvent<X>, state: Pick<EventState, 'check'>, map: number): EventPage<X> | null {
  for (let i = ev.pages.length - 1; i >= 0; i--) {
    if (ev.pages[i].conds.every(c => state.check(c, map, ev.id))) return ev.pages[i];
  }
  return null;
}

/** Ejecuta una lista de comandos. Devuelve true si se pidió salir del evento. */
export async function run<X extends CustomCmd>(cmds: Cmd<X>[], ctx: Ctx<X>): Promise<boolean> {
  const { state, host } = ctx;
  for (const [k, cmd] of cmds.entries()) {
    if (!CORE.has(cmd.t)) {
      if (await ctx.custom?.(cmd as X)) return true;
      continue;
    }
    const c = cmd as CoreCmd<X>;
    switch (c.t) {
      // La pregunta queda a la vista mientras se elige (antes la lista salía sola, sin el texto).
      case 'say': await host.say(cmds[k + 1]?.t === 'choice' ? { ...c, hold: true } : c); break;
      case 'choice': {
        const i = await host.choice(c.options, c.cancel);
        if (c.branches[i] && await run(c.branches[i], ctx)) return true;
        break;
      }
      case 'if': {
        const branch = state.check(c.cond, ctx.map, ctx.event) ? c.then : c.else;
        if (branch && await run(branch, ctx)) return true;
        break;
      }
      case 'flag': state.flags[c.name] = c.v; host.refresh(); break;
      case 'self': state.self[selfKey(ctx.map, ctx.event, c.key)] = c.v; host.refresh(); break;
      case 'var': {
        const a = state.vars[c.name] ?? 0;
        state.vars[c.name] = c.op === 'set' ? c.v : c.op === 'add' ? a + c.v : a - c.v;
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
      case 'exit': return true;
      case 'wait': await host.wait(c.frames); break;
      case 'tint': case 'flash': case 'shake': case 'transparent': case 'audio': await host.effect(c); break;
      case 'battle': await host.battle(c.troop, c.canEscape, c.canLose); break;
      case 'shop': await host.shop(c.goods.filter(g => !g.cond || state.check(g.cond, ctx.map, ctx.event)).map(({ id, price }) => ({ id, price }))); break;
      case 'name': await host.nameInput(c.actor, c.max); break;
      case 'hp': host.hp(c.n, c.allowDeath); break;
      case 'healAll': host.healAll(); break;
      case 'save': await host.save(); break;
      case 'credits': await host.credits(); break;
      case 'tutorial': {
        // Cada tutorial sale una sola vez por partida.
        const key = `Tutorial_${c.id}`;
        if (state.flags[key]) break;
        state.flags[key] = true;
        await host.tutorial(c.id);
        break;
      }
    }
  }
  return false;
}
