// Escena de título: el nombre del juego, la versión y el menú del título (ui/menus/title.ts). Elegida una partida, arranca
// la escena del juego. Por defecto dibuja el nombre y la versión centrados; un juego cambia el dibujo, lo que se carga,
// la música y cómo empieza con ganchos.
import Phaser from 'phaser';
import { uiText } from '../text/locale';
import type { UiKit } from '../ui/kit';
import { titleMenu, type TitleMenuOptions, type TitleMenuStore } from '../ui/menus/title';

export interface TitleSceneOptions {
  /** Nombre del juego y versión (sin ellos, no se dibujan). */
  name?: string;
  version?: string;
  background?: number;
  /** Letra y colores del nombre y de la versión. */
  font?: string;
  nameColor?: string;
  versionColor?: string;
  /** Dónde va el nombre, como fracción del alto (0,3). */
  nameY?: number;
  menu?: TitleMenuOptions;
}

export abstract class TitleScene extends Phaser.Scene {
  constructor(key = 'title', protected readonly titleOptions: TitleSceneOptions = {}) { super(key); }

  /** El kit donde se muestra el menú (por ejemplo, el de la escena de interfaz, ya abierta con `openUi`). */
  protected abstract get kit(): UiKit;
  /** Lo guardado: si hay partida, cómo se elige y se carga, opciones, créditos y salir. */
  protected abstract get store(): TitleMenuStore;
  /** Empieza a jugar: `slot` es la ranura cargada, o -1 para una partida nueva. */
  protected abstract start(slot: number): void;

  /** Lo que el título necesita cargado (lo que ya esté cargado, por ejemplo desde la presentación, se salta). */
  protected queueAssets(): void { /* nada */ }
  /** Abre la escena de interfaz si hace falta (el menú se muestra en ella). */
  protected async openUi(): Promise<void> { /* nada */ }
  /** Música y sonido al llegar. */
  protected onOpen(): void { /* nada */ }

  /** Dibuja el título. Por defecto, el nombre y la versión centrados. */
  protected draw(): void {
    const o = this.titleOptions, W = this.scale.width, H = this.scale.height, y = H * (o.nameY ?? 0.3);
    if (o.name) this.add.text(W / 2, y, o.name, { fontFamily: o.font ?? 'Georgia, serif', fontSize: 96, color: o.nameColor ?? '#ffe066' }).setOrigin(0.5);
    if (o.version) this.add.text(W / 2, y + 76, uiText.title.version(o.version), { fontFamily: 'Verdana', fontSize: 20, color: o.versionColor ?? '#9aa4b8' }).setOrigin(0.5);
  }

  preload() { this.queueAssets(); }

  async create() {
    this.cameras.main.setBackgroundColor(this.titleOptions.background ?? 0x0b1020);
    this.draw();
    this.onOpen();
    await this.openUi();
    // Un cuadro, para que la escena de interfaz termine de armarse.
    await new Promise(res => this.time.delayedCall(50, res));
    this.start(await titleMenu(this.kit, this.store, this.titleOptions.menu));
  }
}
