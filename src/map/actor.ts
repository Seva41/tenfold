// Un personaje sobre la cuadrícula, dibujado con Phaser: el sprite, su sombra, la profundidad por fila (los de más
// abajo tapan a los de más arriba) y el paso animado de una casilla a la siguiente. Cumple `GridBody`, así que el mismo
// objeto es el que mueve la escena y el que consulta `MapWorld`.
import type Phaser from 'phaser';
import type { Dir } from '../events/dsl';
import { DELTA } from './grid';
import type { GridBody } from './world';

/** Cómo están dibujados los personajes. */
export interface SpriteLayout {
  /** Lado de una casilla (px). */
  tile: number;
  /** Cuánto se levanta un personaje sobre su sombra (px). */
  lift: number;
  /** Corrección vertical por el alto del cuadro, si los cuadros son más altos que una casilla (px). */
  frameDy: number;
  /** Distancia de la sombra bajo el centro del cuadro (px). */
  shadowDy: number;
  /** Cuadros por dirección (el 0 es quieto; los demás, el paso) y orden de las direcciones en la hoja. */
  framesPerDir: number;
  dirOrder: readonly Dir[];
  /** Profundidad de la fila 0; cada fila suma 1/1000. Las capas de abajo y de arriba del mapa van por debajo y por encima. */
  depthBase: number;
}

export const DEFAULT_LAYOUT: Readonly<SpriteLayout> = {
  tile: 16, lift: 4, frameDy: 2, shadowDy: 6, framesPerDir: 3, dirOrder: ['down', 'left', 'right', 'up'], depthBase: 10,
};

export class GridActor implements GridBody {
  dir: Dir = 'down';
  through = false;
  /** La dirección no cambia al moverse. */
  dirFix = false;
  moving = false;
  /** Fila del personaje en la hoja (-1: no es un personaje, por ejemplo un tile o nada). */
  charRow = -1;
  /** Objeto (cofre, palanca...): va apoyado en el suelo, sin sombra. */
  isObject = false;
  /** Sombra bajo el personaje; solo para gráficos de personaje. */
  shadow: Phaser.GameObjects.Image | null = null;

  constructor(public sprite: Phaser.GameObjects.Sprite, public x: number, public y: number, readonly layout: Readonly<SpriteLayout> = DEFAULT_LAYOUT) {
    this.place();
  }

  /** Desplazamiento vertical: los personajes van levantados sobre su sombra. */
  get lift() { return this.charRow >= 0 && !this.isObject ? this.layout.lift : 0; }
  /** Corrección por el alto del cuadro (solo con gráfico de personaje). */
  get dy() { return this.charRow >= 0 ? this.layout.frameDy : 0; }
  /** Profundidad que le toca por su fila. */
  get rowDepth() { return this.layout.depthBase + this.y / 1000; }
  /** Centro en píxeles de una casilla, para este personaje. */
  pixel(x = this.x, y = this.y): [number, number] {
    const t = this.layout.tile;
    return [x * t + t / 2, y * t + t / 2 - this.lift + this.dy];
  }

  /** Lo pone en su casilla, sin animación. */
  place() {
    const [px, py] = this.pixel();
    this.sprite.setPosition(px, py);
    // setDepth pide reordenar toda la escena aunque el valor sea el mismo: solo si cambió.
    if (this.sprite.depth !== this.rowDepth) this.sprite.setDepth(this.rowDepth);
    this.syncShadow();
  }

  syncShadow() {
    if (!this.shadow) return;
    const depth = this.sprite.depth - 0.0005;
    if (Math.abs(this.shadow.depth - depth) > 1e-9) this.shadow.setDepth(depth);
    this.shadow.setPosition(this.sprite.x, this.sprite.y - this.dy + this.lift + this.layout.shadowDy)
      .setVisible(this.sprite.visible && this.charRow >= 0 && !this.isObject && this.sprite.alpha > 0);
  }

  /** Mira hacia `dir` (salvo con `dirFix`) y muestra ese cuadro del paso. */
  face(dir: Dir, frame = 0) {
    if (!this.dirFix) this.dir = dir;
    if (this.charRow < 0) return;
    const L = this.layout;
    this.sprite.setFrame(this.charRow * L.framesPerDir * L.dirOrder.length + L.dirOrder.indexOf(this.dir) * L.framesPerDir + frame);
  }
}

/**
 * Avanza una casilla con una animación de `ms`. Con `slide` no hay pasos (patina quieto). `then` corre en el mismo
 * cuadro en que termina el paso, antes del `update` siguiente: con una promesa correría después, y en ese hueco el
 * jugador quedaría libre (por ejemplo, para torcer a mitad de un deslizamiento).
 */
export function stepActor(scene: Phaser.Scene, a: GridActor, dir: Dir, ms: number, opts: { slide?: boolean; then?: () => void } = {}): Promise<void> {
  const [dx, dy] = DELTA[dir], L = a.layout, slide = !!opts.slide;
  a.x += dx; a.y += dy; a.moving = true;
  a.face(dir, slide ? 0 : 1);
  const [px, py] = a.pixel();
  return new Promise(res => {
    scene.tweens.add({
      targets: a.sprite, x: px, y: py, duration: ms,
      onUpdate: tw => {
        // Pie derecho en la primera mitad y pie izquierdo en la segunda (con más cuadros, se reparten).
        if (!slide && L.framesPerDir > 1) a.face(a.dir, 1 + Math.min(L.framesPerDir - 2, Math.floor(tw.progress * (L.framesPerDir - 1))));
        a.syncShadow();
      },
      onComplete: () => {
        a.moving = false;
        if (!slide) a.face(a.dir, 0);
        // Solo los que están en la banda de los personajes (no los que van debajo o encima de todo).
        if (a.sprite.depth >= L.depthBase && a.sprite.depth < L.depthBase + 10) a.sprite.setDepth(a.rowDepth);
        a.syncShadow();
        opts.then?.();
        res();
      },
    });
  });
}
