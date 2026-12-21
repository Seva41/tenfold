// Cargar y dibujar un mapa de Tiled (`map<id>.json`) con sus datos (`map<id>.meta.json`). Lo usan la escena de mapa y la
// de una cinemática en otro mapa.
import type Phaser from 'phaser';

export interface TiledConfig {
  /** Carpeta de los mapas. */
  mapPath: string;
  /** Nombre del tileset en Tiled y clave de su imagen. */
  tileset: { name: string; key: string };
  /** Capas del mapa y su profundidad. Sin esto, todas las capas en orden, desde 0. */
  layers?: { name: string; depth: number }[];
}

/** Pide lo que falte de un mapa (en `preload`). */
export function preloadTiled(scene: Phaser.Scene, id: number, c: TiledConfig) {
  if (!scene.cache.tilemap.exists(`map${id}`)) scene.load.tilemapTiledJSON(`map${id}`, `${c.mapPath}map${id}.json`);
  if (!scene.cache.json.exists(`meta${id}`)) scene.load.json(`meta${id}`, `${c.mapPath}map${id}.meta.json`);
}

/** Dibuja las capas de un mapa ya cargado. */
export function drawTiled(scene: Phaser.Scene, id: number, c: TiledConfig): Phaser.Tilemaps.Tilemap {
  const map = scene.make.tilemap({ key: `map${id}` });
  const tiles = map.addTilesetImage(c.tileset.name, c.tileset.key)!;
  const layers = c.layers ?? map.layers.map((l, i) => ({ name: l.name, depth: i }));
  for (const l of layers) map.createLayer(l.name, tiles)!.setDepth(l.depth);
  return map;
}
