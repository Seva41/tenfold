// Herramientas para dibujar píxel por píxel en una imagen en memoria: ruido, trama, humo, piedras, ondas, destellos y
// dibujos escritos en texto. Sin Phaser y sin estado: si lo que se dibuja sale solo del tiempo y de una semilla, el mismo
// instante da siempre el mismo dibujo, y un cuadro suelto se puede mirar o comparar en Node. `PixelSheet`
// (render/sheet.ts) pone la imagen en pantalla.

export type RGB = readonly [number, number, number];
/** Una imagen RGBA en memoria: 4 bytes por píxel, por filas (lo que lleva un `ImageData`). */
export interface Pixels { readonly data: Uint8ClampedArray; readonly w: number; readonly h: number }
export const createPixels = (w: number, h: number): Pixels => ({ data: new Uint8ClampedArray(w * h * 4), w, h });
/** La deja transparente (al empezar cada cuadro). */
export const wipe = (b: Pixels) => { b.data.fill(0); };

export const TAU = Math.PI * 2;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const easeOut = (u: number) => 1 - (1 - clamp(u)) ** 3;
/** Azar fijo de 0 a 1 para un número: el mismo `n` da siempre lo mismo. */
export const rand = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const cell = (x: number, y: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruido suave de 0 a 1. */
export function noise(x: number, y: number) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return mix(mix(cell(x0, y0), cell(x0 + 1, y0), u), mix(cell(x0, y0 + 1), cell(x0 + 1, y0 + 1), u), v);
}
/** Trama ordenada de 4x4: los degradados quedan con puntos, como en el pixel art, y no lisos. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
export const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

/** Pinta un píxel sobre lo que haya (`a`, su opacidad). Fuera de la imagen no hace nada. */
export function px(b: Pixels, x: number, y: number, c: RGB, a = 1) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= b.w || y >= b.h || a <= 0) return;
  const d = b.data, i = (y * b.w + x) * 4, under = d[i + 3] / 255, out = a + under * (1 - a);
  for (let k = 0; k < 3; k++) d[i + k] = (c[k] * a + d[i + k] * under * (1 - a)) / out;
  d[i + 3] = out * 255;
}
/** Un círculo lleno. */
export function blob(b: Pixels, cx: number, cy: number, r: number, c: RGB, a = 1) {
  for (let y = Math.ceil(cy - r); y <= cy + r; y++) for (let x = Math.ceil(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) px(b, x, y, c, a);
}

/** De 0 a 1 entre `a` y `b`, suave en los dos extremos. */
export const ramp = (v: number, a: number, b: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
export function rect(b: Pixels, x: number, y: number, w: number, h: number, c: RGB, a = 1) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(b, x + i, y + j, c, a);
}
export function line(b: Pixels, x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let k = 0; k <= n; k++) px(b, Math.round(mix(x0, x1, k / n)), Math.round(mix(y0, y1, k / n)), c, a);
}
/** Destello de cuatro puntas (`r`, su largo). */
export function glint(b: Pixels, x: number, y: number, r: number, c: RGB, core: RGB) {
  x = Math.round(x); y = Math.round(y);
  for (let k = 1; k <= r; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) px(b, x + dx, y + dy, k <= r * 0.5 ? core : c);
  if (r >= 0.5) px(b, x, y, core);
  if (r >= 4) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) px(b, x + dx, y + dy, c);
}

/** Tres tonos, del que recibe la luz al que queda en sombra. */
export type Tones = readonly [RGB, RGB, RGB];
/** Una bocanada de humo o polvo: borde roto por el ruido, luz desde arriba y, al apagarse (`a`), tramada. */
export function puff(b: Pixels, cx: number, cy: number, r: number, c: Tones, a: number, t: number, seed: number) {
  if (r < 1 || a <= 0) return;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(b.w - 1, Math.ceil(cx + r)), y1 = Math.min(b.h - 1, Math.ceil(cy + r));
  for (let y = Math.max(0, Math.floor(cy - r)); y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (a < 1 && dither(x, y) > a) continue;
    const dx = (x - cx) / r, dy = (y - cy) / r, d = Math.hypot(dx, dy);
    if (d >= 1) continue;
    const n = noise((x - cx) / 7 + seed * 13.7, (y - cy) / 7 + seed * 5.1 + t * 0.9);
    if (1 - d + (n - 0.5) * 0.9 < 0.22) continue;
    const s = -dy * 0.75 - dx * 0.3 + (n - 0.5) * 1.3;
    px(b, x, y, s > 0.28 ? c[0] : s > -0.3 ? c[1] : c[2]);
  }
}
/** Una piedra de caras planas con contorno, girada `rot`. */
export function rock(b: Pixels, cx: number, cy: number, r: number, c: Tones, edge: RGB, seed: number, rot: number) {
  const n = 5 + Math.floor(rand(seed) * 3), slice = TAU / n, squash = 0.78 + rand(seed + 5) * 0.2;
  for (let y = Math.floor(-r - 1); y <= r + 1; y++) for (let x = Math.floor(-r - 1); x <= r + 1; x++) {
    const ca = Math.cos(rot), sa = Math.sin(rot), u = x * ca + y * sa, v = (y * ca - x * sa) / squash, d = Math.hypot(u, v);
    const ang = Math.atan2(v, u) + TAU, k = Math.floor(ang / slice), side = (r * Math.cos(slice / 2) * (0.9 + 0.1 * rand(seed + (k % n)))) / Math.cos(ang - (k + 0.5) * slice);
    if (d > side) continue;
    const face = (k + 0.5) * slice + rot, lit = -Math.sin(face) * 0.8 - Math.cos(face) * 0.45;
    px(b, cx + x, cy + y, d > side - 1.1 && r > 2 ? edge : d < side * 0.42 ? c[lit > -0.4 ? 0 : 1] : lit > 0.35 ? c[0] : lit > -0.35 ? c[1] : c[2]);
  }
}
/** Un dibujo chico: una fila de texto por fila de píxeles; lo que no está en `pal` es transparente. */
export interface Stamp { rows: string[]; pal: Record<string, RGB> }
/** Pone un dibujo con su centro en (cx, cy), girado y a escala (al píxel más cercano). */
export function stamp(b: Pixels, s: Stamp, cx: number, cy: number, rot = 0, scale = 1) {
  const w = s.rows[0].length, h = s.rows.length, R = Math.ceil((Math.hypot(w, h) / 2) * scale) + 1, ca = Math.cos(rot), sa = Math.sin(rot);
  cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const u = Math.floor((x * ca + y * sa) / scale + w / 2), v = Math.floor((y * ca - x * sa) / scale + h / 2), c = s.pal[s.rows[v]?.[u]];
    if (c) px(b, cx + x, cy + y, c);
  }
}
/** Onda de choque sobre el suelo (vista de lado, más baja que ancha), tramada al apagarse. */
export function shockwave(b: Pixels, cx: number, cy: number, r: number, w: number, c: Tones, a: number, ry = 0.66) {
  if (a <= 0 || w <= 0) return;
  for (let y = Math.max(0, Math.floor(cy - r * ry - w)); y < Math.min(b.h, cy + r * ry + w); y++) for (let x = Math.max(0, Math.floor(cx - r - w)); x < Math.min(b.w, cx + r + w); x++) {
    const v = 1 - Math.abs(Math.hypot(x - cx, (y - cy) / ry) - r) / w;
    if (v <= 0 || dither(x, y) > a * 1.6) continue;
    px(b, x, y, v > 0.8 ? c[0] : v > 0.45 ? c[1] : c[2], 0.9);
  }
}
/** Un charco de luz en escalones tramados. */
export function pool(b: Pixels, cx: number, cy: number, r: number, c: RGB, a: number, ry = 0.66) {
  if (r < 1 || a <= 0) return;
  for (let y = Math.max(0, Math.floor(cy - r * ry)); y < Math.min(b.h, cy + r * ry); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(b.w, cx + r); x++) {
    const d = Math.hypot(x - cx, (y - cy) / ry) / r;
    if (d < 1) px(b, x, y, c, (Math.floor((1 - d) * 5 + dither(x, y)) / 5) * a);
  }
}
