// Botones dibujados dentro del texto. Las marcas de teclas ({ok}, {cancel}, {menu}...) se muestran como el botón de
// verdad, con su forma y su color: una tecla con "Enter" en el teclado, un círculo oscuro con la A verde en un mando de
// Xbox, la ✕ azul de PlayStation, la cruceta... Qué se muestra depende de lo último que se usó (Pad.shown).
//
// Cómo funciona: `keyMarks` cambia cada marca por caracteres del área de uso privado de Unicode (uno por botón), que
// pasan intactos por parseText y wrap. Al dibujar, `drawRun` corta el texto en esos caracteres y pone una imagen en su
// lugar; `glyphMeasure` mide su ancho. Las imágenes se dibujan una vez por botón y tamaño (canvas 2D) y se reutilizan.
import Phaser from 'phaser';
import { Pad, type Style } from '../input/gamepad';
import { uiText } from '../text/locale';

const GLYPHS = [
  'k_enter', 'k_esc', 'k_z', 'k_x', 'k_space', 'k_shift', 'k_up', 'k_down', 'k_left', 'k_right', 'k_arrows', 'k_wasd',
  'xbox_a', 'xbox_b', 'xbox_menu', 'ps_cross', 'ps_circle', 'ps_options', 'nin_a', 'nin_b', 'nin_plus',
  'dpad', 'dpad_lr', 'dpad_ud', 'dpad_left', 'dpad_down', 'stick_l', 'l3', 'ls', 'nin_ls',
] as const;
/** Los botones fijos y, además, teclas con cualquier nombre (`key:F11`, de la marca {key:F11}). */
export type GlyphId = (typeof GLYPHS)[number] | `key:${string}`;

const BASE = 0xe100;
/** Desde aquí, las teclas con nombre ({key:...}), una por nombre en el orden en que aparecen. */
const FREE = BASE + 0x80;
const CH = Object.fromEntries(GLYPHS.map((g, i) => [g, String.fromCharCode(BASE + i)])) as Record<(typeof GLYPHS)[number], string>;
const named: string[] = [];
const namedChar = (label: string) => {
  let i = named.indexOf(label);
  if (i < 0) { i = named.length; named.push(label); }
  return String.fromCharCode(FREE + i);
};
const GLYPH_RE = new RegExp(`[${String.fromCharCode(BASE)}-${String.fromCharCode(FREE + 0x7f)}]`, 'g');
const glyphAt = (ch: string): GlyphId | null => {
  const i = ch.charCodeAt(0) - BASE;
  if (i >= 0 && i < GLYPHS.length) return GLYPHS[i];
  const j = ch.charCodeAt(0) - FREE;
  return j >= 0 && j < named.length ? `key:${named[j]}` : null;
};

/** Botones del mando: aceptar (el de abajo), volver (el de la derecha) y el que abre el menú. */
type Fixed = (typeof GLYPHS)[number];
/** Apretar la palanca izquierda (correr) se llama distinto en cada uno: LS en Xbox, L3 en PlayStation y, en Nintendo, la palanca con la flecha de apretar. */
const PAD: Record<Style, { a: Fixed; b: Fixed; start: Fixed; run: Fixed }> = {
  xbox: { a: 'xbox_a', b: 'xbox_b', start: 'xbox_menu', run: 'ls' },
  ps: { a: 'ps_cross', b: 'ps_circle', start: 'ps_options', run: 'l3' },
  // En los mandos de Nintendo el de abajo es la B y el de la derecha, la A.
  nintendo: { a: 'nin_b', b: 'nin_a', start: 'nin_plus', run: 'nin_ls' },
};

/** Qué se ve por cada marca: botones y, entre ellos, texto ("o", comas). */
function marks(): Record<string, string> {
  const s = Pad.shown(), or = uiText.pad.or;
  if (!s) return {
    ok: CH.k_enter, oks: or(`${CH.k_enter}, ${CH.k_z}`, CH.k_space), cancel: CH.k_esc, menu: CH.k_esc, menus: or(CH.k_esc, CH.k_x),
    run: CH.k_shift, move: or(CH.k_arrows, CH.k_wasd), dirs: CH.k_arrows, lr: CH.k_left + CH.k_right, ud: CH.k_up + CH.k_down,
    left: CH.k_left, down: CH.k_down, start: CH.k_enter,
  };
  const p = PAD[s];
  return {
    ok: CH[p.a], oks: CH[p.a], cancel: CH[p.b], menu: CH[p.start], menus: or(CH[p.start], CH[p.b]),
    run: CH[p.run], move: or(CH.dpad, CH.stick_l), dirs: CH.dpad, lr: CH.dpad_lr, ud: CH.dpad_ud, left: CH.dpad_left, down: CH.dpad_down, start: CH[p.start],
  };
}

/** Marcas que se reconocen. {dirs}: las cuatro direcciones; {lr}, {ud}, {left}, {down}: solo esas; {start}: terminar (el nombre). */
export const MARK_RE = /\{(ok|oks|cancel|menu|menus|run|move|dirs|lr|ud|left|down|start)\}/g;

/**
 * Cambia las marcas de teclas por los botones (caracteres especiales que `drawRun` dibuja). {key:F11} es siempre esa
 * tecla del teclado (atajos que el mando no tiene: pantalla completa, silencio).
 */
export function keyMarks(s: string): string {
  if (!s.includes('{')) return s;
  const m = marks();
  return s.replace(MARK_RE, (_, k: string) => m[k]).replace(/\{key:([^}]+)\}/g, (_, label: string) => namedChar(label));
}

export const hasGlyph = (s: string) => { GLYPH_RE.lastIndex = 0; return GLYPH_RE.test(s); };

// ---------- Dibujo ----------
const XBOX = { a: '#6cc24a', b: '#ee4b3e' };
const PS = { cross: '#8fb4ff', circle: '#ff6f7d' };
const FONT_BTN = '"Trebuchet MS", Verdana, sans-serif';

/** Alto de un botón para una letra de ese tamaño (algo más alto que las mayúsculas). */
const heightFor = (size: number) => Math.max(14, Math.round(size * 1.18));

const KEY_LABEL: Partial<Record<GlyphId, string>> = { k_enter: 'Enter', k_esc: 'Esc', k_z: 'Z', k_x: 'X', k_space: 'Espacio', k_shift: 'Shift', k_wasd: 'WASD' };
const keyLabelOf = (g: GlyphId) => (g.startsWith('key:') ? g.slice(4) : KEY_LABEL[g]);
const ARROW: Partial<Record<GlyphId, 'up' | 'down' | 'left' | 'right'>> = { k_up: 'up', k_down: 'down', k_left: 'left', k_right: 'right' };

function measureCtx(): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  return c.getContext('2d')!;
}
let mctx: CanvasRenderingContext2D | null = null;

const labelWidths = new Map<string, number>();
/** Ancho del botón (sin el margen de 1 px a cada lado que lleva la imagen). */
function glyphWidth(g: GlyphId, h: number): number {
  const label = keyLabelOf(g);
  if (label) {
    // Cambiar la fuente del contexto obliga a interpretarla de nuevo: el ancho se guarda por botón y alto.
    const key = `${g}:${h}`;
    let w = labelWidths.get(key);
    if (w === undefined) {
      mctx ??= measureCtx();
      mctx.font = `bold ${Math.round(h * 0.56)}px ${FONT_BTN}`;
      w = Math.max(h, Math.ceil(mctx.measureText(label).width + h * 0.62));
      labelWidths.set(key, w);
    }
    return w;
  }
  if (g === 'k_arrows') return Math.round(h * 1.5);
  if (g === 'ps_options') return Math.round(h * 1.25);
  return h;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function triangle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, dir: 'up' | 'down' | 'left' | 'right') {
  const pts = { up: [[0, -1], [1, 0.7], [-1, 0.7]], down: [[0, 1], [1, -0.7], [-1, -0.7]], left: [[-1, 0], [0.7, -1], [0.7, 1]], right: [[1, 0], [-0.7, -1], [-0.7, 1]] }[dir];
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * r, cy + y * r) : ctx.moveTo(cx + x * r, cy + y * r)));
  ctx.closePath();
  ctx.fill();
}

/** Tecla: tapa clara con borde y canto más oscuro abajo (relieve). */
function keycap(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = Math.max(2, h * 0.2), edge = Math.max(2, Math.round(h * 0.13));
  ctx.fillStyle = '#7f8798';
  roundRect(ctx, x, y, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h - edge);
  g.addColorStop(0, '#fbfcfe'); g.addColorStop(1, '#d5dae4');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h - edge, r); ctx.fill();
  ctx.strokeStyle = 'rgba(40,48,64,0.55)'; ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
  return h - edge;
}

/** Botón redondo de mando: oscuro, con anillo del color y el símbolo encima. */
function padButton(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, ring: string | null) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#4a5061'); g.addColorStop(1, '#1a1d25');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.strokeStyle = ring ?? '#8a91a3';
  ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
}

function letter(ctx: CanvasRenderingContext2D, s: string, cx: number, cy: number, size: number, color: string) {
  ctx.font = `bold ${Math.round(size)}px ${FONT_BTN}`;
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s, cx, cy + size * 0.04);
}

/** Cruceta; `lit` resalta los brazos que se nombran (todos si está vacío). */
function dpad(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, lit: ('up' | 'down' | 'left' | 'right')[]) {
  const t = h / 3, cx = x + h / 2, cy = y + h / 2;
  // Cuerpo gris claro con borde oscuro: se lee sobre los paneles oscuros y sobre los claros.
  ctx.fillStyle = '#9aa2b4';
  roundRect(ctx, x + t, y, t, h, t * 0.3); ctx.fill();
  roundRect(ctx, x, y + t, h, t, t * 0.3); ctx.fill();
  ctx.fillStyle = '#5d6577';
  roundRect(ctx, x + t + 1, y + 1, t - 2, h - 2, t * 0.25); ctx.fill();
  roundRect(ctx, x + 1, y + t + 1, h - 2, t - 2, t * 0.25); ctx.fill();
  const arms = { up: [x + t, y, t, t], down: [x + t, y + 2 * t, t, t], left: [x, y + t, t, t], right: [x + 2 * t, y + t, t, t] } as const;
  for (const d of ['up', 'down', 'left', 'right'] as const) {
    const on = !lit.length || lit.includes(d);
    const [ax, ay, aw, ah] = arms[d];
    ctx.fillStyle = on ? '#ffffff' : '#3b4252';
    triangle(ctx, ax + aw / 2, ay + ah / 2, t * 0.32, d);
  }
  ctx.fillStyle = '#4a5162';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.25, 0, Math.PI * 2); ctx.fill();
}

function paint(ctx: CanvasRenderingContext2D, g: GlyphId, w: number, h: number) {
  const x = 1, y = 1;
  const label = keyLabelOf(g);
  if (label) {
    const top = keycap(ctx, x, y, w, h);
    letter(ctx, label, x + w / 2, y + top / 2, h * 0.56, '#1b2233');
    return;
  }
  const arrow = ARROW[g];
  if (arrow) {
    const top = keycap(ctx, x, y, w, h);
    ctx.fillStyle = '#1b2233';
    triangle(ctx, x + w / 2, y + top / 2, h * 0.22, arrow);
    return;
  }
  if (g === 'k_arrows') {
    // Las cuatro flechas del teclado: una arriba al centro y tres abajo.
    const k = Math.floor(h / 2) - 1, gap = 1, bw = Math.floor((w - 2 * gap) / 3);
    const keys: [number, number, 'up' | 'down' | 'left' | 'right'][] = [[x + bw + gap, y, 'up'], [x, y + k + 2, 'left'], [x + bw + gap, y + k + 2, 'down'], [x + 2 * (bw + gap), y + k + 2, 'right']];
    for (const [kx, ky, d] of keys) {
      const top = keycap(ctx, kx, ky, bw, k);
      ctx.fillStyle = '#1b2233';
      triangle(ctx, kx + bw / 2, ky + top / 2, k * 0.26, d);
    }
    return;
  }
  const r = h / 2 - 0.5, cx = x + w / 2, cy = y + h / 2;
  switch (g) {
    case 'xbox_a': padButton(ctx, cx, cy, r, XBOX.a); letter(ctx, 'A', cx, cy, h * 0.62, XBOX.a); break;
    case 'xbox_b': padButton(ctx, cx, cy, r, XBOX.b); letter(ctx, 'B', cx, cy, h * 0.62, XBOX.b); break;
    case 'xbox_menu': {
      padButton(ctx, cx, cy, r * 0.92, null);
      ctx.fillStyle = '#e8ecf4';
      const lw = r * 0.9, lh = Math.max(1, Math.round(h * 0.09));
      for (const dy of [-0.32, 0, 0.32]) ctx.fillRect(cx - lw / 2, cy + dy * r - lh / 2, lw, lh);
      break;
    }
    case 'ps_cross': {
      padButton(ctx, cx, cy, r, null);
      ctx.strokeStyle = PS.cross; ctx.lineWidth = Math.max(1.5, h * 0.11); ctx.lineCap = 'round';
      const d = r * 0.42;
      ctx.beginPath(); ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); ctx.stroke();
      break;
    }
    case 'ps_circle': {
      padButton(ctx, cx, cy, r, null);
      ctx.strokeStyle = PS.circle; ctx.lineWidth = Math.max(1.5, h * 0.11);
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'ps_options': {
      // Botón alargado con las tres rayas (Options de PlayStation 5).
      const ph = h * 0.62, py = y + (h - ph) / 2;
      ctx.fillStyle = '#23262f'; roundRect(ctx, x, py, w, ph, ph / 2); ctx.fill();
      ctx.strokeStyle = '#8a91a3'; ctx.lineWidth = 1; roundRect(ctx, x + 0.5, py + 0.5, w - 1, ph - 1, ph / 2); ctx.stroke();
      ctx.fillStyle = '#e8ecf4';
      const lw = w * 0.42, lh = Math.max(1, Math.round(h * 0.07));
      for (const dy of [-0.22, 0, 0.22]) ctx.fillRect(cx - lw / 2, cy + dy * ph - lh / 2, lw, lh);
      break;
    }
    case 'nin_a': padButton(ctx, cx, cy, r, null); letter(ctx, 'A', cx, cy, h * 0.62, '#ffffff'); break;
    case 'nin_b': padButton(ctx, cx, cy, r, null); letter(ctx, 'B', cx, cy, h * 0.62, '#ffffff'); break;
    case 'nin_plus': {
      padButton(ctx, cx, cy, r * 0.85, null);
      ctx.fillStyle = '#ffffff';
      const a = r * 0.5, t = Math.max(1.5, h * 0.12);
      ctx.fillRect(cx - a, cy - t / 2, 2 * a, t); ctx.fillRect(cx - t / 2, cy - a, t, 2 * a);
      break;
    }
    case 'dpad': dpad(ctx, x, y, h, []); break;
    case 'dpad_lr': dpad(ctx, x, y, h, ['left', 'right']); break;
    case 'dpad_ud': dpad(ctx, x, y, h, ['up', 'down']); break;
    case 'dpad_left': dpad(ctx, x, y, h, ['left']); break;
    case 'dpad_down': dpad(ctx, x, y, h, ['down']); break;
    case 'stick_l':
    case 'l3':
    case 'ls': {
      // Palanca: una base oscura y el capuchón con su borde; L3 (PlayStation) y LS (Xbox) son apretarla.
      padButton(ctx, cx, cy, r, null);
      ctx.strokeStyle = '#5b6274'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      letter(ctx, g === 'stick_l' ? 'L' : g === 'l3' ? 'L3' : 'LS', cx, cy, h * (g === 'stick_l' ? 0.52 : 0.42), '#e8ecf4');
      break;
    }
    case 'nin_ls': {
      // Nintendo: la palanca izquierda con una flecha que apunta hacia ella (apretarla).
      padButton(ctx, cx, cy + r * 0.12, r * 0.85, null);
      letter(ctx, 'L', cx, cy + r * 0.18, h * 0.44, '#ffffff');
      ctx.fillStyle = '#ffd25e';
      triangle(ctx, cx, y + h * 0.1, h * 0.13, 'down');
      break;
    }
  }
}

/** Clave de la textura del botón para ese alto (la dibuja la primera vez). */
function glyphTexture(scene: Phaser.Scene, g: GlyphId, h: number): string {
  const key = `glyph:${g}:${h}`;
  if (scene.textures.exists(key)) return key;
  const w = glyphWidth(g, h);
  const tex = scene.textures.createCanvas(key, w + 2, h + 2)!;
  paint(tex.getContext(), g, w, h);
  tex.refresh();
  // Los botones se dibujan suaves (no son pixel art): sin el filtro "más cercano" del juego.
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}

/** Ancho en pantalla de un botón con su separación del texto vecino. */
const GAP = 3;
const advance = (g: GlyphId, h: number) => glyphWidth(g, h) + 2 + GAP;

/** Mide un texto con botones: el ancho del texto común más el de cada botón. */
export function glyphMeasure(size: number, base: (s: string) => number): (s: string) => number {
  const h = heightFor(size);
  return (s: string) => {
    if (!hasGlyph(s)) return base(s);
    let w = 0;
    for (const part of split(s)) w += 'g' in part ? advance(part.g, h) : part.t ? base(part.t) : 0;
    return w;
  };
}

/** Corta un texto en tramos de texto común y botones. */
function split(s: string): ({ t: string } | { g: GlyphId })[] {
  const out: ({ t: string } | { g: GlyphId })[] = [];
  let cur = '';
  for (const ch of s) {
    const g = glyphAt(ch);
    if (g) { out.push({ t: cur }, { g }); cur = ''; } else cur += ch;
  }
  out.push({ t: cur });
  return out;
}

export interface RunStyle { size: number; color: string; font: string; bold?: boolean; stroke?: [string, number] }

/**
 * Dibuja un tramo de texto (puede tener botones) en el contenedor, desde (x, y) arriba a la izquierda. Devuelve cuánto
 * avanzó. Los botones van centrados en la altura de la línea.
 */
export function drawRun(scene: Phaser.Scene, box: Phaser.GameObjects.Container, s: string, x: number, y: number, st: RunStyle): number {
  const style = { fontFamily: st.font, fontSize: st.size, color: st.color, fontStyle: st.bold ? 'bold' : 'normal' };
  const mk = (t: string, tx: number) => {
    const o = scene.add.text(tx, y, t, style);
    if (st.stroke) o.setStroke(st.stroke[0], st.stroke[1]);
    box.add(o);
    return o.width;
  };
  if (!hasGlyph(s)) return mk(s, x);
  const h = heightFor(st.size), lineH = st.size * 1.2;
  let cx = x;
  for (const part of split(s)) {
    if (!('g' in part)) { if (part.t) cx += mk(part.t, cx); continue; }
    const img = scene.add.image(cx + 1, y + lineH / 2, glyphTexture(scene, part.g, h)).setOrigin(0, 0.5);
    box.add(img);
    cx += advance(part.g, h);
  }
  return cx - x;
}

/**
 * Una línea de ayuda con botones (pie de los menús, de las fichas, del combate). Devuelve un contenedor; con
 * `align: 'right'`, (x, y) es su esquina superior derecha. `width` dice cuánto mide.
 */
export function keyLine(scene: Phaser.Scene, raw: string, x: number, y: number, st: RunStyle & { align?: 'left' | 'right' | 'center' }): Phaser.GameObjects.Container & { lineWidth: number } {
  const box = scene.add.container(x, y) as Phaser.GameObjects.Container & { lineWidth: number };
  const w = drawRun(scene, box, keyMarks(raw), 0, 0, st);
  if (st.align === 'right') box.list.forEach(o => (o as unknown as { x: number }).x -= w);
  if (st.align === 'center') box.list.forEach(o => (o as unknown as { x: number }).x -= w / 2);
  box.lineWidth = w;
  box.setSize(w, st.size * 1.2);
  return box;
}
