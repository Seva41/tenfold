// Una imagen puesta en la escena que se vuelve a dibujar píxel por píxel (render/pixels.ts), cuadro a cuadro.
import type Phaser from 'phaser';
import type { Pixels } from './pixels';

export class PixelSheet {
  readonly image: Phaser.GameObjects.Image;
  private readonly tex: Phaser.Textures.CanvasTexture;
  private readonly data: ImageData;
  private readonly pixels: Pixels;
  private empty = true;

  /** `key`, la clave de su textura (reemplaza a la que hubiera); (x, y), su esquina de arriba a la izquierda. */
  constructor(scene: Phaser.Scene, key: string, x: number, y: number, w: number, h: number, depth = 0) {
    const tm = scene.textures;
    if (tm.exists(key)) tm.remove(key);
    this.tex = tm.createCanvas(key, w, h)!;
    this.data = this.tex.getContext().createImageData(w, h);
    this.pixels = { data: this.data.data, w, h };
    this.image = scene.add.image(x, y, key).setOrigin(0).setDepth(depth);
  }

  /** Dibuja un cuadro. La imagen llega como quedó en el anterior: `wipe` la deja transparente. */
  draw(paint: (b: Pixels) => void) { paint(this.pixels); this.flush(); this.empty = false; }
  /** La deja vacía (una vez: no vuelve a subir la textura mientras siga vacía). */
  clear() { if (this.empty) return; this.data.data.fill(0); this.flush(); this.empty = true; }
  private flush() { this.tex.getContext().putImageData(this.data, 0, 0); this.tex.refresh(); }
}
