// Acciones del jugador (confirmar, cancelar, direcciones, correr...) sobre el teclado de una escena de Phaser, con el
// mando sumado (input/gamepad.ts convierte sus botones en teclas). Cada toque se anota al llegar y se consume una vez:
// Phaser lee las teclas una vez por cuadro y, si una se aprieta y se suelta dentro del mismo cuadro, la pierde (un toque
// rápido con una pantalla de 30 Hz o en un cuadro lento). La repetición del sistema no cuenta como toque.
import Phaser from 'phaser';
import type { Dir } from '../events/dsl';
import { Pad } from './gamepad';

const K = Phaser.Input.Keyboard.KeyCodes;

/** Teclas de fábrica de cada acción. */
export const DEFAULT_ACTIONS = {
  up: [K.UP, K.W], down: [K.DOWN, K.S], left: [K.LEFT, K.A], right: [K.RIGHT, K.D],
  ok: [K.Z, K.ENTER, K.SPACE], cancel: [K.X, K.ESC], run: [K.SHIFT],
} satisfies Record<string, number[]>;
export type DefaultAction = keyof typeof DEFAULT_ACTIONS;

// Shift sostenido, seguido fuera de Phaser: al cambiar de escena (o reiniciarla) las teclas nuevas no saben que Shift
// ya venía apretado.
let shiftHeld = false;
if (typeof window !== 'undefined') {
  const follow = (e: KeyboardEvent) => { shiftHeld = e.shiftKey; };
  window.addEventListener('keydown', follow, true);
  window.addEventListener('keyup', follow, true);
  window.addEventListener('blur', () => { shiftHeld = false; });
}

/** Orden en que se leen las direcciones si hay varias apretadas. */
const DIR_ORDER: readonly Dir[] = ['down', 'up', 'left', 'right'];

export class ActionInput<A extends string = DefaultAction> {
  private readonly keys = new Map<A, Phaser.Input.Keyboard.Key[]>();
  private readonly taps = new Set<Phaser.Input.Keyboard.Key>();

  /** Las teclas se destruyen con la escena, así que sus escuchas no se acumulan. */
  constructor(scene: Phaser.Scene, actions: Record<A, number[]> = DEFAULT_ACTIONS as unknown as Record<A, number[]>) {
    const kb = scene.input.keyboard!;
    for (const [action, codes] of Object.entries(actions) as [A, number[]][]) {
      const list = codes.map(c => kb.addKey(c));
      for (const key of list) key.on(Phaser.Input.Keyboard.Events.DOWN, (k: Phaser.Input.Keyboard.Key, e: KeyboardEvent) => { if (!e.repeat) this.taps.add(k); });
      this.keys.set(action, list);
    }
  }

  /** Se tocó la acción desde la última vez: consume los toques de todas sus teclas. */
  take(action: A): boolean {
    let hit = false;
    for (const k of this.keys.get(action) ?? []) if (this.taps.delete(k)) hit = true;
    return hit;
  }

  /** Alguna tecla de la acción está apretada ahora. */
  held(action: A): boolean { return (this.keys.get(action) ?? []).some(k => k.isDown); }

  /** Dirección apretada (si hay varias: abajo, arriba, izquierda, derecha). Necesita las acciones `up`, `down`, `left` y `right`. */
  dir(): Dir | null { return DIR_ORDER.find(d => this.held(d as unknown as A)) ?? null; }

  /** Correr: la acción `run`, Shift sostenido desde otra escena o L3 en el mando. */
  running(): boolean { return this.held('run' as A) || shiftHeld || Pad.run; }

  /** Olvida los toques pendientes y suelta las teclas (por ejemplo, al terminar un evento). */
  clear() {
    for (const list of this.keys.values()) for (const k of list) k.reset();
    this.taps.clear();
  }
}
