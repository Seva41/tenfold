// Animaciones discretas del entorno en un mapa por casillas: ondas y destellos en el agua, burbujas en la lava y el
// veneno, hojas que caen de las copas, mariposas sobre flores y arbustos, el clima (copos, ceniza, arena al viento,
// polvo, chispas, píxeles) y sombras de nubes que cruzan. Dónde va cada cosa lo dice `AmbientData` (casillas como
// índice x + y·ancho); las piezas salen de una hoja de 16×16 (`sheet`) con los cuadros de cada una (`frames`) y de una
// imagen de nube (`cloud`). Solo es decoración: no toca la colisión ni los eventos, y todo nace dentro de la cámara, de
// a poco y con tope.
import Phaser from 'phaser';

/** Dónde hay cada cosa en el mapa (casillas como índice x + y·ancho). */
export interface AmbientData {
  ripples?: Partial<Record<'water' | 'deep' | 'lava' | 'poison', number[]>>;
  glints?: number[]; bubbles?: Partial<Record<'lava' | 'poison', number[]>>; canopy?: number[]; flowers?: number[];
  weather?: 'snow' | 'ash' | 'sand' | 'dust' | 'embers' | 'pixels'; clouds?: boolean;
}

export interface AmbientConfig {
  data: AmbientData;
  /** Ancho del mapa en casillas. */
  mapW: number;
  /**
   * Primer cuadro y cantidad de cada pieza en la hoja: ripple, ripple_deep, ripple_lava, ripple_poison, glint, leaf,
   * snow (tres copos; el tercero es también la burbuja), butterfly_white, butterfly_yellow, butterfly_blue.
   */
  frames: Record<string, [number, number]>;
  /** Textura de la hoja de piezas (`amb`) y de la nube (`amb_cloud`). */
  sheet?: string;
  cloud?: string;
  /** Tamaño de la casilla (16). */
  tile?: number;
  /** Si está apagado (una opción del jugador): no nace nada nuevo y las nubes se van. */
  enabled?: () => boolean;
}

/** Cuántos nacen por segundo por cada casilla visible, y cuántos puede haber a la vez. */
const SPOT = {
  ripple: { rate: 0.010, max: 6 },
  glint: { rate: 0.035, max: 8 },
  bubble: { rate: 0.020, max: 6 },
  leaf: { rate: 0.009, max: 7 },
  butterfly: { rate: 0.0012, max: 2 },
} as const;
type Spot = keyof typeof SPOT;
/** Clima: cuántos por segundo en toda la pantalla y el tope. */
const WEATHER = { snow: [4, 50], ash: [2, 30], sand: [3, 14], dust: [1.2, 10], embers: [3, 18], pixels: [2.5, 18] } as const;
const PIXEL_TINTS = [0x40e0ff, 0xff40c0, 0xffffff];

export class Ambient {
  private readonly data: AmbientData;
  private readonly mapW: number;
  private readonly TILE: number;
  private readonly FRAMES: Record<string, [number, number]>;
  private readonly sheet: string;
  private readonly cloud: string;
  private readonly enabled: () => boolean;
  /** Casillas visibles de cada lista; las ondas y burbujas llevan además su líquido. */
  private readonly visible: Record<Spot, number[]> & { kind: Partial<Record<Spot, string[]>> } = { ripple: [], glint: [], bubble: [], leaf: [], butterfly: [], kind: {} };
  private readonly alive: Record<Spot | 'weather', number> = { ripple: 0, glint: 0, bubble: 0, leaf: 0, butterfly: 0, weather: 0 };
  private viewKey = '';
  /** Cuadros que van desde que se llegó al mapa: el clima se llena en el segundo, con la cámara ya en su lugar. */
  private frames = 0;
  private clouds: Phaser.GameObjects.Image[] = [];
  private cloudsStarted = false;

  constructor(private readonly scene: Phaser.Scene, cfg: AmbientConfig) {
    this.data = cfg.data; this.mapW = cfg.mapW; this.TILE = cfg.tile ?? 16; this.FRAMES = cfg.frames;
    this.sheet = cfg.sheet ?? 'amb'; this.cloud = cfg.cloud ?? 'amb_cloud'; this.enabled = cfg.enabled ?? (() => true);
    if (!scene.textures.exists(this.sheet)) return;
    this.makeAnims();
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this));
  }

  private makeAnims() {
    const a = this.scene.anims;
    const seq = (name: string, order?: number[]) => { const [s, n] = this.FRAMES[name]; return (order ?? [...new Array(n).keys()]).map(i => ({ key: this.sheet, frame: s + i })); };
    const make = (key: string, frames: Phaser.Types.Animations.AnimationFrame[], frameRate: number, repeat = -1) => { if (!a.exists(key)) a.create({ key, frames, frameRate, repeat }); };
    for (const k of ['ripple', 'ripple_deep', 'ripple_lava', 'ripple_poison']) make(`amb_${k}`, seq(k), 5);
    make('amb_leaf', seq('leaf'), 7);
    make('amb_glint', seq('glint', [0, 1, 2, 3, 2, 1, 0]), 14, 0);
    for (const c of ['white', 'yellow', 'blue']) make(`amb_butterfly_${c}`, seq(`butterfly_${c}`), 9);
  }

  /** Rectángulo de la cámara en el mundo. */
  private view() { return this.scene.cameras.main.worldView; }

  /** Recalcula qué casillas de cada lista se ven (solo cuando la cámara cambia de casilla). */
  private refreshVisible() {
    const v = this.view(), x0 = Math.floor(v.x / this.TILE) - 1, y0 = Math.floor(v.y / this.TILE) - 1, x1 = Math.ceil(v.right / this.TILE) + 1, y1 = Math.ceil(v.bottom / this.TILE) + 1;
    const key = `${x0},${y0},${x1},${y1}`;
    if (key === this.viewKey) return;
    this.viewKey = key;
    const w = this.mapW, inView = (k: number) => { const x = k % w, y = Math.floor(k / w); return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
    const d = this.data;
    for (const [s, by] of [['ripple', d.ripples], ['bubble', d.bubbles]] as const) {
      const ks: number[] = [], kinds: string[] = [];
      for (const [kind, list] of Object.entries(by ?? {})) for (const k of list!) if (inView(k)) { ks.push(k); kinds.push(kind); }
      this.visible[s] = ks; this.visible.kind[s] = kinds;
    }
    this.visible.glint = (d.glints ?? []).filter(inView);
    this.visible.leaf = (d.canopy ?? []).filter(inView);
    this.visible.butterfly = (d.flowers ?? []).filter(inView);
  }

  private tick(_time: number, delta: number) {
    // Apagadas en Opciones: no nace nada nuevo y las nubes se van (lo que ya estaba termina solo).
    if (!this.enabled()) { this.clouds.forEach(o => o.destroy()); this.clouds = []; return; }
    const dt = Math.min(delta, 100) / 1000;
    this.refreshVisible();
    for (const s of Object.keys(SPOT) as Spot[]) {
      const list = this.visible[s];
      if (!list.length || this.alive[s] >= SPOT[s].max) continue;
      if (Math.random() < list.length * SPOT[s].rate * dt) {
        const i = Math.floor(Math.random() * list.length);
        this.spawn(s, list[i], this.visible.kind[s]?.[i] ?? '');
      }
    }
    const w = this.data.weather;
    // Al llegar, la pantalla ya está llena: nacen de una vez los que habría en régimen, cada uno en un punto al azar
    // de su recorrido (si no, la nieve y la ceniza empiezan arriba y tardan en cubrir la pantalla).
    if (w && ++this.frames === 2) {
      const n = Math.min(WEATHER[w][1], Math.round(WEATHER[w][0] * this.lifeOf(w)));
      for (let k = 0; k < n; k++) this.weather(w, Math.random());
    }
    if (w && this.alive.weather < WEATHER[w][1] && Math.random() < WEATHER[w][0] * dt) this.weather(w);
    if (this.data.clouds) this.moveClouds(dt);
  }

  /** Cuenta un objeto vivo y lo descuenta al destruirse. */
  private track<T extends Phaser.GameObjects.GameObject>(kind: Spot | 'weather', o: T): T {
    this.alive[kind]++;
    o.once(Phaser.GameObjects.Events.DESTROY, () => { this.alive[kind]--; });
    return o;
  }

  private spawn(s: Spot, k: number, kind: string) {
    const sc = this.scene, cx = (k % this.mapW) * this.TILE + this.TILE / 2, cy = Math.floor(k / this.mapW) * this.TILE + this.TILE / 2;
    const R = (a: number, b: number) => a + Math.random() * (b - a);
    switch (s) {
      case 'ripple': {
        // La onda del pack sobre el líquido ya dibujado: aparece, se mueve un rato y se apaga.
        const key = kind === 'water' ? 'ripple' : `ripple_${kind}`;
        const o = this.track(s, sc.add.sprite(cx, cy, this.sheet, this.FRAMES[key][0]).setDepth(4).setAlpha(0));
        o.play({ key: `amb_${key}`, startFrame: Math.floor(R(0, 4)) });
        const hold = R(1800, 3200);
        sc.tweens.add({ targets: o, alpha: kind === 'water' || kind === 'deep' ? 0.55 : 0.7, duration: 700, yoyo: true, hold, ease: 'Sine.easeInOut', onComplete: () => o.destroy() });
        break;
      }
      case 'glint': {
        const o = this.track(s, sc.add.sprite(cx + R(-6, 6), cy + R(-6, 6), this.sheet, this.FRAMES.glint[0]).setDepth(4.1).setAlpha(0.85));
        o.play('amb_glint');
        o.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => o.destroy());
        break;
      }
      case 'bubble': {
        // Una burbuja que se hincha y revienta (lava anaranjada, veneno morado).
        const lava = kind === 'lava';
        const o = this.track(s, sc.add.sprite(cx + R(-5, 5), cy + R(-5, 5), this.sheet, this.FRAMES.snow[0] + 2).setDepth(4.1).setScale(0.3).setTint(lava ? 0xffb050 : 0xe8b0f0));
        sc.tweens.add({ targets: o, scale: R(0.8, 1.2), duration: R(700, 1200), ease: 'Quad.easeOut', onComplete: () =>
          sc.tweens.add({ targets: o, scale: o.scale * 1.6, alpha: 0, duration: 160, onComplete: () => o.destroy() }) });
        break;
      }
      case 'leaf': {
        // Una hoja se suelta de la copa y cae meciéndose hasta el suelo. Va bajo las copas (profundidad 30): se ve
        // salir por debajo del follaje.
        const x0 = cx + R(-7, 7), y0 = cy + R(4, 10), fall = R(26, 42), sway = R(3, 7), dur = R(3000, 4600), ph = R(0, 6);
        const o = this.track(s, sc.add.sprite(x0, y0, this.sheet, this.FRAMES.leaf[0]).setDepth(29).setFlipX(Math.random() < 0.5));
        o.play({ key: 'amb_leaf', startFrame: Math.floor(R(0, 6)) });
        sc.tweens.addCounter({ from: 0, to: 1, duration: dur, onUpdate: tw => {
          const t = tw.getValue() ?? 0;
          o.setPosition(x0 + Math.sin(ph + t * 7) * sway, y0 + t * fall).setAlpha(t > 0.75 ? (1 - t) * 4 : 1);
        }, onComplete: () => o.destroy() });
        break;
      }
      case 'butterfly': {
        // Una mariposa revolotea un rato alrededor de las flores y se va.
        const color = ['white', 'white', 'yellow', 'blue'][Math.floor(R(0, 4))];
        const o = this.track(s, sc.add.sprite(cx, cy - 4, this.sheet, this.FRAMES[`butterfly_${color}`][0]).setDepth(29).setAlpha(0));
        o.play({ key: `amb_butterfly_${color}`, frameRate: R(7, 11) });
        sc.tweens.add({ targets: o, alpha: 1, duration: 500 });
        let hops = Math.floor(R(4, 8));
        const hop = () => {
          if (!o.active) return;
          if (hops-- <= 0) { sc.tweens.add({ targets: o, alpha: 0, y: o.y - 20, duration: 900, onComplete: () => o.destroy() }); return; }
          const tx = Phaser.Math.Clamp(o.x + R(-22, 22), cx - 30, cx + 30), ty = Phaser.Math.Clamp(o.y + R(-14, 14), cy - 22, cy + 8);
          o.setFlipX(tx < o.x);
          sc.tweens.add({ targets: o, x: tx, y: ty, duration: R(700, 1400), ease: 'Sine.easeInOut', onComplete: hop });
        };
        hop();
        break;
      }
    }
  }

  /** Cuánto vive en promedio una partícula de clima, en segundos (para saber cuántas hay en régimen). */
  private lifeOf(w: NonNullable<AmbientData['weather']>): number {
    const h = this.view().height + 12;
    return { snow: h / 19, ash: h / 11, sand: 3.4, dust: 5.2, pixels: 5.2, embers: 2 }[w];
  }

  /**
   * Una partícula de clima. `p` (0 a 1): en qué punto de su recorrido nace; sin él, desde el principio (arriba de la
   * pantalla, en el borde izquierdo o apagada, según el clima).
   */
  private weather(w: NonNullable<AmbientData['weather']>, p = 0) {
    const sc = this.scene, v = this.view(), R = (a: number, b: number) => a + Math.random() * (b - a);
    const done = (o: Phaser.GameObjects.GameObject) => () => o.destroy();
    switch (w) {
      case 'snow': case 'ash': {
        // Copos (o ceniza) que caen de arriba de la pantalla meciéndose.
        const x0 = R(v.x - 20, v.right + 20), y0 = v.y - 6, speed = w === 'snow' ? R(14, 24) : R(8, 14), fall = v.height + 12, sway = R(4, 10), ph = R(0, 6);
        const pos = (t: number) => [x0 + Math.sin(ph + t * 6) * sway + t * 10, y0 + t * fall] as const;
        const o = this.track('weather', sc.add.sprite(...pos(p), this.sheet, this.FRAMES.snow[0] + Math.floor(R(0, 3))).setDepth(34).setAlpha(w === 'snow' ? R(0.6, 0.9) : R(0.5, 0.75)));
        if (w === 'ash') o.setTint(0x6a5e5e);
        sc.tweens.addCounter({ from: p, to: 1, duration: (fall / speed) * 1000 * (1 - p), onUpdate: tw => { o.setPosition(...pos(tw.getValue() ?? p)); }, onComplete: done(o) });
        break;
      }
      case 'sand': {
        // Ráfagas de arena que cruzan a ras del suelo.
        const y = R(v.y + 10, v.bottom - 10), x0 = v.x - 10 + p * (v.width + 20);
        const o = this.track('weather', sc.add.rectangle(x0, y, Math.round(R(3, 7)), 1, 0xf0d8a0, R(0.35, 0.6)).setDepth(34));
        sc.tweens.add({ targets: o, x: v.right + 10, y: y + R(-8, 8) * (1 - p), duration: R(2600, 4200) * (1 - p), onComplete: done(o) });
        break;
      }
      case 'dust': case 'pixels': {
        // Motas de polvo dorado que flotan (o píxeles de colores que suben, en un mundo digital). Ya nacidas, aparecen
        // con parte de su brillo.
        const px = w === 'pixels', size = px && Math.random() < 0.3 ? 2 : 1, top = px ? 0.9 : 0.5;
        const o = this.track('weather', sc.add.rectangle(R(v.x, v.right), R(v.y, v.bottom), size, size, px ? PIXEL_TINTS[Math.floor(R(0, 3))] : 0xffe8b0, top * p).setDepth(34));
        sc.tweens.add({ targets: o, fillAlpha: top, x: o.x + R(-6, 6), y: o.y + (px ? R(-24, -10) : R(-6, 6)), duration: R(2000, 3200), yoyo: true, ease: 'Sine.easeInOut', onComplete: done(o) });
        break;
      }
      case 'embers': {
        // Chispas que suben desde la lava que se ve (o desde cualquier parte, si no se ve lava).
        const list = this.visible.bubble.filter((_k, i) => this.visible.kind.bubble?.[i] === 'lava'), k = list.length ? list[Math.floor(R(0, list.length))] : -1;
        const x = k >= 0 ? (k % this.mapW) * this.TILE + R(2, 14) : R(v.x, v.right), y = k >= 0 ? Math.floor(k / this.mapW) * this.TILE + R(2, 14) : R(v.y + v.height / 2, v.bottom);
        const rise = R(18, 40), o = this.track('weather', sc.add.rectangle(x, y - rise * p, 1, 1, Math.random() < 0.5 ? 0xffb050 : 0xff6a30, 1 - p).setDepth(34));
        sc.tweens.add({ targets: o, y: y - rise, x: x + R(-8, 8), fillAlpha: 0, duration: R(1400, 2600) * (1 - p), ease: 'Quad.easeOut', onComplete: done(o) });
        break;
      }
    }
  }

  /** Sombras de nubes: un cúmulo en negro casi transparente que cruza despacio en diagonal. */
  private moveClouds(dt: number) {
    const v = this.view();
    while (this.clouds.length < 2) {
      const o = this.scene.add.image(0, 0, this.cloud).setTint(0x000000).setAlpha(0.08).setScale(Phaser.Math.FloatBetween(1.6, 2.4)).setFlipX(Math.random() < 0.5).setDepth(33).setOrigin(0.5);
      // La primera ya está sobre el mapa al llegar; las demás entran por la izquierda o por arriba.
      if (!this.cloudsStarted) o.setPosition(v.centerX + Phaser.Math.Between(-80, 80), v.centerY + Phaser.Math.Between(-40, 40));
      else if (Math.random() < 0.6) o.setPosition(v.x - o.displayWidth / 2, v.y + Math.random() * v.height);
      else o.setPosition(v.x + Math.random() * v.width, v.y - o.displayHeight / 2);
      this.clouds.push(o);
      this.cloudsStarted = true;
    }
    for (const o of this.clouds) {
      o.x += 7 * dt; o.y += 2.5 * dt;
      // Fuera de la vista (también si el jugador se alejó): se suelta y nace otra.
      if (o.x - o.displayWidth / 2 > v.right + 40 || o.y - o.displayHeight / 2 > v.bottom + 40 || o.x + o.displayWidth / 2 < v.x - 200 || o.y + o.displayHeight / 2 < v.y - 200) o.destroy();
    }
    this.clouds = this.clouds.filter(o => o.active);
  }
}
