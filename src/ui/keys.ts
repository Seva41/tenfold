// Teclas de los menús: cada tecla apretada se lee como una acción (aceptar, cancelar, una dirección) y se espera con una
// promesa, así un menú es un bucle `for (;;) { const k = await keys.next(); ... }`. El mando llega como teclas
// (input/gamepad.ts), así que vale también para él.
import type Phaser from 'phaser';

export type MenuKey = 'ok' | 'cancel' | 'up' | 'down' | 'left' | 'right';

/** Teclas de fábrica (por `KeyboardEvent.key`): Enter, Z y Espacio aceptan; Escape y X cancelan; flechas y WASD. */
export const MENU_KEYS: Readonly<Record<string, MenuKey>> = {
  Enter: 'ok', z: 'ok', Z: 'ok', ' ': 'ok', Escape: 'cancel', x: 'cancel', X: 'cancel',
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

export class MenuInput {
  private waiters: ((e: KeyboardEvent) => void)[] = [];

  /** Escucha las teclas de la escena mientras exista. */
  constructor(scene: Phaser.Scene, private readonly keymap: Readonly<Record<string, MenuKey>> = MENU_KEYS) {
    const kb = scene.input.keyboard!;
    const onKey = (e: KeyboardEvent) => this.feed(e);
    kb.on('keydown', onKey);
    scene.events.once('shutdown', () => kb.off('keydown', onKey));
  }

  /** Entrega una tecla a quien espera (lo llama la escucha; también sirve para simular teclas en pruebas). */
  feed(e: KeyboardEvent) {
    const waiters = this.waiters;
    this.waiters = [];
    waiters.forEach(w => w(e));
  }

  /** La próxima tecla, sea cual sea (para escribir un nombre, por ejemplo). */
  raw(): Promise<KeyboardEvent> { return new Promise(res => this.waiters.push(res)); }

  /** Acción de una tecla, o null si no es de los menús. */
  action(e: KeyboardEvent): MenuKey | null { return this.keymap[e.key] ?? null; }

  /**
   * La próxima tecla de los menús. Las flechas repiten al mantenerlas (para recorrer listas); aceptar y cancelar no:
   * mantener Enter pasaría los diálogos solos y elegiría la primera opción de cada pregunta.
   */
  async next(): Promise<MenuKey> {
    for (;;) {
      const e = await this.raw();
      const k = this.action(e);
      if (k && !(e.repeat && (k === 'ok' || k === 'cancel'))) return k;
    }
  }

  /** Espera aceptar o cancelar (para pasar un cuadro); devuelve cuál fue. */
  async confirmOrCancel(): Promise<'ok' | 'cancel'> {
    for (;;) { const k = await this.next(); if (k === 'ok' || k === 'cancel') return k; }
  }
}
