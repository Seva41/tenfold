// Mapas escritos en el código, sin Tiled: cada fila es un texto y cada carácter, una casilla. Una leyenda dice qué tile
// va en cada capa y si se puede pisar. Sirve para prototipos, pruebas y juegos chicos. `parseCodeMap` no usa Phaser
// (da las capas y los datos del mapa); `drawCodeMap` lo dibuja.
import type Phaser from 'phaser';
import type { Encounter, MapMeta } from '../events/dsl';

export interface CodeTile {
  /** Tile de cada capa, de abajo hacia arriba (-1 o nada: vacío). Un número solo es la capa de abajo. */
  tiles: number | number[];
  /** No se puede pisar. */
  solid?: boolean;
  /** Mostrador: se le habla a quien está detrás. */
  counter?: boolean;
  /** Región (para el hielo o los combates por zona). */
  region?: number;
}

export interface CodeMapSource {
  id: number;
  name?: string;
  /** Filas del mapa, todas del mismo largo. */
  rows: string[];
  legend: Record<string, CodeTile>;
  encounters?: Encounter[];
  /** Pasos promedio entre combates al azar. */
  encounterStep?: number;
  bgm?: string;
  disableDash?: boolean;
}

export interface ParsedCodeMap {
  meta: MapMeta;
  /** Capas de tiles: [capa][y][x], -1 vacío. */
  layers: number[][][];
}

export function parseCodeMap(src: CodeMapSource): ParsedCodeMap {
  const height = src.rows.length, width = Math.max(...src.rows.map(r => [...r].length));
  const cells = src.rows.map(r => [...r]);
  const tileOf = (ch: string) => {
    const t = src.legend[ch];
    if (!t) throw new Error(`Mapa ${src.id}: el carácter «${ch}» no está en la leyenda`);
    return t;
  };
  const depth = Math.max(1, ...Object.values(src.legend).map(t => (Array.isArray(t.tiles) ? t.tiles.length : 1)));
  const layers = Array.from({ length: depth }, () => Array.from({ length: height }, () => new Array<number>(width).fill(-1)));
  const collision = new Array<number>(width * height).fill(0);
  const counter = new Array<number>(width * height).fill(0);
  const regions = new Array<number>(width * height).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = tileOf(cells[y][x] ?? ' ');
      const list = Array.isArray(t.tiles) ? t.tiles : [t.tiles];
      list.forEach((n, l) => { layers[l][y][x] = n; });
      const i = y * width + x;
      if (t.solid) collision[i] = 15;
      if (t.counter) counter[i] = 1;
      regions[i] = t.region ?? 0;
    }
  }
  return {
    layers,
    meta: {
      id: src.id, name: src.name ?? `Mapa ${src.id}`, width, height, bgm: src.bgm ?? '', bgs: '',
      disableDash: !!src.disableDash, encounterStep: src.encounterStep ?? 30, encounters: src.encounters ?? [],
      collision, counter, regions,
    },
  };
}

/** Dibuja las capas con un tileset (una imagen de tiles de `tileSize`) y devuelve el tilemap. */
export function drawCodeMap(scene: Phaser.Scene, m: ParsedCodeMap, tileset: string, tileSize = 16, depth = 0): Phaser.Tilemaps.Tilemap {
  const map = scene.make.tilemap({ width: m.meta.width, height: m.meta.height, tileWidth: tileSize, tileHeight: tileSize });
  const tiles = map.addTilesetImage(tileset, tileset, tileSize, tileSize, 0, 0)!;
  m.layers.forEach((grid, l) => {
    const layer = map.createBlankLayer(`capa${l}`, tiles)!.setDepth(depth + l);
    layer.putTilesAt(grid, 0, 0);
  });
  return map;
}
