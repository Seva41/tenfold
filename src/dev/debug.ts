// Lo que un menú de depuración necesita saber de los eventos, sin Phaser: los interruptores que usa la historia, una
// casilla de llegada para viajar a un mapa y la lista de comandos de una escena (para volver a verla).
import type { Cmd, CustomCmd, MapEvent } from '../events/dsl';
import { isCoreCmd } from '../events/interp';

/** Recorre cualquier estructura (eventos, páginas, comandos) y llama a `fn` con cada objeto que encuentra. */
export function walkObjects(v: unknown, fn: (o: Record<string, unknown>) => void) {
  if (Array.isArray(v)) v.forEach(x => walkObjects(x, fn));
  else if (v && typeof v === 'object') { fn(v as Record<string, unknown>); Object.values(v).forEach(x => walkObjects(x, fn)); }
}

/** Interruptores que usa la historia: los que alguna condición lee o algún comando cambia, en orden. */
export function flagsUsed(events: Iterable<MapEvent<CustomCmd>[]>): string[] {
  const names = new Set<string>();
  for (const list of events) walkObjects(list, o => { if ((o.k === 'flag' || o.t === 'flag') && typeof o.name === 'string') names.add(o.name); });
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Un mapa para viajar: tamaño y colisión (0 = se pisa). */
export interface ArrivalMap { width: number; height: number; collision: ArrayLike<number> }

/**
 * Casilla de llegada a un mapa: el destino de una transferencia hacia él, el inicio del juego si empieza ahí, o la
 * casilla libre más cercana al centro.
 */
export function arrivalOf(map: number, meta: ArrivalMap, events: Iterable<MapEvent<CustomCmd>[]>, start?: { map: number; x: number; y: number }): [number, number] {
  let found: [number, number] | null = null;
  for (const list of events) {
    walkObjects(list, o => { if (!found && o.t === 'transfer' && o.map === map) found = [o.x as number, o.y as number]; });
    if (found) return found;
  }
  if (start?.map === map) return [start.x, start.y];
  let best: [number, number] = [0, 0], bestD = Infinity;
  for (let y = 0; y < meta.height; y++) for (let x = 0; x < meta.width; x++) {
    if (meta.collision[y * meta.width + x]) continue;
    const d = Math.hypot(x - meta.width / 2, y - meta.height / 2);
    if (d < bestD) { bestD = d; best = [x, y]; }
  }
  return best;
}

/**
 * La lista de comandos más interna que contiene un diálogo con ese texto. Sirve para reproducir una escena ubicándola
 * por una frase suya, sin ids de eventos (que cambian al agregar contenido).
 */
export function findScene<X extends CustomCmd>(events: Iterable<MapEvent<X>[]>, text: string): Cmd<X>[] | null {
  const inList = (list: Cmd<X>[]): Cmd<X>[] | null => {
    for (const c of list) {
      if (!isCoreCmd(c)) continue;
      const inner: Cmd<X>[][] = c.t === 'if' ? [c.then, c.else ?? []] : c.t === 'choice' ? c.branches : c.t === 'loop' ? [c.cmds]
        : c.t === 'battle' ? [c.win ?? [], c.lose ?? [], c.escape ?? []] : [];
      for (const l of inner) { const r = inList(l); if (r) return r; }
    }
    return list.some(c => isCoreCmd(c) && c.t === 'say' && c.text.includes(text)) ? list : null;
  };
  for (const list of events) for (const ev of list) for (const p of ev.pages) { const l = inList(p.cmds); if (l) return l; }
  return null;
}
