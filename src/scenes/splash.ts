// Pantalla de presentación: un par de segundos antes del título, mientras se carga lo que el título y el juego
// necesitan. Cualquier tecla, botón o clic la salta (si la carga no terminó, espera a que termine). Con
// `navigator.webdriver` (pruebas con Playwright) no sale, para que sus teclas caigan en el título.
//
// Por defecto muestra el sello del motor («hecho con Tenfold Engine» con su logo) centrado; con `style: 'logo'`, el
// logo en grande y el nombre del motor debajo. Un juego sobrescribe `draw` para poner su propio logo y usa `madeWith`
// para el sello debajo.
import Phaser from 'phaser';
import { ENGINE_NAME } from '../engine';
import { uiText } from '../text/locale';

export { ENGINE_NAME };
const LOGO = 'tenfold:logo';

export interface MadeWithOptions {
  /** Texto (por defecto, «hecho con Tenfold Engine», de `uiText.splash`). */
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
  const made = scene.add.text(0, 0, o.text ?? uiText.splash.madeWith(ENGINE_NAME), { fontFamily: o.font ?? '"Trebuchet MS", Verdana, sans-serif', fontSize: o.size ?? 22, color: o.color ?? '#b9b2d6' }).setOrigin(0, 0.5);
  if (!scene.textures.exists(LOGO)) { made.setX(-made.width / 2); box.add(made); return box; }
  // Se achica desde 64 px: suavizado (un juego de píxeles dibuja lo demás con el filtro «más cercano», que lo dejaba dentado).
  scene.textures.get(LOGO).setFilter(Phaser.Textures.FilterMode.LINEAR);
  const logo = scene.add.image(0, 0, LOGO).setDisplaySize(size, size).setOrigin(0, 0.5);
  const width = size + gap + made.width;
  logo.setX(-width / 2); made.setX(-width / 2 + size + gap);
  box.add([logo, made]);
  return box;
}

export interface EngineMarkOptions {
  /** Lado del logo en pantalla (200). Para que se vea nítido, carga `logo-256.png`. */
  logo?: number;
  /** Texto bajo el logo (por defecto, el nombre del motor). */
  text?: string;
  font?: string;
  size?: number;
  color?: string;
  /** Distancia entre el borde de abajo del logo y el centro del texto (50). */
  gap?: number;
}

/**
 * El logo del motor en grande con su nombre debajo, centrado; (x, y) es el centro del logo. Devuelve los dos para
 * animarlos. El logo tiene que estar cargado con `preloadEngineLogo`.
 */
export function engineMark(scene: Phaser.Scene, x: number, y: number, o: EngineMarkOptions = {}) {
  const size = o.logo ?? 200;
  // Suavizado: el logo se achica y un juego de píxeles dibuja lo demás con el filtro «más cercano».
  scene.textures.get(LOGO).setFilter(Phaser.Textures.FilterMode.LINEAR);
  const logo = scene.add.image(x, y, LOGO).setDisplaySize(size, size);
  const name = scene.add.text(x, y + size / 2 + (o.gap ?? 50), o.text ?? ENGINE_NAME, {
    fontFamily: o.font ?? '"Trebuchet MS", Verdana, sans-serif', fontSize: o.size ?? 44, fontStyle: 'bold', color: o.color ?? '#e8e4f4',
  }).setOrigin(0.5);
  return { logo, name };
}

/** Carga el logo del motor (`url`: la ruta de `tenfold-engine/brand/logo-64.png` que da el empaquetador). */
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
  /** 'seal' (de fábrica): el sello «hecho con Tenfold Engine». 'logo': el logo en grande y el nombre debajo. */
  style?: 'seal' | 'logo';
}

export class SplashScene extends Phaser.Scene {
  constructor(key = 'splash', protected readonly splash: SplashOptions = {}) { super(key); }

  preload() {
    if (this.splash.logoUrl) preloadEngineLogo(this, this.splash.logoUrl);
  }

  /** Lo que se carga mientras se ve la presentación (el arte del título, por ejemplo). */
  protected queueAssets(): void { /* nada */ }

  /** Dibuja la presentación y sus animaciones. Por defecto, el sello del motor en grande (o su logo, con `style`). */
  protected draw(): void {
    if (this.splash.style === 'logo' && this.textures.exists(LOGO)) {
      const { logo, name } = engineMark(this, this.scale.width / 2, this.scale.height / 2 - 40);
      logo.setAlpha(0); name.setAlpha(0);
      this.tweens.add({ targets: logo, alpha: 1, duration: 600, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: name, alpha: 1, y: name.y - 10, delay: 250, duration: 550, ease: 'Cubic.easeOut' });
      return;
    }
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
