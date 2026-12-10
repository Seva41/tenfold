// Pantalla de presentación: un par de segundos antes del título, mientras se carga lo que el título y el juego
// necesitan. Cualquier tecla, botón o clic la salta (si la carga no terminó, espera a que termine). Con
// `navigator.webdriver` (pruebas con Playwright) no sale, para que sus teclas caigan en el título.
//
// Por defecto muestra el sello del motor («hecho con Tenfold Engine» con su logo) centrado; un juego sobrescribe
// `draw` para poner su propio logo y usa `madeWith` para el sello debajo.
import Phaser from 'phaser';
import { ENGINE_NAME } from '../engine';

export { ENGINE_NAME };
const LOGO = 'tenfold:logo';

export interface MadeWithOptions {
  /** Texto (por defecto, «hecho con Tenfold Engine»). */
  text?: string;
  font?: string;
  size?: number;
  color?: string;
  /** Lado del logo en pantalla (30). */
  logo?: number;
  /** Espacio entre el logo y el texto (10). */
  gap?: number;
}

/**
 * El sello del motor: su logo y el texto, centrados juntos en (x, y). El logo tiene que estar cargado con
 * `preloadEngineLogo` (la escena de presentación ya lo hace).
 */
export function madeWith(scene: Phaser.Scene, x: number, y: number, o: MadeWithOptions = {}): Phaser.GameObjects.Container {
  const size = o.logo ?? 30, gap = o.gap ?? 10;
  const box = scene.add.container(x, y);
  const made = scene.add.text(0, 0, o.text ?? `hecho con ${ENGINE_NAME}`, { fontFamily: o.font ?? '"Trebuchet MS", Verdana, sans-serif', fontSize: o.size ?? 22, color: o.color ?? '#b9b2d6' }).setOrigin(0, 0.5);
  if (!scene.textures.exists(LOGO)) { made.setX(-made.width / 2); box.add(made); return box; }
  // Se achica desde 64 px: suavizado (un juego de píxeles dibuja lo demás con el filtro «más cercano», que lo dejaba dentado).
  scene.textures.get(LOGO).setFilter(Phaser.Textures.FilterMode.LINEAR);
  const logo = scene.add.image(0, 0, LOGO).setDisplaySize(size, size).setOrigin(0, 0.5);
  const width = size + gap + made.width;
  logo.setX(-width / 2); made.setX(-width / 2 + size + gap);
  box.add([logo, made]);
  return box;
}

/** Carga el logo del motor (`url`: la ruta de `tenfold/brand/logo-64.png` que da el empaquetador). */
export function preloadEngineLogo(scene: Phaser.Scene, url: string) {
  if (!scene.textures.exists(LOGO)) scene.load.image(LOGO, url);
}

export interface SplashOptions {
  /** Escena que sigue. */
  next?: string;
  /** Ruta del logo del motor (sin ella, el sello va sin logo). */
  logoUrl?: string;
  /** Cuánto se ve antes de irse sola (2500 ms). */
  ms?: number;
  /** Color de fondo. */
  background?: number;
}

export class SplashScene extends Phaser.Scene {
  constructor(key = 'splash', protected readonly splash: SplashOptions = {}) { super(key); }

  preload() {
    if (this.splash.logoUrl) preloadEngineLogo(this, this.splash.logoUrl);
  }

  /** Lo que se carga mientras se ve la presentación (el arte del título, por ejemplo). */
  protected queueAssets(): void { /* nada */ }

  /** Dibuja la presentación y sus animaciones. Por defecto, el sello del motor en grande. */
  protected draw(): void {
    const box = madeWith(this, this.scale.width / 2, this.scale.height / 2, { size: 30, logo: 64, gap: 16 }).setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 600, ease: 'Cubic.easeOut' });
  }

  create() {
    const next = this.splash.next ?? 'title';
    if (typeof navigator !== 'undefined' && navigator.webdriver) { this.scene.start(next); return; }
    this.cameras.main.setBackgroundColor(this.splash.background ?? 0x07060d);
    this.draw();
    let loaded = false;
    this.queueAssets();
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { loaded = true; });
    this.load.start();
    let leaving = false;
    // Si se salta antes de que termine la carga, se espera a que termine (no se corta a medias).
    const go = () => (loaded ? this.scene.start(next) : this.load.once(Phaser.Loader.Events.COMPLETE, () => this.scene.start(next)));
    const leave = (ms = 450) => {
      if (leaving) return;
      leaving = true;
      this.cameras.main.fadeOut(ms, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, go);
    };
    this.time.delayedCall(this.splash.ms ?? 2500, () => leave());
    this.input.keyboard?.once('keydown', () => leave(200));
    this.input.once('pointerdown', () => leave(200));
  }
}
