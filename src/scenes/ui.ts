// Escena de interfaz lista para usar: va encima del mapa (y del combate) y trae un `UiKit` (ui/kit.ts) para diálogos,
// listas, elecciones, confirmaciones y avisos. Un juego la usa tal cual con su tema o la extiende con sus menús.
import Phaser from 'phaser';
import { UiKit, type ListOptions, type MessageOptions, type UiKitOptions } from '../ui/kit';

export class UiScene extends Phaser.Scene {
  /** Los componentes, con el tema del juego. Listos desde `create`. */
  kit!: UiKit;

  constructor(key = 'ui', protected readonly kitOptions: UiKitOptions = {}) { super(key); }

  create() { this.kit = new UiKit(this, this.kitOptions); }

  say(m: MessageOptions) { return this.kit.say(m); }
  choice(options: string[], cancel?: number) { return this.kit.choice(options, cancel); }
  list(options: string[], o: ListOptions) { return this.kit.list(options, o); }
  confirm(question: string, yes?: string, no?: string) { return this.kit.confirm(question, yes, no); }
  toast(msg: string) { return this.kit.toast(msg); }
  /** Espera en el reloj de esta escena (que sigue corriendo mientras el mapa está en pausa). */
  wait(ms: number): Promise<void> { return new Promise(res => this.time.delayedCall(ms, res)); }
}
