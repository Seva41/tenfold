// Recorrido automático de una historia, sin gráficos: camina casilla a casilla respetando la colisión y los eventos
// que bloquean, prueba los eventos que hacen avanzar la partida (con cada respuesta posible a sus preguntas) y elige
// el siguiente paso. Si nada avanza, prueba otra formación y, después, una búsqueda corta para los puzzles que piden
// varias acciones sin premio inmediato. Los combates se dan por ganados y los bloques empujables por resueltos en
// cuanto su sala se alcanza. Sirve para comprobar que la historia se puede terminar y para guardar puntos de control.
//
// No lee archivos: recibe los eventos, cómo leer cada mapa y el intérprete del juego.
import type { Cmd, CustomCmd, EventPage, MapEvent } from '../events/dsl';
import type { Ctx, EventState, Host } from '../events/interp';
import { DELTA, DIRS, edgeBlocked, type Ground } from '../map/grid';

/** Lo que el recorrido necesita de la partida. */
export interface WalkState extends EventState {
  map: number;
  x: number;
  y: number;
  dir: 'down' | 'left' | 'right' | 'up';
  items: Record<string, number>;
  party: string[];
  reserve: string[];
}

export interface WalkerConfig<X extends CustomCmd, S extends WalkState, D = unknown> {
  events: Map<number, MapEvent<X>[]>;
  /** Un mapa: tamaño, colisión, mostradores (se habla a través) y nombre. */
  meta(map: number): Ground & { counter?: ArrayLike<number | boolean>; name?: string };
  /** Copia la partida, y la pasa a datos y de vuelta (para los puntos de control). */
  clone(s: S): S;
  toJSON(s: S): D;
  fromJSON(d: D): S;
  /** El intérprete del juego. */
  run(cmds: Cmd<X>[], ctx: Ctx<X, S, Host>): Promise<unknown>;
  activePage(ev: MapEvent<X>, s: S, map: number): EventPage<X> | null | undefined;
  /** Anfitrión sin gráficos (por defecto, `headlessHost`). */
  host?(s: S, answers: number[], log: string[]): Host;
  /** Integrantes que no se sacan de la formación al probar otra. */
  fixed?: readonly string[];
  /** Una partida nueva. */
  create(): S;
}

/** Anfitrión sin gráficos: las preguntas se responden con `answers`, los combates se ganan y lo demás no hace nada. */
export function headlessHost<S extends WalkState>(s: S, answers: number[], log: string[], extra: object = {}): Host {
  const host: Host = {
    say: async c => { log.push(c.text); },
    choice: async () => answers.shift() ?? 0,
    transfer: async (map, x, y, dir) => { Object.assign(s, { map, x, y, dir: dir ?? s.dir }); },
    route: async (target, steps) => {
      if (target !== 'player') return;
      for (const st of steps) {
        let d: S['dir'] | null = null;
        if (st.m === 'move') d = st.dir;
        else if (st.m === 'forward') d = s.dir;
        if (st.m === 'turn') s.dir = st.dir;
        if (!d) continue;
        s.x += DELTA[d][0]; s.y += DELTA[d][1]; s.dir = d;
      }
    },
    balloon: async () => {}, wait: async () => {}, effect: async () => {}, erase: () => {},
    battle: async () => 'win', shop: async () => {}, nameInput: async () => {}, save: async () => {}, credits: async () => {}, tutorial: async () => {},
    hp: () => {}, healAll: () => {}, refresh: () => {},
  };
  return Object.assign(host, extra);
}

const on = (o: Record<string, boolean | number>) => Object.keys(o).filter(k => o[k]).sort().map(k => `${k}=${o[k]}`);
/** Huella del progreso, sin la posición. */
export const progress = (s: WalkState) => JSON.stringify([on(s.flags), on(s.vars), on(s.self), on(s.items), [...s.party, ...s.reserve].sort()]);

interface Live<X extends CustomCmd> { ev: MapEvent<X>; page: EventPage<X> }
const solid = <X extends CustomCmd>(l: Live<X>) => !l.page.through && l.page.priority === 'same' && !l.page.push;

/** Variantes de respuesta para los menús de opciones de un evento. */
function answerSets<X extends CustomCmd>(cmds: Cmd<X>[]): number[][] {
  let max = 0, count = 0;
  const walk = (list: Cmd<X>[]) => {
    for (const c of list) {
      if (c.t === 'choice' && 'branches' in c) { count++; max = Math.max(max, c.options.length); c.branches.forEach(walk); }
      if (c.t === 'if' && 'then' in c) { walk(c.then); if (c.else) walk(c.else); }
    }
  };
  walk(cmds);
  if (!count) return [[]];
  // Cada opción del primer menú respondiendo "sí" (la primera) a lo que venga después, y la misma opción en todos.
  const sets: number[][] = [];
  for (let i = 0; i < max; i++) { sets.push([i, 0, 0, 0, 0, 0]); if (i && count > 1) sets.push(Array(6).fill(i)); }
  return sets;
}

export interface WalkOption<S> { next: S; label: string; gain: number; map: number }

/** Lo que se guarda en un punto de control para poder retomar el recorrido. */
export interface WalkerData<D = unknown> { state: D; ever: string[]; tried: string[]; visited: number[]; touched: number[]; steps: number }

export class Walker<X extends CustomCmd, S extends WalkState, D = unknown> {
  s: S;
  /** Todo lo que alguna vez estuvo activo: un paso que apaga un interruptor al encender otro sigue contando como avance. */
  ever = new Set<string>();
  tried = new Set<string>();
  /** Mapas donde se avanzó o que se recorrieron en el camino principal. */
  visited = new Set<number>();
  /** Todo mapa que el recorrido llegó a mirar: si alguno cambia, lo hecho desde ese punto ya no vale. */
  touched = new Set<number>();
  steps = 0;
  exploreCalls = 0;

  private readonly events: Map<number, MapEvent<X>[]>;

  constructor(private readonly cfg: WalkerConfig<X, S, D>, private readonly log: (line: string) => void = () => {}) {
    this.events = cfg.events;
    this.s = cfg.create();
  }

  toJSON(): WalkerData<D> {
    return { state: this.cfg.toJSON(this.s), ever: [...this.ever], tried: [...this.tried], visited: [...this.visited], touched: [...this.touched], steps: this.steps };
  }

  /** Retoma lo guardado con `toJSON`. */
  load(d: WalkerData<D>): this {
    this.s = this.cfg.fromJSON(d.state);
    this.ever = new Set(d.ever); this.tried = new Set(d.tried); this.visited = new Set(d.visited); this.touched = new Set(d.touched); this.steps = d.steps;
    return this;
  }

  private marksOf(s: S) {
    // Cada valor nuevo de una variable también es avance: los puzzles por secuencia suben una variable en cada acierto
    // y son más largos que lo que alcanza la búsqueda corta.
    return [...on(s.flags).map(k => 'f:' + k.split('=')[0]), ...on(s.self).map(k => 's:' + k.split('=')[0]), ...on(s.vars).map(k => 'v:' + k), ...[...s.party, ...s.reserve].map(a => 'a:' + a)];
  }
  remember(s = this.s) { this.marksOf(s).forEach(m => this.ever.add(m)); }
  score(s: S) { return this.ever.size + this.marksOf(s).filter(m => !this.ever.has(m)).length; }

  private liveEvents(s: S, map: number): Live<X>[] {
    return (this.events.get(map) ?? []).map(ev => ({ ev, page: this.cfg.activePage(ev, s, map)! })).filter(l => l.page);
  }

  private async simulate(s: S, map: number, l: Live<X>, answers: number[]) {
    const t = this.cfg.clone(s), log: string[] = [];
    const host = this.cfg.host ? this.cfg.host(t, [...answers], log) : headlessHost(t, [...answers], log);
    await this.cfg.run(l.page.cmds, { state: t, host, map, event: l.ev.id });
    return { s: t, log };
  }

  /** Ejecuta los eventos automáticos del mapa actual hasta que no quede ninguno que cambie algo. */
  async settle(s: S): Promise<S> {
    for (let guard = 0; guard < 50; guard++) {
      const autos = this.liveEvents(s, s.map).filter(l => l.page.trigger === 'auto' || l.page.trigger === 'parallel');
      const before = progress(s) + s.map;
      let changed = false;
      for (const a of autos) {
        const r = await this.simulate(s, s.map, a, []);
        if (progress(r.s) + r.s.map !== before) { s = r.s; changed = true; break; }
      }
      if (!changed) return s;
    }
    return s;
  }

  /** Los puzzles de empujar bloques se dan por resueltos en cuanto su sala es alcanzable (el recorrido no empuja). */
  private solvePlates() {
    for (const map of this.visited) for (const l of this.liveEvents(this.s, map)) if (l.page.plate && !this.s.flags[l.page.plate]) this.s.flags[l.page.plate] = true;
  }

  /** Explora desde una posición: camina, cruza transferencias y reúne los eventos que cambian el progreso. */
  async explore(origin: S): Promise<{ options: WalkOption<S>[]; maps: Set<number> }> {
    this.exploreCalls++;
    const options: WalkOption<S>[] = [], maps = new Set<number>();
    const seen = new Set<string>();
    const queue: S[] = [origin];
    const base = progress(origin), baseScore = this.score(origin);
    while (queue.length) {
      const s0 = queue.shift()!;
      const m = this.cfg.meta(s0.map), w = m.width, h = m.height;
      maps.add(s0.map); this.touched.add(s0.map);
      const live = this.liveEvents(s0, s0.map);
      const blockers = new Set(live.filter(solid).map(l => `${l.ev.x},${l.ev.y}`));
      const byPos = new Map<string, Live<X>[]>();
      for (const l of live) { const k = `${l.ev.x},${l.ev.y}`; byPos.set(k, [...(byPos.get(k) ?? []), l]); }
      // Cada evento se evalúa una vez por mapa, aunque se le pueda hablar desde varias casillas.
      const evaluated = new Set<number>();
      const blocksCache = new Map<number, boolean>();
      const consider = async (l: Live<X>, from: S) => {
        if (evaluated.has(l.ev.id)) return;
        evaluated.add(l.ev.id);
        for (const answers of answerSets(l.page.cmds)) {
          const r = await this.simulate(from, from.map, l, answers);
          let t = r.s;
          if (t.map !== from.map) t = await this.settle(t);
          if (progress(t) !== base) {
            options.push({ next: t, gain: this.score(t) - baseScore, map: from.map, label: `mapa ${from.map} «${this.cfg.meta(from.map).name ?? ''}» evento ${l.ev.id} (${l.ev.name})${r.log[0] ? ': ' + r.log[0].slice(0, 60) : ''}` });
          } else if (t.map !== from.map || t.x !== from.x || t.y !== from.y) {
            const k = `${t.map}:${t.x},${t.y}`;
            if (!seen.has(k)) { seen.add(k); queue.push(t); }
          }
        }
      };
      seen.add(`${s0.map}:${s0.x},${s0.y}`);
      const tiles: [number, number][] = [[s0.x, s0.y]];
      const visitedTiles = new Set([`${s0.x},${s0.y}`]);
      while (tiles.length) {
        const [x, y] = tiles.shift()!;
        const here = Object.assign(this.cfg.clone(s0), { x, y });
        for (const d of DIRS) {
          const nx = x + DELTA[d][0], ny = y + DELTA[d][1], k = `${nx},${ny}`;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const at = byPos.get(k) ?? [];
          // Eventos sólidos: se les habla o se choca con ellos desde la casilla vecina.
          for (const l of at.filter(solid)) if (l.page.cmds.length && (l.page.trigger === 'action' || l.page.trigger === 'touch')) await consider(l, Object.assign(this.cfg.clone(here), { dir: d }));
          // Mostradores: se habla a través.
          if (m.counter?.[ny * w + nx]) for (const l of byPos.get(`${nx + DELTA[d][0]},${ny + DELTA[d][1]}`) ?? []) if (l.page.trigger === 'action' && l.page.cmds.length) await consider(l, Object.assign(this.cfg.clone(here), { dir: d }));
          if (visitedTiles.has(k) || blockers.has(k)) continue;
          if (edgeBlocked(m, x, y, d)) continue;
          // Eventos que se pisan: si hacen algo, pisar la casilla es ejecutarlos.
          const stepOn = at.filter(l => !solid(l) && l.page.cmds.length && (l.page.trigger === 'touch' || l.page.trigger === 'action'));
          let walkable = true;
          for (const l of stepOn) {
            const from = Object.assign(this.cfg.clone(s0), { x: nx, y: ny, dir: d });
            if (!blocksCache.has(l.ev.id)) {
              const r = await this.simulate(from, from.map, l, []);
              blocksCache.set(l.ev.id, l.page.trigger === 'touch' && (r.s.map !== from.map || r.s.x !== nx || r.s.y !== ny || progress(r.s) !== base));
            }
            if (blocksCache.get(l.ev.id)) walkable = false;
            await consider(l, from);
          }
          visitedTiles.add(k);
          if (walkable) tiles.push([nx, ny]);
        }
      }
    }
    return { options, maps };
  }

  /** Da un paso de historia. Devuelve una descripción, o null si no queda nada que hacer. */
  async step(): Promise<string | null> {
    this.solvePlates();
    const s = this.s;
    const { options, maps } = await this.explore(s);
    // Primero lo que ocurre en mapas recién descubiertos: evita entretenerse con palancas ya resueltas.
    const fresh = (o: WalkOption<S>) => (this.visited.has(o.map) ? 0 : 1);
    let pick: WalkOption<S> | undefined = options.filter(o => o.gain > 0 && !this.tried.has(progress(o.next))).sort((a, b) => fresh(b) - fresh(a) || b.gain - a.gain)[0];
    maps.forEach(m => this.visited.add(m));
    if (!pick && s.reserve.length) {
      // Sin avance posible: prueba otra formación (algunos sellos piden a un integrante concreto).
      for (const out of s.party.filter(a => !this.cfg.fixed?.includes(a))) for (const inn of s.reserve) {
        if (pick) break;
        const t = this.cfg.clone(s);
        t.party[t.party.indexOf(out)] = inn; t.reserve[t.reserve.indexOf(inn)] = out;
        const alt = (await this.explore(t)).options.filter(o => o.gain > 0 && !this.tried.has(progress(o.next))).sort((a, b) => b.gain - a.gain)[0];
        if (alt) pick = { ...alt, label: `[entra ${inn} por ${out}] ${alt.label}` };
      }
    }
    pick ??= await this.search(options);
    if (!pick) {
      this.log(`Sin opciones. Mapas explorados: ${[...maps].join(',')}. Descartadas: ${options.slice(0, 8).map(o => `${o.gain}:${o.label.slice(0, 60)}`).join(' | ')}`);
      return null;
    }
    this.tried.add(progress(pick.next));
    this.s = await this.settle(pick.next);
    this.remember();
    this.steps++;
    return pick.label;
  }

  /**
   * Puzzles que exigen varias acciones sin premio inmediato (botones, fogatas en orden...): búsqueda corta,
   * dentro del mismo mapa, hasta encontrar avance o un mapa nuevo.
   */
  private async search(first: WalkOption<S>[]): Promise<WalkOption<S> | undefined> {
    const s = this.s;
    let frontier: { st: S; path: string[]; map: number }[] = [{ st: s, path: [], map: -1 }];
    const local = new Set([progress(s)]);
    for (let depth = 0; depth < 3; depth++) {
      const nextFrontier: typeof frontier = [];
      for (const node of frontier) {
        const opts = depth === 0 ? first : (await this.explore(node.st)).options;
        for (const o of opts) {
          if (node.map >= 0 && o.map !== node.map) continue;
          const t = await this.settle(o.next), key = progress(t);
          if (local.has(key)) continue;
          local.add(key);
          const path = [...node.path, o.label.slice(0, 50)];
          const found = { next: t, gain: 0, map: o.map, label: `[búsqueda] ${path.join(' → ')}` };
          if (this.score(t) > this.score(s)) return found;
          const ex = await this.explore(t);
          if ([...ex.maps].some(m => !this.visited.has(m)) || ex.options.some(x => x.map === o.map && this.score(x.next) > this.score(s))) return found;
          nextFrontier.push({ st: t, path, map: o.map });
        }
      }
      frontier = nextFrontier.slice(0, 24);
    }
    return undefined;
  }
}
