// Arte del ejemplo dibujado con código (así el ejemplo no necesita archivos de imagen): un tileset de 16x16 y una hoja
// de personajes con 3 cuadros por dirección, como la que espera el motor (DEFAULT_LAYOUT, con cuadros de 16x16).
import type Phaser from 'phaser';

/** Tiles del tileset, por su número. */
export const T = { grass: 0, grass2: 1, path: 2, water: 3, wall: 4, floor: 5, tree: 6, flowers: 7, roof: 8, door: 9, bed: 10, table: 11, plate: 12, rock: 13 } as const;

/** Filas de la hoja de personajes. */
export const CH = { ana: 0, leo: 1, elder: 2, slime: 3, chest: 4, chestOpen: 5, block: 6, sign: 7 } as const;

type Ctx = CanvasRenderingContext2D;
const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };

/** Un tile de 16x16 en la columna `i` del tileset. */
function tile(c: Ctx, i: number, draw: (c: Ctx) => void) {
  c.save(); c.translate(i * 16, 0); draw(c); c.restore();
}

function drawTiles(c: Ctx) {
  const grass = (c: Ctx, alt: boolean) => {
    rect(c, '#5aa046', 0, 0, 16, 16);
    for (const [x, y] of alt ? [[3, 4], [11, 9], [6, 13]] : [[2, 2], [9, 6], [13, 12], [5, 10]]) rect(c, '#4b8a3b', x, y, 1, 2);
  };
  tile(c, T.grass, c => grass(c, false));
  tile(c, T.grass2, c => grass(c, true));
  tile(c, T.path, c => { rect(c, '#c8a46a', 0, 0, 16, 16); rect(c, '#b38f57', 3, 5, 2, 1); rect(c, '#b38f57', 10, 11, 2, 1); });
  tile(c, T.water, c => { rect(c, '#3c7fd0', 0, 0, 16, 16); rect(c, '#6fa8e8', 2, 4, 5, 1); rect(c, '#6fa8e8', 9, 10, 5, 1); });
  tile(c, T.wall, c => {
    rect(c, '#7a6f66', 0, 0, 16, 16);
    for (let y = 0; y < 16; y += 4) { rect(c, '#5d544d', 0, y + 3, 16, 1); rect(c, '#5d544d', (y / 4) % 2 ? 4 : 10, y, 1, 3); }
  });
  tile(c, T.floor, c => { rect(c, '#b07a45', 0, 0, 16, 16); for (let y = 0; y < 16; y += 4) rect(c, '#94643a', 0, y, 16, 1); });
  tile(c, T.tree, c => {
    grass(c, false);
    rect(c, '#6b4a2b', 7, 10, 2, 5);
    c.fillStyle = '#2f7a35'; c.beginPath(); c.arc(8, 7, 6, 0, Math.PI * 2); c.fill();
    rect(c, '#3f9446', 5, 4, 3, 2);
  });
  tile(c, T.flowers, c => { grass(c, true); for (const [x, y, col] of [[4, 4, '#ffd34e'], [11, 7, '#ff7aa8'], [6, 11, '#ffffff']] as const) rect(c, col, x, y, 2, 2); });
  tile(c, T.roof, c => { rect(c, '#b5452f', 0, 0, 16, 16); for (let y = 2; y < 16; y += 4) rect(c, '#8e3322', 0, y, 16, 1); });
  tile(c, T.door, c => { rect(c, '#7a6f66', 0, 0, 16, 16); rect(c, '#5b3a1e', 3, 2, 10, 14); rect(c, '#e0b84a', 10, 9, 1, 2); });
  tile(c, T.bed, c => { rect(c, '#b07a45', 0, 0, 16, 16); rect(c, '#e8e8f0', 3, 1, 10, 4); rect(c, '#4d6fd0', 3, 5, 10, 10); });
  tile(c, T.table, c => { rect(c, '#b07a45', 0, 0, 16, 16); rect(c, '#7b4e26', 1, 3, 14, 9); rect(c, '#5b3a1e', 2, 12, 2, 3); rect(c, '#5b3a1e', 12, 12, 2, 3); });
  tile(c, T.plate, c => { rect(c, '#c8a46a', 0, 0, 16, 16); rect(c, '#8c8ea0', 2, 2, 12, 12); rect(c, '#a9abbd', 3, 3, 10, 1); });
  tile(c, T.rock, c => { grass(c, false); c.fillStyle = '#8a8a92'; c.beginPath(); c.arc(8, 9, 6, 0, Math.PI * 2); c.fill(); rect(c, '#a8a8b2', 5, 5, 3, 2); });
}

/** Un personaje simple: cuerpo, cabeza y ojos según hacia dónde mira; `step` mueve los pies. */
function person(c: Ctx, cloth: string, hair: string, dir: number, step: number) {
  rect(c, '#e8b58a', 5, 2, 6, 6);                       // cabeza
  rect(c, hair, 5, 1, 6, 2);
  if (dir === 3) rect(c, hair, 5, 3, 6, 4);             // de espaldas: pelo
  else {
    const eyes: [number, number][] = dir === 0 ? [[6, 5], [9, 5]] : dir === 1 ? [[5, 5]] : [[10, 5]];
    for (const [x, y] of eyes) rect(c, '#202028', x, y, 1, 1);
  }
  rect(c, cloth, 4, 8, 8, 5);                            // cuerpo
  const feet = step === 1 ? [[5, 13], [9, 14]] : step === 2 ? [[5, 14], [9, 13]] : [[5, 13], [9, 13]];
  for (const [x, y] of feet) rect(c, '#3a2a20', x, y, 2, 2);
}

function slime(c: Ctx, dir: number, step: number) {
  const h = step ? 8 : 9;
  c.fillStyle = '#7fd36a'; c.beginPath(); c.ellipse(8, 15 - h / 2, 6, h / 2, 0, 0, Math.PI * 2); c.fill();
  if (dir !== 3) for (const x of dir === 0 ? [6, 10] : dir === 1 ? [5] : [11]) rect(c, '#202028', x, 10, 1, 2);
}

function chest(c: Ctx, open: boolean) {
  rect(c, '#6b4220', 2, 6, 12, 9);
  rect(c, open ? '#2a1a0c' : '#8a5a2c', 2, open ? 3 : 4, 12, open ? 4 : 4);
  rect(c, '#e0b84a', 7, 8, 2, 3);
}

/** Crea las texturas `tiles`, `chars` y `shadow`. */
export function createArt(scene: Phaser.Scene) {
  const tiles = scene.textures.createCanvas('tiles', 16 * 14, 16)!;
  drawTiles(tiles.getContext());
  // Cada tile también es un cuadro: los eventos con gráfico de tile (una roca) lo usan como sprite.
  for (let i = 0; i < 14; i++) tiles.add(i, 0, i * 16, 0, 16, 16);
  tiles.refresh();

  const rows = 8, per = 12;
  const chars = scene.textures.createCanvas('chars', 16 * per, 16 * rows)!;
  const c = chars.getContext();
  for (let row = 0; row < rows; row++) {
    for (let dir = 0; dir < 4; dir++) {
      for (let step = 0; step < 3; step++) {
        const i = dir * 3 + step;
        c.save(); c.translate(i * 16, row * 16);
        if (row === CH.ana) person(c, '#d04a4a', '#7a3b1a', dir, step);
        else if (row === CH.leo) person(c, '#4a62d0', '#f0d060', dir, step);
        else if (row === CH.elder) person(c, '#7d6b9e', '#e8e8e8', dir, step);
        else if (row === CH.slime) slime(c, dir, step);
        else if (row === CH.chest) chest(c, false);
        else if (row === CH.chestOpen) chest(c, true);
        else if (row === CH.block) { rect(c, '#9a8a70', 1, 2, 14, 13); rect(c, '#bcae92', 2, 3, 12, 2); }
        else if (row === CH.sign) { rect(c, '#6b4a2b', 7, 9, 2, 6); rect(c, '#b07a45', 2, 3, 12, 7); rect(c, '#5b3a1e', 4, 5, 8, 1); rect(c, '#5b3a1e', 4, 7, 6, 1); }
        c.restore();
        chars.add(row * per + i, 0, i * 16, row * 16, 16, 16);
      }
    }
  }
  chars.refresh();

  const shadow = scene.textures.createCanvas('shadow', 12, 4)!, s = shadow.getContext();
  s.fillStyle = '#000000'; s.beginPath(); s.ellipse(6, 2, 6, 2, 0, 0, Math.PI * 2); s.fill();
  shadow.refresh();
}
