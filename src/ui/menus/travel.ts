// Mapa de viaje: el mapa mundi achicado, con niebla sobre lo no recorrido (más suave en su borde), los lugares
// visitados con un punto y su nombre, dónde está el equipo y, a la derecha, dónde se está y la lista de lugares
// descubiertos (en hasta tres columnas para caber). El mapa se dibuja una vez en una textura (`mapTexture`) y lo que no
// se puede pisar se descubre junto con la casilla pisable más cercana (`nearestWalkable`).
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';
import { hex } from './common';

/**
 * Dibuja las capas de un mapa de Tiled en una textura de su tamaño (se muestra achicada: las capas achicadas dejaban
 * rendijas entre las casillas). `draw` solo anota: la textura se dibuja con `render`, y las capas se destruyen después.
 */
export function mapTexture(scene: Phaser.Scene, tilemap: string, tileset: { name: string; key: string }, layers: string[], key: string, tile = 16) {
  const map = scene.make.tilemap({ key: tilemap });
  const tiles = map.addTilesetImage(tileset.name, tileset.key)!;
  const mw = map.width, mh = map.height;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const dt = scene.textures.addDynamicTexture(key, mw * tile, mh * tile)!;
  const made = layers.map(n => map.createLayer(n, tiles, 0, 0)).filter(l => !!l);
  for (const l of made) dt.draw(l);
  dt.render();
  made.forEach(l => l.destroy());
  map.destroy();
  return { key, mw, mh };
}

/**
 * Para cada casilla, la pisable más cercana (búsqueda en anchura desde todas las pisables a la vez); -1 si no hay
 * ninguna. `blocked(k)` dice si la casilla k no se puede pisar.
 */
export function nearestWalkable(mw: number, mh: number, blocked: (k: number) => boolean): Int32Array {
  const owner = new Int32Array(mw * mh).fill(-1), queue: number[] = [];
  for (let k = 0; k < mw * mh; k++) if (!blocked(k)) { owner[k] = k; queue.push(k); }
  // El iterador de un arreglo sigue con lo que se agrega mientras se recorre.
  for (const k of queue) {
    const x = k % mw, y = Math.floor(k / mw);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, n = ny * mw + nx;
      if (nx < 0 || ny < 0 || nx >= mw || ny >= mh || owner[n] >= 0) continue;
      owner[n] = owner[k]; queue.push(n);
    }
  }
  return owner;
}

/** Lo que se ve: lo recorrido más las casillas cuya pisable más cercana se recorrió. */
export function revealed(seen: Iterable<number>, owner: Int32Array): Set<number> {
  const out = new Set(seen);
  for (let k = 0; k < owner.length; k++) if (!out.has(k) && owner[k] >= 0 && out.has(owner[k])) out.add(k);
  return out;
}

/** Para dibujar encima del mapa: el lado de una casilla en pantalla, el centro de una casilla y dónde agregar. */
export interface TravelCanvas {
  T: number;
  center(x: number, y: number): [number, number];
  add(o: Phaser.GameObjects.GameObject): void;
}

export interface TravelMapOptions {
  /** La textura del mapa y su tamaño en casillas (`mapTexture`). */
  base: { key: string; mw: number; mh: number };
  /** Lado de una casilla en la textura. */
  tile?: number;
  /** Casillas descubiertas (índice y·ancho + x), ya con `revealed`. */
  seen: Set<number>;
  /** Lugares visitados con su casilla. */
  pins: [string, [number, number]][];
  /** Dónde está el equipo (null: no se sabe). */
  here: [number, number] | null;
  /** Nombre del lugar actual y lugares descubiertos para la lista. */
  place: string;
  places: string[];
  /** Notas al pie de la columna (texto y color). */
  notes?: [string, string][];
  /** Dibujos propios del juego, antes y después de los nombres. */
  under?(c: TravelCanvas): void;
  over?(c: TravelCanvas): void;
  title?: string;
  /** Espacio para el mapa (el resto es la columna). */
  maxW?: number;
  maxH?: number;
}

/** Muestra el mapa hasta que el jugador lo cierra. */
export async function travelMap(kit: UiKit, o: TravelMapOptions) {
  const { theme } = kit, c = theme.colors, scene = kit.scene, t = uiText.travel;
  const W = kit.width, H = kit.height, tile = o.tile ?? 16;
  const { mw, mh } = o.base, seen = o.seen;
  const SC = Math.min((o.maxH ?? 536) / (mh * tile), (o.maxW ?? 560) / (mw * tile)), T = tile * SC;
  const ox = 64, oy = 56;
  const objs: Phaser.GameObjects.GameObject[] = [kit.shade(0.6), kit.panel(40, 40, W - 80, H - 80)];
  objs.push(scene.add.image(ox, oy, o.base.key).setOrigin(0).setScale(SC));
  const canvas: TravelCanvas = { T, center: (x, y) => [ox + (x + 0.5) * T, oy + (y + 0.5) * T], add: obj => objs.push(obj) };
  // Niebla sobre lo no descubierto; más suave en el borde de lo descubierto.
  const fog = scene.add.graphics();
  objs.push(fog);
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    if (seen.has(y * mw + x)) continue;
    const edge = N8.some(([dx, dy]) => seen.has((y + dy) * mw + x + dx) && x + dx >= 0 && x + dx < mw);
    // Bordes en píxeles enteros: con rectángulos solapados se veía la cuadrícula.
    const x0 = Math.round(ox + x * T), y0 = Math.round(oy + y * T), x1 = Math.round(ox + (x + 1) * T), y1 = Math.round(oy + (y + 1) * T);
    fog.fillStyle(0x0b1222, edge ? 0.72 : 0.96).fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  o.under?.(canvas);
  // Lugares: un punto y su nombre (dos en la misma casilla, solo el primero).
  const pins = scene.add.graphics();
  objs.push(pins);
  const used: [number, number][] = [];
  for (const [name, [x, y]] of o.pins) {
    if (used.some(q => q[0] === x && q[1] === y)) continue;
    used.push([x, y]);
    const [px, py] = canvas.center(x, y);
    pins.fillStyle(theme.panel.fill, 1).fillCircle(px, py, 6).fillStyle(hex(c.accent), 1).fillCircle(px, py, 4);
    const l = scene.add.text(px + 9, py - 9, name, { fontFamily: kit.font, fontSize: 14, color: c.text, stroke: '#000000', strokeThickness: 4 });
    if (l.x + l.width > ox + mw * T) l.setX(px - 9 - l.width);
    objs.push(l);
  }
  o.over?.(canvas);
  if (o.here) {
    const [px, py] = canvas.center(...o.here);
    const dot = scene.add.circle(px, py, 7, 0xff5a5a).setStrokeStyle(2.5, 0xffffff);
    objs.push(dot);
    scene.tweens.add({ targets: dot, scale: 1.5, duration: 500, yoyo: true, repeat: -1 });
  }
  // A la derecha: dónde estás y la lista de lugares descubiertos.
  const RX = ox + mw * T + 32, RW = W - 64 - RX, notes = o.notes ?? [];
  objs.push(
    kit.label(o.title ?? t.title, c.accent, 26).setPosition(RX, 58),
    kit.label(t.here(o.place), c.text, 19).setPosition(RX, 98),
    kit.label(t.places(o.places.length), c.hint, 17).setPosition(RX, 132),
  );
  // La lista cabe siempre entre el título y las notas de abajo: más columnas y líneas más juntas si hace falta. Dos
  // columnas con las líneas más juntas antes que tres (los nombres largos no caben en un tercio).
  const top = 162, bottom = H - 88 - 24 * notes.length, room = bottom - top, places = o.places;
  let cols = places.length > 14 ? 2 : 1, lineH = Math.min(22, room / Math.ceil(places.length / cols));
  if (lineH < 17) { cols = 3; lineH = Math.min(22, room / Math.ceil(places.length / cols)); }
  const perCol = Math.ceil(places.length / cols), cw = RW / cols, size = lineH >= 20 ? 15 : 13;
  places.forEach((name, k) => {
    const l = kit.label(`• ${name}`, '#dfe6f5', size).setPosition(RX + Math.floor(k / perCol) * cw, top + (k % perCol) * lineH);
    if (l.width > cw - 8) l.setScale((cw - 8) / l.width, 1);
    objs.push(l);
  });
  notes.forEach(([s, color], i) => objs.push(kit.label(s, color, 15).setPosition(RX, H - 74 - 26 * (notes.length - i))));
  objs.push(kit.keyLabel(t.hint, c.faint, 15, RX, H - 74));
  kit.sound('ok');
  await kit.okOrCancel();
  kit.sound('cancel');
  objs.forEach(obj => { scene.tweens.killTweensOf(obj); obj.destroy(); });
}
