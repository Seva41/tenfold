// Piezas que comparten los menús: colores como número, caras y los tipos de lo que dibuja el juego.
import type Phaser from 'phaser';

/** Un color `#rrggbb` como número (para `fillStyle`). */
export const hex = (c: string) => Number.parseInt(c.replace('#', ''), 16);
/** Un número de color como `#rrggbb` (para un texto). */
export const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Dibuja algo del juego (un ícono, una cara) con su centro o su esquina en (x, y); null si no hay dibujo. */
export type Draw = (id: string, x: number, y: number, size: number) => Phaser.GameObjects.GameObject | null;

/** Color de una diferencia: sube, baja o igual. */
export function diffColor(d: number, colors: { good: string; bad: string; dim: string }) {
  if (d > 0) return colors.good;
  return d < 0 ? colors.bad : colors.dim;
}
