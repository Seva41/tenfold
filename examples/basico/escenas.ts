// Las escenas del ejemplo, sobre las escenas base del motor: el mapa (GridMapScene) con mapas escritos en el código, la
// interfaz (UiScene) y el puente entre los eventos y las escenas (createHost). El combate usa la interfaz con menús.
import Phaser from 'phaser';
import { Battle, makeEnemy, runBattle, seeded, setBattleCatalog } from '../../src/battle/battle';
import type { Cmd, Dir, MapMeta } from '../../src/events/dsl';
import { run, type BattleResult } from '../../src/events/interp';
import { DEFAULT_LAYOUT } from '../../src/map/actor';
import { drawCodeMap } from '../../src/map/codemap';
import { createSaveSlots } from '../../src/save/slots';
import { createHost } from '../../src/scenes/host';
import { DEFAULT_MAP_CONFIG, GridMapScene, type MapEntry, type MapSceneConfig } from '../../src/scenes/map';
import { UiScene } from '../../src/scenes/ui';
import { menuBattleIO } from '../../src/ui/battle';
import { crearArte, PJ } from './arte';
import { ACTORES, CATALOGO, EVENTOS, HABILIDADES, MAPAS, OBJETOS, Partida, TROPAS } from './datos';

setBattleCatalog(CATALOGO);

let partida = new Partida();
const ranuras = createSaveSlots<ReturnType<Partida['toJSON']>>({ prefix: 'tenfold-ejemplo.', slots: [1] });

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

/** Un combate con la interfaz de menús del motor: experiencia, oro y botín al ganar. */
async function pelear(tropa: string, canEscape: boolean, _canLose = true): Promise<BattleResult> {
  const ui = interfaz(), io = menuBattleIO(ui.kit);
  const ids = TROPAS[tropa];
  const enemigos = ids.map((id, i) => makeEnemy(id, 1, i, ids.length > 1 ? ` ${'ABC'[i]}` : ''));
  const combate = new Battle({ party: partida.combatants(id => ACTORES[id].name), enemies: enemigos, rng: seeded(Math.floor(azar() * 1e9)), items: partida.items, canEscape });
  const r = await runBattle(combate, io);
  io.close();
  for (const [id, n] of Object.entries(partida.items)) if (n <= 0) delete partida.items[id];
  if (r === 'win') {
    const v = partida.applyVictory(combate);
    const lineas = [`¡Victoria! ${v.exp} de experiencia y ${v.gold} de oro.`];
    for (const d of v.drops) lineas.push(`Consiguen: ${OBJETOS[d].name}.`);
    for (const u of v.levelUps) lineas.push(`${ACTORES[u.id].name} sube al nivel ${u.level}.` + u.learned.map(s => ` Aprende ${HABILIDADES[s].name}.`).join(''));
    await ui.say({ text: lineas.join('<br>') });
  } else if (r === 'lose') {
    partida.healAll();
    await ui.say({ text: 'El equipo cae... y despierta en la aldea.', pos: 'middle', dim: true });
  } else partida.syncFrom(combate);
  return r;
}

// ---------- Escenas ----------

/** Crea el arte y abre la interfaz; la interfaz pregunta si se continúa la partida guardada. */
export class Arranque extends Phaser.Scene {
  constructor() { super('arranque'); }
  create() {
    crearArte(this);
    this.scene.launch('interfaz');
  }
}

export class Interfaz extends UiScene {
  constructor() { super('interfaz', { theme: { size: 22, lineH: 30 }, hero: () => partida.heroName }); }

  override create() {
    super.create();
    void this.empezar();
  }

  private async empezar() {
    const guardada = ranuras.read(1);
    if (guardada && await this.confirm('Hay una partida guardada. ¿Continuarla?', 'Continuar', 'Empezar de nuevo')) partida = Partida.fromJSON(guardada.data);
    else { partida = new Partida(); partida.join('ana'); }
    this.scene.launch('mapa', { map: partida.map, x: partida.x, y: partida.y, dir: partida.dir } satisfies MapEntry);
    this.scene.bringToTop();
    if (!guardada) await this.say({ text: '{move} para caminar, {ok} para hablar y examinar, {menu} para el menú.', pos: 'middle' });
  }

  /** Menú del mapa: estado del equipo, objetos y guardar. */
  async menu() {
    for (;;) {
      const i = await this.list(['Estado', 'Objetos', 'Guardar', 'Cerrar'], { x: 40, bottom: 220, width: 220, cancel: 3 });
      if (i === 0) {
        const lineas = partida.party.map(id => {
          const st = partida.actor(id), s = partida.stats(id);
          return `${ACTORES[id].name}  Nv.${st.level}  Vida ${st.hp}/${s.hp}  Magia ${st.mp}/${s.mp}`;
        });
        await this.say({ text: [...lineas, `Oro: ${partida.gold}`].join('<br>') });
      } else if (i === 1) await this.objetos();
      else if (i === 2) await host.save();
      else return;
    }
  }

  private async objetos() {
    const bolsa = Object.entries(partida.items).filter(([, n]) => n > 0);
    if (!bolsa.length) { await this.toast('No hay objetos'); return; }
    const i = await this.list(bolsa.map(([id, n]) => `${OBJETOS[id].name}  x${n}`), { x: 40, bottom: 220, width: 320, allowCancel: true });
    if (i < 0) return;
    const def = OBJETOS[bolsa[i][0]], heal = def.effects?.find(e => e.e === 'heal');
    if (!heal) { await this.toast(def.desc || def.name); return; }
    const j = await this.list(partida.party.map(id => ACTORES[id].name), { x: 380, bottom: 220, width: 220, allowCancel: true });
    if (j < 0) return;
    const id = partida.party[j], st = partida.actor(id);
    st.hp = Math.min(partida.stats(id).hp, st.hp + (heal.flat ?? 0));
    partida.addItem(def.id, -1);
    await this.toast(`${ACTORES[id].name} recupera vida`);
  }
}

const LAYOUT = { ...DEFAULT_LAYOUT, lift: 0, frameDy: 0, shadowDy: 7 };
const CONFIG: MapSceneConfig = { ...DEFAULT_MAP_CONFIG, chars: 'chars', shadow: 'sombra', layout: LAYOUT, tileset: { name: 'tiles', key: 'tiles' } };
const OBJETOS_DEL_MAPA = new Set<number>([PJ.cofre, PJ.cofreAbierto, PJ.bloque, PJ.cartel]);

export class Mapa extends GridMapScene {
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
  protected override savePosition(x: number, y: number, dir: Dir) { Object.assign(partida, { x, y, dir }); }
  protected override onMenu() { return interfaz().menu(); }
  protected override async startEncounter(tropa: string) {
    this.cameras.main.flash(200);
    await pelear(tropa, true);
  }
}

/** Para probar el ejemplo desde la consola o con Playwright: la partida en curso y las escenas. */
export const depurar = { partida: () => partida, mapa, interfaz };
