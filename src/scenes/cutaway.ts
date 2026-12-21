// Una cinemática dibujada que pasa en otro mapa: se ve encima del actual, que queda en pausa, y al terminar se vuelve.
// Dibuja el mapa con sus personajes como están en la partida, sin jugador y sin correr eventos, y no cambia nada: ni la
// posición, ni los interruptores. Lo propio de cada una son sus dibujos (`CutawayArt`, con render/pixels.ts) y lo que
// pasa en cada segundo (`cues`: sonidos, personajes que saltan o se corren). Un juego extiende `CutawayScene` con sus
// eventos y sus cinemáticas, y la muestra con `playCutaway`.
import Phaser from 'phaser';
import type { CustomCmd, Dir, Graphic, MapEvent, MapMeta } from '../events/dsl';
import { activePage, type EventState } from '../events/interp';
import { GridActor } from '../map/actor';
import { balloonText, fadeOut } from '../map/effects';
import { drawTiled, preloadTiled } from '../map/tiled';
import type { Pixels } from '../render/pixels';
import { PixelSheet } from '../render/sheet';
import { FrameCap, Timeline, type Cue } from '../render/timeline';
import { DEFAULT_MAP_CONFIG, type MapSceneConfig } from './map';

/** Los dibujos de una cinemática. Todo sale del segundo `c`, así que un cuadro se puede dibujar suelto. */
export interface CutawayArt {
  map: number;
  /** Dónde mira la cámara (píxeles del mapa). */
  view: readonly [number, number];
  /** Segundos que dura (después viene el fundido, con todo en marcha). */
  end: number;
  /** Tamaño de las imágenes, centradas en `view`. Por defecto, la pantalla más el margen de `cutawayConfig`. */
  size?: readonly [number, number];
  /** Eventos que estorban: se ven con su primera página y salen volando en el segundo `breakAt`. */
  blocks?: readonly number[];
  breakAt?: number;
  /** Cuánto se oscurece el mapa (0 a 1). */
  gloom?(c: number): number;
  /** Bajo los personajes y encima de ellos. La imagen llega con el cuadro anterior: empezar con `wipe`. */
  floor(b: Pixels, c: number): void;
  air(b: Pixels, c: number): void;
}

export interface Cutaway<S> {
  art: CutawayArt;
  /** Qué pasa y en qué segundo. Se llama con el mapa ya puesto: `s.actorAt` encuentra a los personajes. */
  cues(s: S): Cue[];
}

/** Con qué empieza la escena (`playCutaway` lo arma). */
export interface CutawayData { id: string; done: () => void }

export interface CutawayConfig {
  /** Dibujos por segundo. */
  fps: number;
  /** Fundido al empezar y al terminar (ms). */
  fadeMs: number;
  /** Lo que sobran las imágenes por lado, para que el temblor no muestre su borde (px del mapa). */
  margin: number;
  /** Color de la penumbra (`gloom`). */
  gloomColor: number;
  /** Profundidades: penumbra y piso entre el suelo y los personajes; las piezas que vuelan y el aire, encima. */
  depth: { gloom: number; floor: number; pieces: number; air: number };
}

export const DEFAULT_CUTAWAY_CONFIG: Readonly<CutawayConfig> = {
  fps: 40, fadeMs: 350, margin: 16, gloomColor: 0x0c0e22,
  depth: { gloom: 4.4, floor: 4.5, pieces: 26, air: 40 },
};

/**
 * Lo que se puede correr la cámara en un eje: `at`, su centro; `seen`, lo que se ve; `image`, lo que miden los dibujos y
 * `map`, el mapa. Si el mapa ya no llena la pantalla, su borde se ve igual y solo cuentan los dibujos.
 */
export function shakeRoom(at: number, seen: number, image: number, map = Infinity): number {
  const edge = Math.min(at - seen / 2, map - at - seen / 2);
  return Math.max(0, Math.min((image - seen) / 2, edge >= 0 ? edge : Infinity));
}

/** Una pieza que sale volando: desde dónde, a qué velocidad (px/s) y cuánto gira (rad/s). */
export interface FlyingPiece { sprite: Phaser.GameObjects.Sprite; x: number; y: number; vx: number; vy: number; spin: number }

export abstract class CutawayScene<X extends CustomCmd = never> extends Phaser.Scene {
  private def!: Cutaway<this>;
  private done: (() => void) | null = null;
  private actors: GridActor[] = [];
  private pieces: FlyingPiece[] = [];
  private floor!: PixelSheet;
  private air!: PixelSheet;
  private dark!: Phaser.GameObjects.Rectangle;
  private timeline!: Timeline;
  /** Cuánto se puede correr la cámara en cada eje sin mostrar el borde del mapa ni el de las imágenes (px del mapa). */
  private room = { x: 0, y: 0 };
  private readonly cap = new FrameCap();

  // ---------- Lo que cada juego tiene que dar ----------

  /** La cinemática con ese nombre. */
  protected abstract cutaway(id: string): Cutaway<this>;
  /** La partida: elige la página de cada evento. */
  protected abstract get gameState(): Pick<EventState, 'check'>;
  /** Eventos del mapa. */
  protected abstract mapEvents(map: number): MapEvent<X>[];

  // ---------- Configuración y ganchos (los que comparte con GridMapScene se llaman igual) ----------

  /** Medidas y texturas: por lo general, la misma configuración de la escena de mapa. */
  protected get mapConfig(): MapSceneConfig { return DEFAULT_MAP_CONFIG as MapSceneConfig; }
  protected get cutawayConfig(): CutawayConfig { return DEFAULT_CUTAWAY_CONFIG as CutawayConfig; }
  /** Fila del gráfico de un personaje en la hoja (`chars`). */
  protected charRow(_key: string): number { return 0; }
  /** Un gráfico de objeto: va apoyado en el suelo y sin sombra. */
  protected isObjectGraphic(_key: string): boolean { return false; }
  /** Un gráfico vacío: no se ve. */
  protected isBlankGraphic(_key: string): boolean { return false; }
  /** Carga el mapa. Sobrescríbelo para mapas armados de otra forma. */
  protected preloadMap(id: number): void { preloadTiled(this, id, this.mapConfig); }
  /** Datos del mapa. */
  protected loadMeta(id: number): MapMeta { return { ...(this.cache.json.get(`meta${id}`) as MapMeta), id }; }
  /** Dibuja el mapa. Sobrescríbelo para mapas armados de otra forma. */
  protected buildMap(id: number): Phaser.Tilemaps.Tilemap | void { return drawTiled(this, id, this.mapConfig); }
  /** Se llama justo después de dibujar el mapa, antes de los personajes (adornos del mapa, por ejemplo). */
  protected afterBuild(_id: number): void { /* nada */ }
  /** Sacudir la cámara (para respetar una opción de accesibilidad, por ejemplo). La fuerza va por eje (`jolt`). */
  protected shake(cam: Phaser.Cameras.Scene2D.Camera, ms: number, intensity: Phaser.Math.Vector2): void { cam.shake(ms, intensity); }
  /** Dónde va una pieza `u` segundos después de salir volando: sube, cae y crece hacia la cámara. */
  protected flyPiece(p: FlyingPiece, u: number): void {
    p.sprite.setPosition(p.x + p.vx * u, p.y + p.vy * u + 190 * u * u).setRotation(p.spin * u).setScale(1 + u * 0.9).setVisible(u < 1.6);
  }

  /** Segundo en que va, o null si no se está viendo (para pruebas y capturas). */
  get second(): number | null { return this.timeline?.time ?? null; }

  // ---------- Ciclo de la escena ----------

  init(data: CutawayData) {
    this.def = this.cutaway(data.id);
    this.done = data.done;
    this.actors = [];
    this.pieces = [];
    this.timeline = new Timeline(this.events);
    this.cap.reset();
    // Si alguien la cierra antes de tiempo, quien espera sigue.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.finish());
  }

  preload() { this.preloadMap(this.def.art.map); }

  create() {
    const { art } = this.def, id = art.map, c = this.mapConfig, k = this.cutawayConfig, cam = this.cameras.main;
    // El temblor mira un poco más allá de la pantalla.
    const map = this.buildMap(id);
    for (const l of map?.layers ?? []) l.tilemapLayer?.setCullPadding(2, 2);
    this.afterBuild(id);
    for (const ev of this.mapEvents(id)) {
      const block = !!art.blocks?.includes(ev.id), page = block ? ev.pages[0] : activePage(ev, this.gameState, id);
      const a = page && this.actor(page.graphic, ev.x, ev.y);
      if (!a) continue;
      if (block) this.pieces.push({ sprite: a.sprite, x: a.sprite.x, y: a.sprite.y, vx: 0, vy: 0, spin: 0 });
      else if (page.priority !== 'same') a.sprite.setDepth(page.priority === 'below' ? c.belowDepth : c.aboveDepth);
    }
    // Cada pieza sale hacia su lado, cada una distinta.
    const mid = this.pieces.reduce((n, p) => n + p.x, 0) / Math.max(1, this.pieces.length);
    this.pieces.forEach((p, i) => {
      p.vx = Math.sign(p.x - mid || (i % 2 ? 1 : -1)) * (62 + (i * 37) % 60);
      p.vy = -110 - ((i * 53) % 70);
      p.spin = Math.sign(p.vx) * (7 + (i * 3) % 6);
    });

    const [vx, vy] = art.view, [w, h] = art.size ?? [Math.ceil(cam.width / c.zoom) + k.margin * 2, Math.ceil(cam.height / c.zoom) + k.margin * 2];
    const x = vx - w / 2, y = vy - h / 2;
    this.room = { x: shakeRoom(vx, cam.width / c.zoom, w, map?.widthInPixels), y: shakeRoom(vy, cam.height / c.zoom, h, map?.heightInPixels) };
    this.dark = this.add.rectangle(x, y, w, h, k.gloomColor).setOrigin(0).setDepth(k.depth.gloom);
    this.floor = new PixelSheet(this, `${this.scene.key}_floor`, x, y, w, h, k.depth.floor);
    this.air = new PixelSheet(this, `${this.scene.key}_air`, x, y, w, h, k.depth.air);
    cam.setZoom(c.zoom).centerOn(vx, vy).setBackgroundColor(c.background).fadeIn(k.fadeMs);
    // El reloj sigue durante el fundido final: lo que se mueve no se congela.
    void this.timeline.play([...this.def.cues(this), { at: art.end, run: () => { void fadeOut(cam, k.fadeMs).then(() => this.finish()); } }], Infinity);
    this.paint(0);
  }

  override update(time: number, delta: number) {
    this.timeline.update(delta);
    const c = this.timeline.time;
    if (c === null) return;
    const u = c - (this.def.art.breakAt ?? Infinity);
    if (u >= 0) for (const p of this.pieces) { p.sprite.setDepth(this.cutawayConfig.depth.pieces); this.flyPiece(p, u); }
    for (const a of this.actors) a.syncShadow();
    if (this.cap.ready(time, this.cutawayConfig.fps)) this.paint(c);
  }

  private paint(c: number) {
    const { art } = this.def;
    this.dark.setAlpha(art.gloom?.(c) ?? 0);
    this.floor.draw(b => art.floor(b, c));
    this.air.draw(b => art.air(b, c));
  }

  private finish() { const done = this.done; this.done = null; done?.(); }

  /** Un gráfico de evento puesto en su casilla (null si no se ve). */
  private actor(g: Graphic, x: number, y: number): GridActor | null {
    if (g.kind === 'none' || (g.kind === 'char' && this.isBlankGraphic(g.key))) return null;
    const c = this.mapConfig, a = new GridActor(this.add.sprite(0, 0, c.chars), x, y, c.layout);
    if (c.shadow) a.shadow = this.add.image(0, 0, c.shadow).setAlpha(0.3);
    if (g.kind === 'tile') a.sprite.setTexture(c.tilesheet ?? c.tileset.key, g.gid - 1);
    else { a.charRow = this.charRow(g.key); a.isObject = this.isObjectGraphic(g.key); a.dir = g.dir; a.face(g.dir); }
    a.place();
    this.actors.push(a);
    return a;
  }

  // ---------- Lo que usan las cinemáticas (sin nadie, no hacen nada: ese personaje puede no estar en la partida) ----------

  /** El personaje que está en esa casilla (no un objeto). */
  actorAt(x: number, y: number): GridActor | null { return this.actors.find(a => a.x === x && a.y === y && !a.isObject && a.charRow >= 0) ?? null; }
  /** Alguien que solo está en la cinemática, en píxeles del mapa. */
  extra(key: string, x: number, y: number, dir: Dir): GridActor | null {
    const a = this.actor({ kind: 'char', key, dir }, 0, 0), L = this.mapConfig.layout;
    a?.sprite.setPosition(x, y).setDepth(L.depthBase + y / L.tile / 1000);
    return a;
  }
  look(a: GridActor | null, dir: Dir) { a?.face(dir); }
  /** Un salto en el lugar. */
  hop(a: GridActor | null) { if (a) this.tweens.add({ targets: a.sprite, y: a.sprite.y - 5, duration: 110, yoyo: true, ease: 'Quad.easeOut' }); }
  /** Se corre (dx, dy) píxeles dando pasos, sin girar. */
  slide(a: GridActor | null, dx: number, dy: number, ms: number, then?: () => void) {
    if (!a) return;
    const steps = Math.max(1, a.layout.framesPerDir - 1);
    let frame = 0;
    this.tweens.add({
      targets: a.sprite, x: a.sprite.x + dx, y: a.sprite.y + dy, duration: ms,
      onUpdate: tw => { const f = Math.min(a.layout.framesPerDir - 1, 1 + (Math.floor(tw.progress * 4) % steps)); if (f !== frame) a.face(a.dir, frame = f); },
      onComplete: () => { a.face(a.dir); then?.(); },
    });
  }
  /** Un globo con un signo (`!`, `?`…) un momento. */
  balloon(a: GridActor | null, text: string) {
    if (!a) return;
    const t = balloonText(this, a, text, this.mapConfig, this.cutawayConfig.depth.air + 1);
    this.time.delayedCall(650, () => t.destroy());
  }
  /** Un temblor, tan fuerte como se pida mientras no asome el borde del mapa. */
  jolt(ms: number, intensity: number) {
    const cam = this.cameras.main, z = cam.zoom;
    // Phaser corre la cámara hasta `intensidad * tamaño * zoom`, en píxeles del mapa.
    this.shake(cam, ms, new Phaser.Math.Vector2(Math.min(intensity, this.room.x / (cam.width * z)), Math.min(intensity, this.room.y / (cam.height * z))));
  }
}

/**
 * Muestra una cinemática encima de `from` y vuelve: funde, pone `from` en pausa, corre la escena `key` (registrada
 * después de la de mapa, para que se dibuje encima) y la quita. `top`, la escena que va encima de todas (la interfaz).
 */
export async function playCutaway(from: Phaser.Scene, key: string, id: string, opts: { fadeMs?: number; top?: string } = {}): Promise<void> {
  const cam = from.cameras.main, ms = opts.fadeMs ?? 300;
  await fadeOut(cam, ms);
  from.scene.pause();
  await new Promise<void>(done => from.scene.launch(key, { id, done } satisfies CutawayData));
  from.scene.stop(key);
  from.scene.resume();
  if (opts.top) from.scene.bringToTop(opts.top);
  cam.fadeIn(ms);
}
