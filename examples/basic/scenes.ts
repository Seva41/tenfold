// Las escenas del ejemplo, sobre las escenas base del motor: la presentación (SplashScene), el título (TitleScene), el
// mapa (GridMapScene) con mapas escritos en el código, la interfaz (UiScene) con los menús hechos (objetos, formación,
// bestiario, depuración), el combate (TurnBattleScene), una cinemática dibujada (CutawayScene) y el puente entre los
// eventos y las escenas (createHost).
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
import { CutawayScene, playCutaway, type Cutaway } from '../../src/scenes/cutaway';
import { SplashScene } from '../../src/scenes/splash';
import { TitleScene } from '../../src/scenes/title';
import { debugMenu, fpsEntry, pickFrom, toggleEntry } from '../../src/ui/menus/debug';
import { rollCredits } from '../../src/ui/menus/credits';
import { loadMenu } from '../../src/ui/menus/slots';
import { arrivalOf } from '../../src/dev/debug';
import { bestiaryView } from '../../src/ui/menus/bestiary';
import { formationMenu } from '../../src/ui/menus/formation';
import { memberSheet } from '../../src/ui/menus/member';
import { inventoryMenu } from '../../src/ui/menus/items';
import { ZoneBanner } from '../../src/ui/zone';
import engineLogo from '../../src/brand/logo-256.png';
import { createArt, CH } from './art';
import { ROCK, rockArt } from './cinematic';
import { ACTORS, CATALOG, EVENTS, MAPS, ITEMS, Save, TROOPS } from './data';

setBattleCatalog(CATALOG);

let save = new Save();
const slots = createSaveSlots<ReturnType<Save['toJSON']>>({ prefix: 'tenfold-example.', slots: [1] });
/** Opciones de depuración (F9): duran la sesión. */
const cheats = { noEncounters: false };

// ---------- Puente entre los eventos y las escenas ----------

const ui = () => game().scene.getScene('ui') as Ui;
const map = () => { const m = game().scene.getScene('map') as MapView; return m.sys.isActive() ? m : null; };
let currentGame: Phaser.Game | null = null;
const game = () => currentGame!;
export const registerGame = (g: Phaser.Game) => { currentGame = g; };

const host = createHost({
  map,
  ui,
  battle: fight,
  save: async () => { const ok = slots.write(1, save.toJSON()); await ui().toast(ok ? 'Game saved' : 'Could not save'); },
  healAll: () => save.healAll(),
});

/** El azar de los combates: con `?seed=N` en la dirección, la misma partida da los mismos combates. */
const seedParam = Number(new URLSearchParams(location.search).get('seed'));
const rng = seeded(Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Date.now() % 1e9);

/** El bestiario: los enemigos del catálogo y los grupos que pueden salir más de una vez. */
const book = createBestiary({ troops: Object.fromEntries(Object.entries(TROOPS).map(([k, members]) => [k, { members }])) });

/** Un combate en la escena de combate del motor; la pantalla de victoria aplica la experiencia, el oro y el botín. */
async function fight(troop: string, canEscape: boolean, _canLose = true): Promise<BattleResult> {
  const ids = TROOPS[troop];
  const enemies = ids.map((id, i) => makeEnemy(id, 1, i, ids.length > 1 ? ` ${'ABC'[i]}` : ''));
  const battle = new Battle({ party: save.combatants(id => ACTORS[id].name), enemies, rng: seeded(Math.floor(rng() * 1e9)), items: save.items, canEscape, known: save.bestiary });
  ui().zone.hide();
  const r = await new Promise<BattleResult>((done, fail) => {
    game().scene.run('battle', { battle, done, fail, rewards: () => save.applyVictory(battle) } satisfies BattleSceneData);
    game().scene.bringToTop('ui');
  }).finally(() => game().scene.stop('battle'));
  book.record(save, battle, save.map, r === 'win');
  for (const [id, n] of Object.entries(save.items)) if (n <= 0) delete save.items[id];
  if (r === 'lose') {
    save.healAll();
    await ui().say({ text: 'The party falls... and wakes up in the village.', pos: 'middle', dim: true });
  } else save.syncFrom(battle);
  return r;
}

// ---------- Escenas ----------

/** Presentación con el logo del motor en grande; mientras se ve, no hay nada que cargar (el arte se dibuja con código). */
export const Splash = new SplashScene('splash', { next: 'boot', logoUrl: engineLogo, ms: 1800, style: 'logo' });

/** El combate del motor con el arte del ejemplo (la hoja de personajes): el slime para los enemigos. */
export class Fight extends TurnBattleScene {
  constructor() { super('battle'); }
  // Dos lugares de tarjeta (el equipo es de dos), escalada al área de dibujo (la pantalla, o más si es chica).
  protected override get battleConfig() { return { ...scaleConfig(DEFAULT_BATTLE_CONFIG, this.layout.width, this.layout.height), cardSlots: 2 }; }
  private row(c: { id: string; side: string }) { return c.side === 'party' ? CH[c.id as 'ana' | 'leo'] : CH.slime; }
  protected override foeArt(c: { id: string; side: string }) { return { key: 'chars', frame: this.row(c) * 12 + 1, w: 16, h: 16 }; }
  // Mirando a la izquierda (cuadros 3 a 5 de la fila).
  protected override heroArt(c: { id: string; side: string }) { return { key: 'chars', frame: this.row(c) * 12 + 4 }; }
  protected override cardFace(c: { id: string; side: string }, x: number, y: number) { return this.add.sprite(x, y + 20, 'chars', this.row(c) * 12 + 1).setScale(3).setOrigin(0.5, 1); }
  protected override turnIcon(c: { id: string; side: string }, x: number, y: number, size: number) { return this.add.image(x, y, 'chars', this.row(c) * 12 + 1).setScale(Math.floor((size - 6) / 16) || 1); }
}

/** Crea el arte (dibujado con código) y sigue al título. */
export class Boot extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    createArt(this);
    this.scene.start('title');
  }
}

/** El título del motor: Continuar (si hay partida), Nueva partida y Créditos. */
export class Title extends TitleScene {
  constructor() { super('title', { name: 'Example Village', version: '0.8', background: 0x0b0f1a }); }
  protected override get kit() { return ui().kit; }
  protected override get store() {
    return {
      hasSave: () => !!slots.read(1),
      pickSlot: () => loadMenu(this.kit, { manual: [1], info: n => (slots.read(n) ? { label: `Slot ${n}` } : null), latest: () => 1, remove: n => slots.remove(n) }),
      load: (n: number) => { const g = slots.read(n); if (!g) return false; save = Save.fromJSON(g.data); return true; },
      credits: () => rollCredits(this.kit, [['big', 'Example Village'], 'gap', ['line', 'Made with Tenfold Engine']], { style: k => ({ size: k === 'big' ? 40 : 24, color: '#ffffff' }) }),
    };
  }
  protected override async openUi() { if (!this.scene.isActive('ui')) this.scene.launch('ui'); }
  protected override start(slot: number) {
    const fresh = slot < 0;
    if (fresh) { save = new Save(); save.join('ana'); }
    this.scene.start('map', { map: save.map, x: save.x, y: save.y, dir: save.dir } satisfies MapEntry);
    this.scene.bringToTop('ui');
    if (fresh) void ui().say({ text: '{move} to walk, {ok} to talk and examine, {menu} for the menu.', pos: 'middle' });
  }
}

export class Ui extends UiScene {
  /** Nombre del lugar arriba a la izquierda al entrar. */
  zone!: ZoneBanner;
  constructor() { super('ui', { theme: { size: 22, lineH: 30 }, hero: () => save.heroName }); }

  override create() {
    super.create();
    this.zone = new ZoneBanner(this.kit);
  }

  /** Menú de depuración (F9): viajar, encuentros, oro, curar y el contador de fps. */
  debug() {
    return debugMenu(this.kit, [
      { name: 'Travel to a map', run: async () => {
        const ids = Object.keys(MAPS).map(Number);
        const i = await pickFrom(this.kit, ids.map(id => `${id}  ${MAPS[id].meta.name}`));
        if (i < 0) return;
        const [x, y] = arrivalOf(ids[i], MAPS[ids[i]].meta, Object.values(EVENTS));
        await map()?.transferTo(ids[i], x, y);
        return 'close';
      } },
      toggleEntry('No random battles', () => cheats.noEncounters, v => { cheats.noEncounters = v; }),
      { name: 'Heal the party', run: async () => { save.healAll(); await this.toast('Party healed'); } },
      { name: '+500 gold', run: () => { save.gold += 500; } },
      fpsEntry(this.game),
    ], { info: () => [`Map ${save.map}  (${save.x}, ${save.y})`, `Gold ${save.gold}`] });
  }

  /** Menú del mapa: los menús hechos del motor y guardar. */
  async menu() {
    for (;;) {
      const i = await this.list(['Items', 'Formation', 'Bestiary', 'Save', 'Close'], { x: 40, bottom: 220, width: 220, cancel: 4 });
      if (i === 0) await this.items();
      else if (i === 1) await this.formation();
      else if (i === 2) await this.bestiary();
      else if (i === 3) await host.save();
      else return;
    }
  }

  private items() {
    const kit = this.kit;
    return inventoryMenu(kit, {
      tabs: [{ name: 'Items', ids: () => Object.keys(save.items).filter(id => save.items[id] > 0), empty: 'No items.', ok: 'use' }],
      count: id => save.items[id] ?? 0,
      name: id => ITEMS[id].name,
      color: id => (ITEMS[id].kind === 'weapon' ? '#ffb070' : '#8fd8ff'),
      detail: id => ({ kind: ITEMS[id].kind === 'weapon' ? 'Weapon' : 'Item', text: ITEMS[id].desc || ITEMS[id].name }),
      use: async id => {
        const heal = ITEMS[id].effects?.find(e => e.e === 'heal');
        if (!heal) { await kit.toast(ITEMS[id].desc || ITEMS[id].name); return; }
        const j = await this.list(save.party.map(a => ACTORS[a].name), { x: 380, bottom: 220, width: 220, allowCancel: true });
        if (j < 0) return;
        const a = save.party[j], st = save.actor(a);
        st.hp = Math.min(save.stats(a).hp, st.hp + (heal.flat ?? 0));
        save.addItem(id, -1);
        await kit.toast(`${ACTORS[a].name} recovers HP`);
      },
    });
  }

  private readonly face = (id: string, x: number, y: number, size: number) =>
    this.add.sprite(x + size / 2, y + size / 2, 'chars', CH[id as 'ana' | 'leo'] * 12 + 1).setScale(Math.floor(size / 16) || 1);

  /** Ficha de un integrante: estadísticas, equipo y habilidades. */
  private sheet(at: string) {
    const LABEL = { atk: 'Attack', def: 'Defense', mag: 'Magic', res: 'Resistance', agi: 'Speed' } as const;
    return memberSheet(this.kit, {
      members: [...save.party, ...save.reserve],
      name: id => ACTORS[id].name,
      level: id => save.actor(id).level,
      subtitle: id => ACTORS[id].role ?? '',
      life: id => [save.actor(id).hp, save.stats(id).hp],
      magic: id => [save.actor(id).mp, save.stats(id).mp],
      exp: id => { const st = save.actor(id); return st.level >= save.progression.maxLevel ? null : [st.exp, save.progression.expToNext(st.level)]; },
      stats: id => (Object.keys(LABEL) as (keyof typeof LABEL)[]).map(k => ({ label: LABEL[k], value: save.stats(id)[k] })),
      worn: id => [{ slot: 'Weapon', item: save.actor(id).weapon ?? null }],
      itemName: id => ITEMS[id].name,
      skills: id => save.progression.knownSkills(ACTORS[id], save.actor(id).level).filter(s => s !== 'attack')
        .map(s => ({ name: CATALOG.skills[s].name, desc: CATALOG.skills[s].desc, cost: `${CATALOG.skills[s].mp} MP`, fresh: save.isFresh(id, s) })),
      seen: id => save.seeSkills(id),
      face: this.face,
    }, at);
  }

  private formation() {
    return formationMenu(this.kit, {
      sheet: id => this.sheet(id),
      party: save.party, reserve: save.reserve, maxActive: save.maxActive,
      fixed: id => id === 'ana',
      name: id => ACTORS[id].name,
      level: id => save.actor(id).level,
      role: id => ACTORS[id].role ?? '',
      life: id => [save.actor(id).hp, save.stats(id).hp],
      magic: id => [save.actor(id).mp, save.stats(id).mp],
      face: this.face,
    });
  }

  private bestiary() {
    const list = book.entries();
    return bestiaryView(this.kit, {
      count: list.length,
      entry: i => { const k = book.knowledge(save, list[i]); return { name: k ? list[i].name : '???', color: list[i].boss ? '#ff9a8a' : '#ffffff', known: !!k, done: k?.done ?? 0 }; },
      progress: () => book.completion(save),
      detail: i => {
        const k = book.knowledge(save, list[i]);
        if (!k) return null;
        return {
          name: list[i].name, rank: list[i].boss ? ['BOSS', '#ff9a8a'] : undefined, done: k.done,
          facts: [[`Seen ${k.log.seen} · Defeated ${k.log.won}`, '#c8d0e0', 18], [`Level ${k.log.lv} · HP ${k.log.hp}`, '#c8d0e0', 18]],
          rows: [{ title: 'Weak to', parts: k.weak.map(el => [el, '#ffd24a']) }, { title: 'Left to discover', parts: [[`${k.missing}`, '#9fb0d0']] }],
        };
      },
      portrait: (_i, x, y, size) => this.add.image(x + size / 2, y + size / 2, 'chars', CH.slime * 12 + 1).setScale(Math.floor(size / 24)),
    });
  }
}

const LAYOUT = { ...DEFAULT_LAYOUT, lift: 0, frameDy: 0, shadowDy: 7 };
const CONFIG: MapSceneConfig = { ...DEFAULT_MAP_CONFIG, chars: 'chars', shadow: 'shadow', layout: LAYOUT, tileset: { name: 'tiles', key: 'tiles' } };
const MAP_OBJECTS = new Set<number>([CH.chest, CH.chestOpen, CH.block, CH.sign]);

/** Las teclas del mapa más F9, que abre la depuración. */
const ACTIONS = { ...DEFAULT_ACTIONS, debug: [Phaser.Input.Keyboard.KeyCodes.F9] };

export class MapView extends GridMapScene<never, 'debug'> {
  constructor() { super('map'); }

  protected override get mapConfig() { return CONFIG; }
  protected override get gameState() { return save; }
  protected override mapEvents(id: number) { return EVENTS[id] ?? []; }
  protected override runCommands(cmds: Cmd[], eventId: number) { return run(cmds, { state: save, host, map: this.mapId, event: eventId }); }

  // Mapas escritos en el código (data.ts): no hay nada que cargar.
  protected override preloadMap() { /* nada */ }
  protected override loadMeta(id: number): MapMeta { return MAPS[id].meta; }
  protected override buildMap(id: number) { return drawCodeMap(this, MAPS[id], 'tiles'); }

  // En la hoja, la clave de un gráfico es su fila (art.ts: CH).
  protected override charRow(key: string) { return Number(key); }
  protected override playerRow() { return CH.ana; }
  protected override isObjectGraphic(key: string) { return MAP_OBJECTS.has(Number(key)); }

  override init(data: MapEntry) { super.init(data); save.map = data.map; }
  protected override onCreate() { ui().zone?.show(MAPS[this.mapId].meta.name); }
  protected override savePosition(x: number, y: number, dir: Dir) { Object.assign(save, { x, y, dir }); }
  protected override onMenu() { return ui().menu(); }
  protected override encountersOff() { return cheats.noEncounters; }
  protected override actions() { return ACTIONS; }
  protected override onInput(keys: ActionInput<'debug' | DefaultAction>) {
    if (!keys.take('debug')) return false;
    void this.openDebug();
    return true;
  }
  private async openDebug() {
    this.busy = true;
    try { await ui().debug(); } finally { this.busy = false; this.clearKeys(); }
  }
  // El bloque queda sobre la losa: la roca que tapa el camino vuela en una cinemática (cinematic.ts).
  protected override onPlates(name: string) {
    if (name === 'Bridge') void this.showRock();
    else super.onPlates(name);
  }
  private async showRock() {
    this.busy = true;
    ui().zone.hide();
    try { await playCutaway(this, 'cutaway', 'rock', { top: 'ui' }); } finally { this.busy = false; this.clearKeys(); }
  }
  protected override async startEncounter(troop: string) {
    this.cameras.main.flash(200);
    await fight(troop, true);
  }
}

/** Cinemáticas del ejemplo: los mismos mapas y personajes que `MapView`, sin jugador. */
export class Cinematics extends CutawayScene {
  constructor() { super('cutaway'); }
  protected override get mapConfig() { return CONFIG; }
  protected override get gameState() { return save; }
  protected override mapEvents(id: number) { return EVENTS[id] ?? []; }
  protected override preloadMap() { /* nada que cargar */ }
  protected override buildMap(id: number) { return drawCodeMap(this, MAPS[id], 'tiles'); }
  protected override charRow(key: string) { return Number(key); }
  protected override isObjectGraphic(key: string) { return MAP_OBJECTS.has(Number(key)); }
  protected override cutaway(_id: string): Cutaway<this> {
    return {
      art: rockArt,
      cues: s => {
        const king = s.actorAt(20, 13);
        return [
          { at: ROCK.crack, run: () => { s.jolt(700, 0.002); s.balloon(king, '?'); } },
          { at: ROCK.burst, run: () => { s.cameras.main.flash(120); s.jolt(500, 0.005); } },
          ...[0.5, 0.85].map(d => ({ at: ROCK.burst + d, run: () => s.hop(king) })),
        ];
      },
    };
  }
}

/**
 * Para probar el ejemplo desde la consola o con Playwright: la partida en curso, las escenas y un combate suelto
 * (`fight('slimes')`, con el mapa en pausa mientras dura).
 */
export const exampleApi = {
  save: () => save, map, ui,
  /** Segundo en que va la cinemática (null si no hay). */
  cutaway: () => (game().scene.getScene('cutaway') as Cinematics).second,
  fight: async (troop: string) => {
    const m = map();
    if (m) m.busy = true;
    try { return await fight(troop, true); } finally { if (m) m.busy = false; }
  },
};
