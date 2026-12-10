// Las escenas del ejemplo, sobre las escenas base del motor: la presentación (SplashScene), el título (TitleScene), el
// mapa (GridMapScene) con mapas escritos en el código, la interfaz (UiScene) con los menús hechos (objetos, formación,
// bestiario, depuración), el combate (TurnBattleScene) y el puente entre los eventos y las escenas (createHost).
import Phaser from 'phaser';
import { Battle, makeEnemy, seeded, setBattleCatalog } from '../../src/battle/battle';
import type { Cmd, Dir, MapMeta } from '../../src/events/dsl';
import { run, type BattleResult } from '../../src/events/interp';
import { DEFAULT_LAYOUT } from '../../src/map/actor';
import { DEFAULT_ACTIONS, type ActionInput, type DefaultAction } from '../../src/input/actions';
import { drawCodeMap } from '../../src/map/codemap';
import { createSaveSlots } from '../../src/save/slots';
import { createHost } from '../../src/scenes/host';
import { DEFAULT_MAP_CONFIG, GridMapScene, type MapEntry, type MapSceneConfig } from '../../src/scenes/map';
import { UiScene } from '../../src/scenes/ui';
import { createBestiary } from '../../src/battle/bestiary';
import { DEFAULT_BATTLE_CONFIG, scaleConfig, TurnBattleScene, type BattleSceneData } from '../../src/scenes/battle';
import { SplashScene } from '../../src/scenes/splash';
import { TitleScene } from '../../src/scenes/title';
import { debugMenu, fpsEntry, pickFrom, toggleEntry } from '../../src/ui/menus/debug';
import { rollCredits } from '../../src/ui/menus/credits';
import { loadMenu } from '../../src/ui/menus/slots';
import { arrivalOf } from '../../src/dev/debug';
import { bestiaryView } from '../../src/ui/menus/bestiary';
import { formationMenu } from '../../src/ui/menus/formation';
import { inventoryMenu } from '../../src/ui/menus/items';
import { ZoneBanner } from '../../src/ui/zone';
import logoMotor from '../../src/brand/logo-64.png';
import { crearArte, PJ } from './arte';
import { ACTORES, CATALOGO, EVENTOS, MAPAS, OBJETOS, Partida, TROPAS } from './datos';

setBattleCatalog(CATALOGO);

let partida = new Partida();
const ranuras = createSaveSlots<ReturnType<Partida['toJSON']>>({ prefix: 'tenfold-ejemplo.', slots: [1] });
/** Opciones de depuración (F9): duran la sesión. */
const depuracion = { sinEncuentros: false };

// ---------- Puente entre los eventos y las escenas ----------

const interfaz = () => juego().scene.getScene('interfaz') as Interfaz;
const mapa = () => { const m = juego().scene.getScene('mapa') as Mapa; return m.sys.isActive() ? m : null; };
let juegoActual: Phaser.Game | null = null;
const juego = () => juegoActual!;
export const registrarJuego = (g: Phaser.Game) => { juegoActual = g; };

const host = createHost({
  map: mapa,
  ui: interfaz,
  battle: pelear,
  save: async () => { const ok = ranuras.write(1, partida.toJSON()); await interfaz().toast(ok ? 'Partida guardada' : 'No se pudo guardar'); },
  healAll: () => partida.healAll(),
});

/** El azar de los combates: con `?semilla=N` en la dirección, la misma partida da los mismos combates. */
const semilla = Number(new URLSearchParams(location.search).get('semilla'));
const azar = seeded(Number.isFinite(semilla) && semilla > 0 ? semilla : Date.now() % 1e9);

/** El bestiario: los enemigos del catálogo y los grupos que pueden salir más de una vez. */
const libro = createBestiary({ troops: Object.fromEntries(Object.entries(TROPAS).map(([k, members]) => [k, { members }])) });

/** Un combate en la escena de combate del motor; la pantalla de victoria aplica la experiencia, el oro y el botín. */
async function pelear(tropa: string, canEscape: boolean, _canLose = true): Promise<BattleResult> {
  const ids = TROPAS[tropa];
  const enemigos = ids.map((id, i) => makeEnemy(id, 1, i, ids.length > 1 ? ` ${'ABC'[i]}` : ''));
  const combate = new Battle({ party: partida.combatants(id => ACTORES[id].name), enemies: enemigos, rng: seeded(Math.floor(azar() * 1e9)), items: partida.items, canEscape, known: partida.bestiary });
  interfaz().zona.hide();
  const r = await new Promise<BattleResult>(done => {
    juego().scene.run('combate', { battle: combate, done, rewards: () => partida.applyVictory(combate) } satisfies BattleSceneData);
    juego().scene.bringToTop('interfaz');
  });
  juego().scene.stop('combate');
  libro.record(partida, combate, partida.map, r === 'win');
  for (const [id, n] of Object.entries(partida.items)) if (n <= 0) delete partida.items[id];
  if (r === 'lose') {
    partida.healAll();
    await interfaz().say({ text: 'El equipo cae... y despierta en la aldea.', pos: 'middle', dim: true });
  } else partida.syncFrom(combate);
  return r;
}

// ---------- Escenas ----------

/** Presentación con el sello del motor; mientras se ve, no hay nada que cargar (el arte se dibuja con código). */
export const Presentacion = new SplashScene('presentacion', { next: 'arranque', logoUrl: logoMotor, ms: 1800 });

/** El combate del motor con el arte del ejemplo (la hoja de personajes): el slime para los enemigos. */
export class Combate extends TurnBattleScene {
  constructor() { super('combate'); }
  // Dos lugares de tarjeta (el equipo es de dos), en una pantalla de 960×540.
  protected override get battleConfig() { return { ...scaleConfig(DEFAULT_BATTLE_CONFIG, this.scale.width, this.scale.height), cardSlots: 2 }; }
  private row(c: { id: string; side: string }) { return c.side === 'party' ? PJ[c.id as 'ana' | 'leo'] : PJ.slime; }
  protected override foeArt(c: { id: string; side: string }) { return { key: 'chars', frame: this.row(c) * 12 + 1, w: 16, h: 16 }; }
  // Mirando a la izquierda (cuadros 3 a 5 de la fila).
  protected override heroArt(c: { id: string; side: string }) { return { key: 'chars', frame: this.row(c) * 12 + 4 }; }
  protected override cardFace(c: { id: string; side: string }, x: number, y: number) { return this.add.sprite(x, y + 20, 'chars', this.row(c) * 12 + 1).setScale(3).setOrigin(0.5, 1); }
  protected override turnIcon(c: { id: string; side: string }, x: number, y: number, size: number) { return this.add.image(x, y, 'chars', this.row(c) * 12 + 1).setScale(Math.floor((size - 6) / 16) || 1); }
}

/** Crea el arte (dibujado con código) y sigue al título. */
export class Arranque extends Phaser.Scene {
  constructor() { super('arranque'); }
  create() {
    crearArte(this);
    this.scene.start('titulo');
  }
}

/** El título del motor: Continuar (si hay partida), Nueva partida y Créditos. */
export class Titulo extends TitleScene {
  constructor() { super('titulo', { name: 'Aldea de ejemplo', version: '0.7', background: 0x0b0f1a }); }
  protected override get kit() { return interfaz().kit; }
  protected override get store() {
    return {
      hasSave: () => !!ranuras.read(1),
      pickSlot: () => loadMenu(this.kit, { manual: [1], info: n => (ranuras.read(n) ? { label: `Ranura ${n}` } : null), latest: () => 1, remove: n => ranuras.remove(n) }),
      load: (n: number) => { const g = ranuras.read(n); if (!g) return false; partida = Partida.fromJSON(g.data); return true; },
      credits: () => rollCredits(this.kit, [['big', 'Aldea de ejemplo'], 'gap', ['line', 'Hecho con Tenfold Engine']], { style: k => ({ size: k === 'big' ? 40 : 24, color: '#ffffff' }) }),
    };
  }
  protected override async openUi() { if (!this.scene.isActive('interfaz')) this.scene.launch('interfaz'); }
  protected override start(slot: number) {
    const nueva = slot < 0;
    if (nueva) { partida = new Partida(); partida.join('ana'); }
    this.scene.start('mapa', { map: partida.map, x: partida.x, y: partida.y, dir: partida.dir } satisfies MapEntry);
    this.scene.bringToTop('interfaz');
    if (nueva) void interfaz().say({ text: '{move} para caminar, {ok} para hablar y examinar, {menu} para el menú.', pos: 'middle' });
  }
}

export class Interfaz extends UiScene {
  /** Nombre del lugar arriba a la izquierda al entrar. */
  zona!: ZoneBanner;
  constructor() { super('interfaz', { theme: { size: 22, lineH: 30 }, hero: () => partida.heroName }); }

  override create() {
    super.create();
    this.zona = new ZoneBanner(this.kit);
  }

  /** Menú de depuración (F9): viajar, encuentros, oro, curar y el contador de fps. */
  depurar() {
    return debugMenu(this.kit, [
      { name: 'Viajar a un mapa', run: async () => {
        const ids = Object.keys(MAPAS).map(Number);
        const i = await pickFrom(this.kit, ids.map(id => `${id}  ${MAPAS[id].meta.name}`));
        if (i < 0) return;
        const [x, y] = arrivalOf(ids[i], MAPAS[ids[i]].meta, Object.values(EVENTOS));
        await mapa()?.transferTo(ids[i], x, y);
        return 'close';
      } },
      toggleEntry('Sin encuentros al azar', () => depuracion.sinEncuentros, v => { depuracion.sinEncuentros = v; }),
      { name: 'Curar al equipo', run: async () => { partida.healAll(); await this.toast('Equipo curado'); } },
      { name: '+500 de oro', run: () => { partida.gold += 500; } },
      fpsEntry(this.game),
    ], { info: () => [`Mapa ${partida.map}  (${partida.x}, ${partida.y})`, `Oro ${partida.gold}`] });
  }

  /** Menú del mapa: los menús hechos del motor y guardar. */
  async menu() {
    for (;;) {
      const i = await this.list(['Objetos', 'Formación', 'Bestiario', 'Guardar', 'Cerrar'], { x: 40, bottom: 220, width: 220, cancel: 4 });
      if (i === 0) await this.objetos();
      else if (i === 1) await this.formacion();
      else if (i === 2) await this.bestiario();
      else if (i === 3) await host.save();
      else return;
    }
  }

  private objetos() {
    const kit = this.kit;
    return inventoryMenu(kit, {
      tabs: [{ name: 'Objetos', ids: () => Object.keys(partida.items).filter(id => partida.items[id] > 0), empty: 'No hay objetos.', ok: 'usar' }],
      count: id => partida.items[id] ?? 0,
      name: id => OBJETOS[id].name,
      color: id => (OBJETOS[id].kind === 'weapon' ? '#ffb070' : '#8fd8ff'),
      detail: id => ({ kind: OBJETOS[id].kind === 'weapon' ? 'Arma' : 'Objeto', text: OBJETOS[id].desc || OBJETOS[id].name }),
      use: async id => {
        const heal = OBJETOS[id].effects?.find(e => e.e === 'heal');
        if (!heal) { await kit.toast(OBJETOS[id].desc || OBJETOS[id].name); return; }
        const j = await this.list(partida.party.map(a => ACTORES[a].name), { x: 380, bottom: 220, width: 220, allowCancel: true });
        if (j < 0) return;
        const a = partida.party[j], st = partida.actor(a);
        st.hp = Math.min(partida.stats(a).hp, st.hp + (heal.flat ?? 0));
        partida.addItem(id, -1);
        await kit.toast(`${ACTORES[a].name} recupera vida`);
      },
    });
  }

  private formacion() {
    return formationMenu(this.kit, {
      party: partida.party, reserve: partida.reserve, maxActive: partida.maxActive,
      fixed: id => id === 'ana',
      name: id => ACTORES[id].name,
      level: id => partida.actor(id).level,
      role: id => ACTORES[id].role ?? '',
      life: id => [partida.actor(id).hp, partida.stats(id).hp],
      magic: id => [partida.actor(id).mp, partida.stats(id).mp],
      face: (id, x, y, size) => this.add.sprite(x + size / 2, y + size / 2, 'chars', PJ[id as 'ana' | 'leo'] * 12 + 1).setScale(Math.floor(size / 16) || 1),
    });
  }

  private bestiario() {
    const lista = libro.entries();
    return bestiaryView(this.kit, {
      count: lista.length,
      entry: i => { const k = libro.knowledge(partida, lista[i]); return { name: k ? lista[i].name : '???', color: lista[i].boss ? '#ff9a8a' : '#ffffff', known: !!k, done: k?.done ?? 0 }; },
      progress: () => libro.completion(partida),
      detail: i => {
        const k = libro.knowledge(partida, lista[i]);
        if (!k) return null;
        return {
          name: lista[i].name, rank: lista[i].boss ? ['JEFE', '#ff9a8a'] : undefined, done: k.done,
          facts: [[`Visto ${k.log.seen} · Vencido ${k.log.won}`, '#c8d0e0', 18], [`Nivel ${k.log.lv} · Vida ${k.log.hp}`, '#c8d0e0', 18]],
          rows: [{ title: 'Débil a', parts: k.weak.map(el => [el, '#ffd24a']) }, { title: 'Por descubrir', parts: [[`${k.missing}`, '#9fb0d0']] }],
        };
      },
      portrait: (_i, x, y, size) => this.add.image(x + size / 2, y + size / 2, 'chars', PJ.slime * 12 + 1).setScale(Math.floor(size / 24)),
    });
  }
}

const LAYOUT = { ...DEFAULT_LAYOUT, lift: 0, frameDy: 0, shadowDy: 7 };
const CONFIG: MapSceneConfig = { ...DEFAULT_MAP_CONFIG, chars: 'chars', shadow: 'sombra', layout: LAYOUT, tileset: { name: 'tiles', key: 'tiles' } };
const OBJETOS_DEL_MAPA = new Set<number>([PJ.cofre, PJ.cofreAbierto, PJ.bloque, PJ.cartel]);

/** Las teclas del mapa más F9, que abre la depuración. */
const ACCIONES = { ...DEFAULT_ACTIONS, debug: [Phaser.Input.Keyboard.KeyCodes.F9] };

export class Mapa extends GridMapScene<never, 'debug'> {
  constructor() { super('mapa'); }

  protected override get mapConfig() { return CONFIG; }
  protected override get gameState() { return partida; }
  protected override mapEvents(id: number) { return EVENTOS[id] ?? []; }
  protected override runCommands(cmds: Cmd[], eventId: number) { return run(cmds, { state: partida, host, map: this.mapId, event: eventId }); }

  // Mapas escritos en el código (datos.ts): no hay nada que cargar.
  protected override preloadMap() { /* nada */ }
  protected override loadMeta(id: number): MapMeta { return MAPAS[id].meta; }
  protected override buildMap(id: number) { return drawCodeMap(this, MAPAS[id], 'tiles'); }

  // En la hoja, la clave de un gráfico es su fila (arte.ts: PJ).
  protected override charRow(key: string) { return Number(key); }
  protected override playerRow() { return PJ.ana; }
  protected override isObjectGraphic(key: string) { return OBJETOS_DEL_MAPA.has(Number(key)); }

  override init(data: MapEntry) { super.init(data); partida.map = data.map; }
  protected override onCreate() { interfaz().zona?.show(MAPAS[this.mapId].meta.name); }
  protected override savePosition(x: number, y: number, dir: Dir) { Object.assign(partida, { x, y, dir }); }
  protected override onMenu() { return interfaz().menu(); }
  protected override encountersOff() { return depuracion.sinEncuentros; }
  protected override actions() { return ACCIONES; }
  protected override onInput(keys: ActionInput<'debug' | DefaultAction>) {
    if (!keys.take('debug')) return false;
    void this.depurar();
    return true;
  }
  private async depurar() {
    this.busy = true;
    try { await interfaz().depurar(); } finally { this.busy = false; this.clearKeys(); }
  }
  protected override async startEncounter(tropa: string) {
    this.cameras.main.flash(200);
    await pelear(tropa, true);
  }
}

/** Para probar el ejemplo desde la consola o con Playwright: la partida en curso y las escenas. */
export const depurar = { partida: () => partida, mapa, interfaz };
