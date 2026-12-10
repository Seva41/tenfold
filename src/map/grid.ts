// Cuadrícula de un mapa: direcciones y colisión por casilla (`MapMeta.collision`: 1 abajo, 2 izquierda, 4 derecha y
// 8 arriba bloqueados). Sin Phaser.
import type { Dir, MapMeta } from '../events/dsl';

export const DIRS: readonly Dir[] = ['down', 'left', 'right', 'up'];
export const DELTA: Readonly<Record<Dir, readonly [number, number]>> = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] };
export const REVERSE: Readonly<Record<Dir, Dir>> = { down: 'up', up: 'down', left: 'right', right: 'left' };
export const BLOCK_BIT: Readonly<Record<Dir, number>> = { down: 1, left: 2, right: 4, up: 8 };

/** Lo que la colisión necesita de un mapa. */
export type Ground = Pick<MapMeta, 'width' | 'height' | 'collision'>;

export const inBounds = (m: Pick<MapMeta, 'width' | 'height'>, x: number, y: number) => x >= 0 && y >= 0 && x < m.width && y < m.height;

/**
 * Salir de (x, y) hacia `dir` lo impide la colisión: el borde del mapa, el lado de salida de esta casilla o el de
 * entrada de la siguiente. No mira personajes ni eventos.
 */
export function edgeBlocked(m: Ground, x: number, y: number, dir: Dir): boolean {
  const [dx, dy] = DELTA[dir], nx = x + dx, ny = y + dy;
  if (!inBounds(m, nx, ny)) return true;
  return !!(m.collision[y * m.width + x] & BLOCK_BIT[dir]) || !!(m.collision[ny * m.width + nx] & BLOCK_BIT[REVERSE[dir]]);
}

/** Dirección en que (x, y) mira hacia (tx, ty): por el eje en que más se separan. */
export function dirToward(x: number, y: number, tx: number, ty: number): Dir | null {
  const dx = tx - x, dy = ty - y;
  if (!dx && !dy) return null;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}
