// Dónde queda cada mapa en el mapa mundi. Un lugar al que se entra desde el mapa mundi queda en la casilla de su
// entrada; uno interior (una carpa, un piso de una torre), en la del lugar del que se llega a él, siguiendo las
// transferencias. Sin Phaser.
import type { Cmd, CustomCmd, MapEvent } from './dsl';
import { isCoreCmd, walkCmds } from './interp';

function transfers<X extends CustomCmd>(cmds: Cmd<X>[]) {
  const out: { map: number; x: number; y: number }[] = [];
  walkCmds(cmds, c => { if (isCoreCmd(c) && c.t === 'transfer') out.push({ map: c.map, x: c.x, y: c.y }); });
  return out;
}

/**
 * Casilla del mapa mundi (`WORLD`, su id) de cada mapa al que se llega (mapa → [x, y]). `direct`: los que tienen
 * entrada propia en el mapa mundi (por ejemplo, para escribir sus nombres sobre el mapa y solo listar los interiores).
 */
export function worldSpots<X extends CustomCmd>(events: Map<number, MapEvent<X>[]>, WORLD: number): { spots: Map<number, [number, number]>; direct: Set<number> } {
  const spots = new Map<number, [number, number]>();
  // Entradas desde el mapa mundi.
  for (const e of events.get(WORLD) ?? []) for (const p of e.pages) for (const t of transfers(p.cmds)) {
    if (t.map !== WORLD && !spots.has(t.map)) spots.set(t.map, [e.x, e.y]);
  }
  const direct = new Set(spots.keys());
  // Salidas al mapa mundi de los mapas que no tienen entrada propia (llegan por el borde): donde dejan al jugador.
  for (const [id, evs] of events) {
    if (id === WORLD || spots.has(id)) continue;
    for (const e of evs) for (const p of e.pages) for (const t of transfers(p.cmds)) if (t.map === WORLD && !spots.has(id)) spots.set(id, [t.x, t.y]);
  }
  // Interiores: la casilla del vecino (por transferencias en cualquier sentido) más cercano que ya la tenga.
  const links = new Map<number, Set<number>>();
  const link = (a: number, b: number) => { if (a === b || a === WORLD || b === WORLD) return; (links.get(a) ?? links.set(a, new Set()).get(a)!).add(b); (links.get(b) ?? links.set(b, new Set()).get(b)!).add(a); };
  for (const [id, evs] of events) for (const e of evs) for (const p of e.pages) for (const t of transfers(p.cmds)) link(id, t.map);
  let frontier = [...spots.keys()];
  while (frontier.length) {
    const next: number[] = [];
    for (const id of frontier) for (const n of links.get(id) ?? []) if (!spots.has(n)) { spots.set(n, spots.get(id)!); next.push(n); }
    frontier = next;
  }
  return { spots, direct };
}
