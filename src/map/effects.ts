// Fundidos de cámara como promesas, y la cámara siguiendo a un personaje dentro de los límites del mapa (centrado si
// el mapa es más chico que la pantalla). También el globo que sale sobre un personaje.
import Phaser from 'phaser';
import type { GridActor } from './actor';

export function fadeOut(cam: Phaser.Cameras.Scene2D.Camera, ms: number, rgb: [number, number, number] = [0, 0, 0]): Promise<void> {
  return new Promise(res => {
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => res());
    cam.fadeOut(ms, ...rgb);
  });
}

export function fadeIn(cam: Phaser.Cameras.Scene2D.Camera, ms: number): Promise<void> {
  return new Promise(res => {
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => res());
    cam.fadeIn(ms);
  });
}

/** Cámara con zoom que sigue a `target` sin salirse del mapa (`w` × `h` px); un mapa más chico que la pantalla queda al centro. */
export function followCamera(cam: Phaser.Cameras.Scene2D.Camera, target: Phaser.GameObjects.GameObject & { x: number; y: number }, w: number, h: number, zoom: number) {
  cam.setZoom(zoom);
  const vw = cam.width / zoom, vh = cam.height / zoom;
  cam.setBounds(Math.min(0, (w - vw) / 2), Math.min(0, (h - vh) / 2), Math.max(w, vw), Math.max(h, vh));
  cam.startFollow(target, true);
}

/** Un globo blanco con `text` sobre un personaje, que salta al salir. Quien lo pide lo borra (`destroy`). */
export function balloonText(scene: Phaser.Scene, a: GridActor, text: string, c: { zoom: number; balloonFont: string }, depth = 50): Phaser.GameObjects.Text {
  const t = scene.add.text(a.sprite.x, a.sprite.y - 12, text, {
    fontFamily: c.balloonFont, fontSize: 30, color: '#202020', backgroundColor: '#ffffff', padding: { x: 8, y: 2 }, fontStyle: 'bold',
  }).setOrigin(0.5, 1).setScale(1 / c.zoom).setDepth(depth);
  scene.tweens.add({ targets: t, y: t.y - 3, duration: 250, yoyo: true });
  return t;
}
