// Autotiles de 47 piezas leídos desde los píxeles de una hoja, y medición de uniones entre casillas.
//
// Muchas hojas de terreno (tierra, agua, arena, nieve...) usan una plantilla de piezas con las 47 combinaciones de
// vecinos. En vez de escribir a mano qué pieza va con qué vecinos, se lee la plantilla de un conjunto limpio: para cada
// pieza se mira qué fracción de cada borde y de cada esquina es terreno. Sin dependencias: recibe los píxeles ya
// leídos (RGBA, como los de un PNG decodificado o un ImageData). Casillas de 16×16.

export type RGB = [number, number, number];
/** Una imagen ya leída: RGBA por píxel, fila por fila. */
export interface Pixels { width: number; height: number; data: ArrayLike<number> }

export function pixel(png: Pixels, x: number, y: number): [number, number, number, number] {
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
}

export function tileAverage(png: Pixels, c: number, r: number): RGB {
  let n = 0, s = [0, 0, 0];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const p = pixel(png, c * 16 + x, r * 16 + y);
    if (p[3] < 128) continue;
    n++; s = [s[0] + p[0], s[1] + p[1], s[2] + p[2]];
  }
  return n ? [s[0] / n, s[1] / n, s[2] / n] : [0, 0, 0];
}

/** Bits de vecinos: N, E, S, O y las cuatro diagonales. */
export const N = 1, E = 2, S = 4, W = 8, NE = 16, SE = 32, SW = 64, NW = 128;

/**
 * Firma de conectividad de una pieza: para cada lado, si más de la mitad del borde es terreno; para cada esquina, si
 * la esquina es terreno. "Terreno" es todo lo que no se parece al fondo (la orilla cuenta como terreno).
 */
export function signature(png: Pixels, c: number, r: number, background: RGB | null): number {
  const isIn = (x: number, y: number) => {
    const p = pixel(png, c * 16 + x, r * 16 + y);
    if (p[3] < 128) return 0;
    if (!background) return 1;
    return Math.hypot(p[0] - background[0], p[1] - background[1], p[2] - background[2]) < 70 ? 0 : 1;
  };
  const frac = (pts: [number, number][]) => pts.reduce((a, [x, y]) => a + isIn(x, y), 0) / pts.length;
  const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i);
  const edge = (fixed: number, horizontal: boolean) => frac(range(4, 12).map(v => (horizontal ? [v, fixed] : [fixed, v]) as [number, number]));
  const corner = (xs: number[], ys: number[]) => frac(xs.flatMap(x => ys.map(y => [x, y] as [number, number])));
  const bits: [number, number][] = [
    [N, edge(0, true)], [E, edge(15, false)], [S, edge(15, true)], [W, edge(0, false)],
    [NE, corner([14, 15], [0, 1])], [SE, corner([14, 15], [14, 15])], [SW, corner([0, 1], [14, 15])], [NW, corner([0, 1], [0, 1])],
  ];
  return bits.reduce((m, [bit, v]) => (v > 0.5 ? m | bit : m), 0);
}

/** Una diagonal solo importa si sus dos lados vecinos también conectan (autotile de 47 piezas). */
export function reduce(mask: number): number {
  let m = mask & (N | E | S | W);
  if (mask & NE && mask & N && mask & E) m |= NE;
  if (mask & SE && mask & S && mask & E) m |= SE;
  if (mask & SW && mask & S && mask & W) m |= SW;
  if (mask & NW && mask & N && mask & W) m |= NW;
  return m;
}

export interface BlobTile { dc: number; dr: number; sig: number }

/** Tabla posición → conexiones de la plantilla, leída de un conjunto de referencia. */
export function readTemplate(png: Pixels, c0: number, r0: number, background: RGB | null, cols = 10, rows = 5, minOpaque = 200, keep: (dc: number, dr: number) => boolean = () => true): BlobTile[] {
  const out: BlobTile[] = [];
  for (let dr = 0; dr < rows; dr++) for (let dc = 0; dc < cols; dc++) {
    const c = c0 + dc, r = r0 + dr;
    if ((c + 1) * 16 > png.width || (r + 1) * 16 > png.height) continue;
    let opaque = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (pixel(png, c * 16 + x, r * 16 + y)[3] > 128) opaque++;
    if (opaque < minOpaque || !keep(dc, dr)) continue;
    out.push({ dc, dr, sig: reduce(signature(png, c, r, background)) });
  }
  return out;
}

const bitCount = (n: number) => { let k = 0; for (; n; n &= n - 1) k++; return k; };

/**
 * Pieza para una máscara de vecinos. Exacta si existe; si no, la de menor diferencia (los lados pesan el doble que
 * las esquinas). Entre empates gana la primera de la plantilla, que es la versión lisa.
 */
export function pickBlob(template: BlobTile[], mask: number): BlobTile {
  const want = reduce(mask);
  let best = template[0], bestScore = Infinity;
  for (const t of template) {
    const diff = t.sig ^ want;
    const score = 2 * bitCount(diff & 15) + bitCount(diff & 0xf0);
    if (score < bestScore) { best = t; bestScore = score; if (!score) break; }
  }
  return best;
}

/** Diferencia media entre dos líneas de píxeles que se tocan (0 = continuas). Ignora píxeles transparentes. */
export function seamError(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0, n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 128 || b[i + 3] < 128) continue;
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    n++;
  }
  return n ? sum / n / 3 : 0;
}
