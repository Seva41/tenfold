// Escena de mapa por casillas lista para extender: carga el mapa, pone al jugador y los eventos, lee las teclas, mueve,
// activa eventos (botón, contacto, automáticos, en paralelo), empuja bloques, desliza en el hielo, cuenta los pasos
// hasta un combate al azar y atiende lo que el intérprete le pide al mapa (transferir, rutas, globos, efectos). Un juego
// la extiende con sus eventos y su forma de correrlos; lo demás se cambia con ganchos (métodos protegidos que se
// sobrescriben) y con `mapConfig`.
import Phaser from 'phaser';
import type { Cmd, CustomCmd, Dir, EffectCmd, EventPage, MapEvent, MapMeta, RouteStep, Target } from '../events/dsl';
import { framesToMs, type EventState } from '../events/interp';
import { ActionInput, DEFAULT_ACTIONS, type DefaultAction } from '../input/actions';
import { DEFAULT_LAYOUT, GridActor, stepActor, type SpriteLayout } from '../map/actor';
import { fadeOut, followCamera } from '../map/effects';
import { DELTA, dirToward } from '../map/grid';
import { EncounterCounter, MapWorld, pickEncounter, type LiveEvent } from '../map/world';

/** Adónde entra el jugador al empezar la escena (`scene.start(clave, entrada)`). */
export interface MapEntry { map: number; x: number; y: number; dir?: Dir }

export interface MapSceneConfig {
  /** Zoom de la cámara (pixel art: un entero). */
  zoom: number;
  /** Duración de un paso caminando, corriendo, deslizándose en el hielo y paseando (los personajes que pasean). */
  walkMs: number;
  runMs: number;
  slideMs: number;
  wanderMs: number;
  /** Región de hielo (MapWorld). */
  iceRegion?: number;
  /** Textura de los personajes (cuadros según `layout`), de la sombra (sin sombra si falta) y de los tiles sueltos. */
  chars: string;
  shadow?: string;
  tilesheet?: string;
  layout: SpriteLayout;
  /** Carpeta de los mapas de Tiled (`map<id>.json`) y de sus datos (`map<id>.meta.json`). */
  mapPath: string;
  /** Nombre del tileset en Tiled y clave de su imagen. */
  tileset: { name: string; key: string };
  /** Capas del mapa y su profundidad. Sin esto, todas las capas en orden, desde 0. */
  layers?: { name: string; depth: number }[];
  /** Fundido al entrar a un mapa y al transferir (ms). */
  fadeInMs: number;
  fadeMs: number;
  background: number;
  /** Profundidad de los eventos que se pisan y de los que van encima (los demás, por fila: `layout.depthBase`). */
  belowDepth: number;
  aboveDepth: number;
  /** Fuente de los globos (`balloon`). */
  balloonFont: string;
}

export const DEFAULT_MAP_CONFIG: Readonly<MapSceneConfig> = {
  zoom: 3, walkMs: 150, runMs: 85, slideMs: 95, wanderMs: 240,
  chars: 'chars', layout: DEFAULT_LAYOUT,
  mapPath: 'maps/', tileset: { name: 'tiles', key: 'tiles' },
  fadeInMs: 180, fadeMs: 160, background: 0x000000,
  belowDepth: 5, aboveDepth: 25,
  balloonFont: 'Verdana',
};

/** Símbolo de cada globo (`balloon`), como los de RPG Maker. */
export const BALLOONS: Readonly<Record<number, string>> = { 1: '!', 2: '?', 3: '♪', 4: '♥', 5: '#', 6: ';', 7: '~', 8: '…', 9: '*', 10: 'Zz' };

export type MapLiveEvent<X extends CustomCmd = never> = LiveEvent<X, GridActor>;

export abstract class GridMapScene<X extends CustomCmd = never, A extends string = DefaultAction> extends Phaser.Scene {
  protected mapId = 0;
  protected meta!: MapMeta;
  protected player!: GridActor;
  /** Lógica del mapa (map/world.ts). Null hasta `create`. */
  protected world: MapWorld<X, GridActor> | null = null;
  /** Teclas del mapa, con los toques anotados al llegar (input/actions.ts). Null hasta `create`. */
  protected keys: ActionInput<A | DefaultAction> | null = null;
  /** Por dónde se entró (reiniciar la sala vuelve aquí). */
  protected entry: MapEntry = { map: 0, x: 0, y: 0 };
  protected ready = false;
  protected tintRect!: Phaser.GameObjects.Rectangle;
  protected readonly encounters = new EncounterCounter();
  private onReady: (() => void) | null = null;
  private nextParallel = 0;
  private autoGuard = 0;
  /** Eventos paralelos que todavía no terminan su vuelta. */
  private readonly parallelRunning = new Set<MapLiveEvent<X>>();
  /** Eventos automáticos que fallaron, con la página que corría (`runAuto`). */
  private readonly failedAuto = new WeakMap<MapLiveEvent<X>, EventPage<X>>();
  /** Tras patinar en el hielo no se camina hasta soltar las flechas (si no, se sigue de largo sin querer). */
  private waitRelease = false;
  private sliding = false;
  private busyFlag = false;

  // ---------- Lo que cada juego tiene que dar ----------

  /** La partida: los eventos leen sus interruptores y las placas de presión los encienden. */
  protected abstract get gameState(): EventState;
  /** Eventos del mapa. */
  protected abstract mapEvents(map: number): MapEvent<X>[];
  /** Corre los comandos de un evento (por lo general, `run` del intérprete con el contexto del juego). */
  protected abstract runCommands(cmds: Cmd<X>[], eventId: number): Promise<unknown>;

  // ---------- Configuración y ganchos (se sobrescriben) ----------

  /** Medidas, texturas y tiempos. Sobrescríbelo como getter: `protected override get mapConfig() { return {...} }`. */
  protected get mapConfig(): MapSceneConfig { return DEFAULT_MAP_CONFIG as MapSceneConfig; }
  /** Teclas del mapa: las de fábrica más las que el juego sume (por ejemplo, una para un menú de depuración). */
  protected actions(): Record<A | DefaultAction, number[]> { return DEFAULT_ACTIONS as Record<A | DefaultAction, number[]>; }
  /** Hay un evento o un menú en curso: el jugador no se mueve. Se puede llevar a un estado global del juego. */
  get busy() { return this.busyFlag; }
  set busy(v: boolean) { this.busyFlag = v; }
  /** Fila del gráfico de un personaje en la hoja (`chars`). */
  protected charRow(_key: string): number { return 0; }
  /** Fila del gráfico del jugador. */
  protected playerRow(): number { return 0; }
  /** Un gráfico de objeto (cofre, palanca…): va apoyado en el suelo, sin sombra, y no gira hacia el jugador. */
  protected isObjectGraphic(_key: string): boolean { return false; }
  /** Un gráfico vacío: el evento no se ve y, si su página no hace nada, no bloquea. */
  protected isBlankGraphic(_key: string): boolean { return false; }
  /** Guarda dónde está el jugador (lo llama cada paso, cada transferencia y el fin de una ruta del jugador). */
  protected savePosition(_x: number, _y: number, _dir: Dir): void { /* el juego decide */ }
  /** El jugador empieza invisible (por ejemplo, en una escena de la historia). */
  protected playerHidden(): boolean { return false; }
  /** Se llama justo después de dibujar el mapa, antes de poner al jugador y los eventos (adornos del mapa, por ejemplo). */
  protected afterBuild(): void { /* nada */ }
  /** Se llama al terminar `create`, con todo listo. */
  protected onCreate(): void { /* nada */ }
  /** Cada cuadro, antes de leer las teclas (animaciones propias). */
  protected onFrame(_time: number): void { /* nada */ }
  /** Con el jugador libre: si el juego empieza algo (un tutorial, por ejemplo), devuelve true. */
  protected onIdle(_time: number): boolean { return false; }
  /** Teclas propias del juego, antes de cancelar y aceptar: devuelve true si atendió una. */
  protected onInput(_keys: ActionInput<A | DefaultAction>): boolean { return false; }
  /** El menú (al cancelar en el mapa). */
  protected async onMenu(): Promise<void> { /* sin menú */ }
  /** Aceptar sin ningún evento enfrente: por ejemplo, examinar un mueble. */
  protected onExamine(_x: number, _y: number): void { /* nada */ }
  /** Tras cada paso del jugador, ya anotada la posición y antes del hielo, los eventos y los combates. */
  protected afterMove(): void { /* nada */ }
  /** Correr: Shift o L3 (input/actions.ts). Con «correr siempre», al revés. */
  protected wantsRun(keys: ActionInput<A | DefaultAction>): boolean { return keys.running(); }
  /** Combates al azar de este mapa (por defecto, los del mapa). */
  protected encounterList() { return this.meta.encounters; }
  /** Cuánto descuenta un paso en (x, y) del contador de combates (más en la maleza, por ejemplo). */
  protected encounterAmount(_x: number, _y: number): number { return 1; }
  /** Combates al azar apagados (por ejemplo, desde un menú de depuración). */
  protected encountersOff(): boolean { return false; }
  /** Toca un combate al azar: el grupo elegido por peso y región. */
  protected async startEncounter(_troop: string): Promise<void> { /* el juego pelea */ }
  /** Va a transferir a otro lugar (para un sonido de puerta, por ejemplo). `edge`: el jugador está en un borde. */
  protected onTransfer(_map: number, _edge: boolean): void { /* nada */ }
  /** Música, sonido o efecto de un evento (`audio`). */
  protected playAudio(_cmd: Extract<EffectCmd, { t: 'audio' }>): void { /* sin sonido */ }
  /** Sacudir la cámara (para respetar una opción de accesibilidad, por ejemplo). */
  protected shake(cam: Phaser.Cameras.Scene2D.Camera, ms: number, intensity: number): void { cam.shake(ms, intensity); }
  /** El jugador se vuelve invisible o visible (`transparent`). */
  protected setHidden(_v: boolean): void { /* el juego lo guarda si quiere */ }
  /** Se encendió un grupo de placas de presión (ya con su interruptor puesto). */
  protected onPlates(_name: string): void { this.cameras.main.flash(200); }

  // ---------- Ciclo de la escena ----------

  init(data: MapEntry) {
    this.mapId = data.map;
    this.entry = { ...data };
    this.ready = false;
    this.world = null;
    this.keys = null;
    this.parallelRunning.clear();
    this.sliding = false;
    this.waitRelease = false;
  }

  preload() { this.preloadMap(this.mapId); }

  /** Carga el mapa de Tiled y sus datos (`mapPath`). Sobrescríbelo para mapas armados de otra forma. */
  protected preloadMap(id: number) {
    const path = this.mapConfig.mapPath;
    if (!this.cache.tilemap.exists(`map${id}`)) this.load.tilemapTiledJSON(`map${id}`, `${path}map${id}.json`);
    if (!this.cache.json.exists(`meta${id}`)) this.load.json(`meta${id}`, `${path}map${id}.meta.json`);
  }

  /** Datos del mapa (colisión, regiones, combates). */
  protected loadMeta(id: number): MapMeta { return { ...(this.cache.json.get(`meta${id}`) as MapMeta), id }; }

  /** Dibuja el mapa y devuelve su tamaño en píxeles. Sobrescríbelo para mapas armados de otra forma. */
  protected buildMap(id: number): { widthInPixels: number; heightInPixels: number } {
    const c = this.mapConfig;
    const map = this.make.tilemap({ key: `map${id}` });
    const tiles = map.addTilesetImage(c.tileset.name, c.tileset.key)!;
    const layers = c.layers ?? map.layers.map((l, i) => ({ name: l.name, depth: i }));
    for (const l of layers) map.createLayer(l.name, tiles)!.setDepth(l.depth);
    return map;
  }

  create() {
    const c = this.mapConfig;
    this.meta = this.loadMeta(this.mapId);
    const size = this.buildMap(this.mapId);
    this.afterBuild();
    const e = this.entry;
    this.player = new GridActor(this.add.sprite(0, 0, c.chars), e.x, e.y, c.layout);
    this.player.charRow = this.playerRow();
    if (c.shadow) this.player.shadow = this.add.image(0, 0, c.shadow).setAlpha(0.3);
    this.player.place();
    if (e.dir) this.player.face(e.dir);
    this.player.sprite.setAlpha(this.playerHidden() ? 0 : 1);
    this.player.syncShadow();

    const world = this.world = new MapWorld<X, GridActor>(this.meta, this.player, { iceRegion: c.iceRegion, noclip: () => this.noclip() });
    for (const ev of this.mapEvents(this.mapId)) {
      const actor = new GridActor(this.add.sprite(0, 0, c.chars).setVisible(false), ev.x, ev.y, c.layout);
      if (c.shadow) actor.shadow = this.add.image(0, 0, c.shadow).setAlpha(0.3).setVisible(false);
      world.add(ev, actor);
    }
    this.refreshEvents(true);

    const cam = this.cameras.main, Z = c.zoom;
    followCamera(cam, this.player.sprite, size.widthInPixels, size.heightInPixels, Z);
    cam.setBackgroundColor(c.background);
    this.tintRect = this.add.rectangle(0, 0, cam.width, cam.height, 0x000000, 0).setOrigin(0).setScrollFactor(0).setDepth(100).setScale(1 / Z)
      .setPosition(cam.width / 2 - cam.width / Z / 2, cam.height / 2 - cam.height / Z / 2);

    this.keys = new ActionInput(this, this.actions());
    this.encounters.reset(this.meta.encounterStep);
    this.onCreate();
    cam.fadeIn(c.fadeInMs);
    this.ready = true;
    this.onReady?.();
    this.onReady = null;
  }

  /** El jugador atraviesa todo (por ejemplo, desde un menú de depuración). Se consulta en cada paso. */
  protected noclip(): boolean { return false; }

  // ---------- Eventos ----------

  /** Vuelve a elegir la página de cada evento y actualiza su gráfico (también tras cambiar la partida). */
  refreshEvents(force = false) {
    if (!this.world) return;
    const c = this.mapConfig;
    for (const e of this.world.refresh(this.gameState, this.mapId, force)) {
      const page = e.page, a = e.body, g = page?.graphic;
      if (g?.kind === 'char' && this.isBlankGraphic(g.key)) {
        a.sprite.setVisible(false); a.charRow = -1; a.syncShadow();
        if (!page!.cmds.length) a.through = true;
        continue;
      }
      if (!g || g.kind === 'none') { a.sprite.setVisible(false); a.charRow = -1; a.syncShadow(); continue; }
      a.sprite.setVisible(true).setAlpha(1);
      if (g.kind === 'tile') { a.charRow = -1; a.sprite.setTexture(c.tilesheet ?? c.tileset.key, g.gid - 1); }
      else { a.sprite.setTexture(c.chars); a.charRow = this.charRow(g.key); a.isObject = this.isObjectGraphic(g.key); a.dir = g.dir; a.face(g.dir); }
      a.place();
      if (page!.priority !== 'same') a.sprite.setDepth(page!.priority === 'below' ? c.belowDepth : c.aboveDepth);
      a.syncShadow();
    }
  }

  eraseEvent(id: number) { if (this.world?.erase(id)) this.refreshEvents(); }

  /** Corre un evento: el jugador queda quieto hasta que termina. */
  protected async runEvent(e: MapLiveEvent<X>) {
    if (!e.page || this.busy) return;
    this.busy = true;
    if (e.page.trigger === 'action') this.facePlayer(e);
    try { await this.runCommands(e.page.cmds, e.ev.id); }
    finally { this.busy = false; this.clearKeys(); }
  }

  /**
   * Un evento automático que falla no se repite mientras siga en la misma página: si no, volvería a fallar en cada
   * vuelta, para siempre, con el jugador sin poder moverse. Se vuelve a intentar al entrar de nuevo al mapa.
   */
  private async runAuto(e: MapLiveEvent<X>) {
    const page = e.page;
    try { await this.runEvent(e); }
    catch (err) { console.error('Evento automático', this.mapId, e.ev.id, err); if (page) this.failedAuto.set(e, page); }
  }

  /** Un personaje (no un objeto) gira hacia el jugador. */
  protected facePlayer(e: MapLiveEvent<X>) {
    if (e.body.charRow < 0 || e.body.isObject) return;
    const dir = dirToward(e.body.x, e.body.y, this.player.x, this.player.y);
    if (dir) e.body.face(dir);
  }

  /**
   * Un evento paralelo se vuelve a correr cada 150 ms, pero nunca dos veces a la vez (uno que espera, un diálogo o una
   * pausa, se superpondría consigo mismo).
   */
  private async runParallel(e: MapLiveEvent<X>) {
    if (!e.page || this.parallelRunning.has(e)) return;
    this.parallelRunning.add(e);
    try { await this.runCommands(e.page.cmds, e.ev.id); }
    catch (err) { console.error('Evento paralelo', this.mapId, e.ev.id, err); }
    finally { this.parallelRunning.delete(e); }
  }

  /** Abre el menú; al cerrarlo se vuelven a elegir las páginas (el menú puede cambiar condiciones). */
  protected async openMenu() {
    this.busy = true;
    try { await this.onMenu(); } finally { this.busy = false; this.clearKeys(); }
    this.refreshEvents();
  }

  /** Olvida los toques pendientes (al terminar un evento o un menú). */
  clearKeys() { this.keys?.clear(); }

  /** Combate al azar: elige el grupo y lo pelea. */
  protected async encounter() {
    const pick = pickEncounter(this.encounterList(), this.world!.regionAt(this.player.x, this.player.y));
    if (!pick) return;
    this.busy = true;
    try { await this.startEncounter(pick.troop); } finally { this.busy = false; this.clearKeys(); }
  }

  // ---------- Movimiento ----------

  protected passable(x: number, y: number, dir: Dir, who: GridActor): boolean { return this.world!.passable(x, y, dir, who); }

  /** Avanza una casilla (`then` corre en el mismo cuadro en que termina el paso). */
  protected step(a: GridActor, dir: Dir, ms: number, slide = false, then?: () => void): Promise<void> {
    return stepActor(this, a, dir, ms, { slide, then });
  }

  override update(time: number, _delta?: number) {
    if (!this.ready || !this.world || !this.keys) return;
    const world = this.world, keys = this.keys, c = this.mapConfig;
    this.onFrame(time);
    // A mitad de un paso los toques se guardan para cuando termine (el paso siguiente empieza con el jugador quieto):
    // si no, aceptar y cancelar apretados mientras se camina se perderían. En un evento sí se descartan.
    if (this.player.moving && !this.busy) return;
    const ok = keys.take('ok'), cancel = keys.take('cancel');
    if (this.busy || this.player.moving) return;

    const auto = world.autoEvent(e => this.failedAuto.get(e) === e.page);
    if (auto && time >= this.autoGuard) { this.autoGuard = time + 50; void this.runAuto(auto); return; }
    if (time >= this.nextParallel) {
      this.nextParallel = time + 150;
      for (const e of world.parallelEvents()) void this.runParallel(e);
    }
    for (const { e, dir } of world.wanderers(time)) void this.step(e.body, dir, c.wanderMs);
    if (this.onIdle(time)) return;
    if (this.onInput(keys)) return;
    if (cancel) { void this.openMenu(); return; }
    if (ok) { this.interact(); return; }
    const dir = keys.dir();
    if (!dir) { this.waitRelease = false; return; }
    if (this.waitRelease) return;
    this.player.face(dir);
    if (this.passable(this.player.x, this.player.y, dir, this.player)) {
      const fast = this.wantsRun(keys) && !this.meta.disableDash;
      void this.step(this.player, dir, fast ? c.runMs : c.walkMs, false, () => this.onStep());
    } else {
      // Empujar un bloque: avanza y el jugador ocupa su lugar en el mismo paso.
      const block = world.pushTarget(dir);
      if (block) {
        void this.step(block.body, dir, c.walkMs, false, () => this.checkPlates());
        void this.step(this.player, dir, c.walkMs, false, () => this.onStep());
        return;
      }
      // Chocar contra un evento sólido de contacto lo activa.
      const hit = world.bumpTarget(dir);
      if (hit) void this.runEvent(hit);
    }
  }

  /** Hay bloques que se empujan en este mapa. */
  hasBlocks() { return !!this.world?.hasBlocks(); }

  /** Reinicia la sala: los bloques vuelven a su sitio y el jugador a la casilla por donde entró. */
  resetRoom() {
    this.busy = true;
    void fadeOut(this.cameras.main, this.mapConfig.fadeMs).then(() => { this.busy = false; this.scene.restart(this.entry); });
  }

  /** Enciende el interruptor de cada grupo de placas que tenga todas sus placas cubiertas por bloques. */
  private checkPlates() {
    const flags = this.gameState.flags;
    for (const name of this.world?.platesDone() ?? []) {
      if (!flags[name]) { flags[name] = true; this.onPlates(name); this.refreshEvents(); }
    }
  }

  /** Fin de un paso del jugador: posición, hielo, eventos de contacto y combates al azar. */
  private onStep() {
    const p = this.player, world = this.world!;
    this.savePosition(p.x, p.y, p.dir);
    this.afterMove();
    // Hielo: se sigue deslizando en la misma dirección hasta chocar.
    if (world.slides(p.x, p.y, p.dir)) {
      this.sliding = true;
      void this.step(p, p.dir, this.mapConfig.slideMs, true, () => this.onStep());
      return;
    }
    if (this.sliding) { this.sliding = false; this.waitRelease = true; p.face(p.dir, 0); }
    const hit = world.touchAt(p.x, p.y);
    if (hit) { void this.runEvent(hit); return; }
    if (this.encounterList().length && !this.encountersOff()) {
      if (this.encounters.step(this.encounterAmount(p.x, p.y))) {
        this.encounters.reset(this.meta.encounterStep);
        void this.encounter();
      }
    }
  }

  /** Aceptar: el evento de enfrente (o el de detrás de un mostrador, que gira hacia el jugador) o examinar. */
  protected interact() {
    const p = this.player, [dx, dy] = DELTA[p.dir], w = this.meta.width;
    const t = this.world!.actionTarget();
    if (!t) { this.onExamine(p.x + dx, p.y + dy); return; }
    const here = t.x === p.x && t.y === p.y;
    if (!here && t.e.body.charRow < 0 && this.meta.counter[t.y * w + t.x]) {
      const clerk = this.world!.eventsAt(t.x + dx, t.y + dy).find(e => e.page);
      if (clerk) this.facePlayer(clerk);
    }
    void this.runEvent(t.e);
  }

  // ---------- Lo que el intérprete le pide al mapa ----------

  protected actorOf(target: Target, eventId: number): GridActor | null {
    if (target === 'player') return this.player;
    const id = target === 'this' ? eventId : target;
    return this.world?.byId(id)?.body ?? null;
  }

  /** Mueve a un personaje paso a paso (`route`). */
  async route(target: Target, steps: RouteStep[], wait: boolean, eventId: number) {
    const a = this.actorOf(target, eventId);
    if (!a) return;
    const play = async () => {
      for (const st of steps) {
        if (!a.sprite.active) return;
        switch (st.m) {
          case 'move': case 'forward': {
            const dir = st.m === 'move' ? st.dir : a.dir;
            if (this.passable(a.x, a.y, dir, a)) await this.step(a, dir, this.mapConfig.walkMs); else a.face(dir);
            break;
          }
          case 'turn': a.face(st.dir); break;
          case 'wait': await this.wait(framesToMs(st.frames)); break;
          case 'through': a.through = st.v; break;
          case 'transparent': a.sprite.setAlpha(st.v ? 0 : 1); a.syncShadow(); break;
          case 'dirfix': a.dirFix = st.v; break;
        }
      }
      if (a === this.player) this.savePosition(a.x, a.y, a.dir);
    };
    if (wait) await play(); else void play();
  }

  /**
   * Espera de las rutas y los globos. Por defecto, en el reloj de esta escena (se detiene si la escena se pausa, por
   * ejemplo durante un combate): un juego puede usar el de otra escena que siga corriendo.
   */
  protected wait(ms: number): Promise<void> { return new Promise(res => this.time.delayedCall(ms, res)); }

  /** Un globo sobre un personaje (`balloon`: !, ?, ♪…). */
  async balloon(target: Target, id: number, eventId: number) {
    const a = this.actorOf(target, eventId);
    if (!a) return;
    const Z = this.mapConfig.zoom;
    const t = this.add.text(a.sprite.x, a.sprite.y - 12, BALLOONS[id] ?? '!', {
      fontFamily: this.mapConfig.balloonFont, fontSize: 30, color: '#202020', backgroundColor: '#ffffff', padding: { x: 8, y: 2 }, fontStyle: 'bold',
    }).setOrigin(0.5, 1).setScale(1 / Z).setDepth(50);
    this.tweens.add({ targets: t, y: t.y - 3, duration: 250, yoyo: true });
    await this.wait(framesToMs(48));
    t.destroy();
  }

  /** Tinte, destello, sacudida, transparencia del jugador y sonido de un evento. */
  effect(cmd: EffectCmd): Promise<void> {
    const cam = this.cameras.main, ms = (f: number) => framesToMs(Math.max(1, f));
    switch (cmd.t) {
      case 'tint': {
        const [r, g, b] = cmd.rgb;
        const dark = Math.max(0, -Math.min(r, g, b)) / 255, light = Math.max(0, r, g, b) / 255;
        const color = light > dark ? Phaser.Display.Color.GetColor(Math.max(0, r), Math.max(0, g), Math.max(0, b)) : 0x000000;
        this.tintRect.setFillStyle(color, 1);
        this.tweens.add({ targets: this.tintRect, alpha: Math.min(0.75, Math.max(dark, light * 0.5)), duration: ms(cmd.frames) });
        this.tintRect.setAlpha(this.tintRect.alpha);
        break;
      }
      case 'flash': cam.flash(ms(cmd.frames)); break;
      case 'shake': this.shake(cam, ms(cmd.frames), 0.006); break;
      case 'transparent': this.setHidden(cmd.v); this.player.sprite.setAlpha(cmd.v ? 0 : 1); this.player.syncShadow(); break;
      case 'audio': this.playAudio(cmd); break;
    }
    return Promise.resolve();
  }

  /** Lleva al jugador a otro lugar (con fundido); en otro mapa, la escena vuelve a empezar y la promesa espera a que esté lista. */
  transferTo(map: number, x: number, y: number, dir?: Dir): Promise<void> {
    return new Promise(res => {
      const cam = this.cameras.main, { x: px, y: py } = this.player, { width: w, height: h } = this.meta;
      this.onTransfer(map, px <= 0 || py <= 0 || px >= w - 1 || py >= h - 1);
      cam.fadeOut(this.mapConfig.fadeMs);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        if (map === this.mapId) {
          this.player.x = x; this.player.y = y; this.player.place();
          if (dir) this.player.face(dir);
          this.savePosition(x, y, this.player.dir);
          cam.fadeIn(this.mapConfig.fadeMs);
          res();
          return;
        }
        this.onReady = res;
        this.scene.restart({ map, x, y, dir: dir ?? this.player.dir } satisfies MapEntry);
      });
    });
  }
}
