// Verificador de mapas por casillas, para las pruebas y las herramientas de un juego: transferencias y eventos que no
// se pueden alcanzar (contacto sobre una casilla que no se pisa, acción sin un lado libre desde donde hablar) y bordes
// abiertos sin transferencia. No lee archivos: recibe la colisión y los eventos de cada mapa.
//
// La colisión es la de `map/world` (por casilla, un bit por lado bloqueado: abajo 1, izquierda 2, derecha 4, arriba 8).
import type { Cmd, CustomCmd, Dir, EventPage, MapEvent } from '../events/dsl';
import { isCoreCmd, walkCmds } from '../events/interp';

const DELTA: [Dir, number, number][] = [['down', 0, 1], ['left', -1, 0], ['right', 1, 0], ['up', 0, -1]];
const BIT: Record<Dir, number> = { down: 1, left: 2, right: 4, up: 8 };
const REV: Record<Dir, Dir> = { down: 'up', up: 'down', left: 'right', right: 'left' };

export interface LintProblem { map: number; name: string; x: number; y: number; kind: string; detail: string }

/** Todos los comandos de una página, también los anidados. */
export function cmdsOf<X extends CustomCmd>(p: EventPage<X>): Cmd<X>[] {
  const out: Cmd<X>[] = [];
  walkCmds(p.cmds, c => { out.push(c); });
  return out;
}

/** Si alguna página del evento transfiere a otro lugar. */
export const hasTransfer = <X extends CustomCmd>(e: MapEvent<X>) => e.pages.some(p => cmdsOf(p).some(c => c.t === 'transfer'));

/** Llegadas a cada mapa: los destinos de las transferencias de todos los eventos, más el inicio del juego. */
export function arrivalsOf<X extends CustomCmd>(events: Map<number, MapEvent<X>[]>, start: { map: number; x: number; y: number }): Map<number, [number, number][]> {
  const arrivals = new Map<number, [number, number][]>();
  const add = (m: number, x: number, y: number) => { if (!arrivals.has(m)) arrivals.set(m, []); arrivals.get(m)!.push([x, y]); };
  add(start.map, start.x, start.y);
  for (const evs of events.values()) for (const e of evs) for (const p of e.pages) for (const c of cmdsOf(p)) if (isCoreCmd(c) && c.t === 'transfer') add(c.map, c.x, c.y);
  return arrivals;
}

/** Casillas alcanzables desde `from` con esa colisión (sin contar los eventos sólidos: pueden moverse o irse). */
export function reachable(collision: ArrayLike<number>, w: number, h: number, from: [number, number][]): Uint8Array {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const reach = new Uint8Array(w * h), queue: number[] = [];
  for (const [x, y] of from) if (inside(x, y) && !reach[y * w + x]) { reach[y * w + x] = 1; queue.push(y * w + x); }
  for (let q = 0; q < queue.length; q++) {
    const x = queue[q] % w, y = Math.floor(queue[q] / w);
    for (const [d, dx, dy] of DELTA) {
      const nx = x + dx, ny = y + dy, k = ny * w + nx;
      if (!inside(nx, ny) || reach[k] || collision[y * w + x] & BIT[d] || collision[k] & BIT[REV[d]]) continue;
      reach[k] = 1; queue.push(k);
    }
  }
  return reach;
}

export interface LintMap<X extends CustomCmd = never> {
  id: number;
  name?: string;
  width: number;
  height: number;
  collision: ArrayLike<number>;
  /** Mostradores: se le habla a quien está detrás, a dos casillas. */
  counter?: ArrayLike<number | boolean>;
  events: MapEvent<X>[];
  /** Desde dónde se entra al mapa. */
  arrivals: [number, number][];
}

/** Revisa un mapa. Un mapa sin llegadas no se revisa (es huérfano: eso lo dice otra prueba). */
export function lintMap<X extends CustomCmd>(m: LintMap<X>): LintProblem[] {
  const w = m.width, h = m.height, problems: LintProblem[] = [];
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const reach = reachable(m.collision, w, h, m.arrivals);
  if (!reach.some(v => v)) return problems;
  const report = (x: number, y: number, kind: string, detail: string) => problems.push({ map: m.id, name: m.name ?? '', x, y, kind, detail });
  const transferAt = new Set<number>();
  for (const e of m.events) {
    const transfer = hasTransfer(e);
    if (transfer) transferAt.add(e.y * w + e.x);
    for (const [pi, p] of e.pages.entries()) {
      // Automáticos y paralelos no se activan a mano; una página sin comandos es solo un adorno.
      if (p.trigger === 'auto' || p.trigger === 'parallel' || !p.cmds.length) continue;
      const onCell = reach[e.y * w + e.x];
      // Se activa mirando el evento desde una casilla vecina alcanzable, o a través de un mostrador.
      const besideFacing = DELTA.some(([, dx, dy]) => {
        const nx = e.x - dx, ny = e.y - dy, fx = e.x - 2 * dx, fy = e.y - 2 * dy;
        return (inside(nx, ny) && reach[ny * w + nx]) || (inside(fx, fy) && reach[fy * w + fx] && !!m.counter?.[ny * w + nx]);
      });
      // Contacto "debajo/encima": hay que pisar la casilla. Contacto "igual": basta chocar desde al lado.
      if (p.trigger === 'touch' && p.priority !== 'same' && !onCell)
        report(e.x, e.y, transfer ? 'transferencia que no se puede pisar' : 'evento de contacto que no se puede pisar', `evento ${e.id} página ${pi + 1}`);
      if ((p.trigger === 'action' || (p.trigger === 'touch' && p.priority === 'same')) && !onCell && !besideFacing)
        report(e.x, e.y, transfer ? 'transferencia inalcanzable' : 'evento de acción inalcanzable', `evento ${e.id} página ${pi + 1}`);
    }
  }
  // Salidas: casillas alcanzables en el borde del mapa, sin transferencia en ella ni al lado.
  const near = (x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => transferAt.has((y + dy) * w + x + dx));
  const seen = new Set<string>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!reach[y * w + x] || (x > 0 && y > 0 && x < w - 1 && y < h - 1) || near(x, y)) continue;
    let side = 'este';
    if (y === 0) side = 'norte';
    else if (y === h - 1) side = 'sur';
    else if (x === 0) side = 'oeste';
    // Un tramo de borde abierto se reporta una vez.
    const key = `${side}:${side === 'norte' || side === 'sur' ? Math.floor(x / 6) : Math.floor(y / 6)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    report(x, y, 'borde abierto sin transferencia', `lado ${side}`);
  }
  return problems;
}
