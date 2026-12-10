// Datos del ejemplo: personajes, enemigos, habilidades, objetos, la curva de niveles, la partida, los dos mapas y sus
// eventos. Todo es información: las escenas (escenas.ts) no saben nada de esta historia.
import type { BattleCatalog } from '../../src/battle/battle';
import type { FoeLog } from '../../src/battle/bestiary';
import type { ActorDef, EnemyDef, ItemDef, SkillDef, Stats } from '../../src/battle/types';
import type { Cmd, EventPage, MapEvent } from '../../src/events/dsl';
import { parseCodeMap, type CodeMapSource, type ParsedCodeMap } from '../../src/map/codemap';
import { createProgression } from '../../src/rpg/progress';
import { RpgState } from '../../src/rpg/state';
import { PJ, T } from './arte';

// ---------- Combate ----------

const stats = (hp: number, mp: number, atk: number, def: number, mag: number, res: number, agi: number): Stats => ({ hp, mp, atk, def, mag, res, agi });

export const HABILIDADES: Record<string, SkillDef> = {
  attack: { id: 'attack', name: 'Atacar', desc: 'Un golpe simple.', mp: 0, target: 'enemy', effects: [{ e: 'dmg', stat: 'atk', power: 1 }] },
  corte: { id: 'corte', name: 'Corte doble', desc: 'Dos golpes.', mp: 4, target: 'enemy', breaks: 1, effects: [{ e: 'dmg', stat: 'atk', power: 0.7, hits: 2 }] },
  fuego: { id: 'fuego', name: 'Fuego', desc: 'Quema a un enemigo.', mp: 5, target: 'enemy', magic: true, effects: [{ e: 'dmg', stat: 'mag', power: 1.6, element: 'fire' }] },
  cura: { id: 'cura', name: 'Cura', desc: 'Recupera vida.', mp: 4, target: 'ally', magic: true, effects: [{ e: 'heal', power: 1.2 }] },
  mordisco: { id: 'mordisco', name: 'Mordisco', desc: '', mp: 0, target: 'enemy', effects: [{ e: 'dmg', stat: 'atk', power: 1.3 }] },
};

const enemigo = (e: Partial<EnemyDef> & Pick<EnemyDef, 'id' | 'name'>): EnemyDef => ({ level: 0, mult: {}, actions: [{ skill: 'attack', weight: 1 }], ...e });
export const ENEMIGOS: Record<string, EnemyDef> = {
  slime: enemigo({ id: 'slime', name: 'Slime', weak: ['fire'], drop: { item: 'pocion', chance: 0.3 } }),
  slime_rey: enemigo({ id: 'slime_rey', name: 'Rey Slime', level: 2, boss: true, rank: 'boss', mult: { hp: 1.8, atk: 1.1 }, weak: ['fire'],
    actions: [{ skill: 'attack', weight: 2 }, { skill: 'mordisco', weight: 1 }],
    phases: [{ below: 0.5, say: '¡El Rey Slime llama a su corte!', summon: ['slime'] }] }),
};

/** Grupos de enemigos: lo que pelea cada combate. */
export const TROPAS: Record<string, string[]> = { slimes: ['slime', 'slime'], slime: ['slime'], rey: ['slime_rey'] };

export const OBJETOS: Record<string, ItemDef> = {
  pocion: { id: 'pocion', name: 'Poción', desc: 'Recupera 40 de vida.', price: 20, kind: 'item', target: 'ally', effects: [{ e: 'heal', flat: 40 }] },
  espada: { id: 'espada', name: 'Espada de madera', desc: '', price: 50, kind: 'weapon', bonus: { atk: 4 }, users: ['ana'] },
};

const nivelEnemigo = (lv: number) => stats(30 + lv * 8, 0, 7 + lv * 2, 4 + lv, 5 + lv * 2, 3 + lv, 5 + lv);
export const CATALOGO: BattleCatalog = {
  enemies: ENEMIGOS,
  skills: HABILIDADES,
  item: id => OBJETOS[id],
  enemyStats: (def, level) => {
    const s = nivelEnemigo(level);
    for (const k of Object.keys(def.mult) as (keyof Stats)[]) s[k] = Math.round(s[k] * (def.mult[k] ?? 1));
    return s;
  },
  enemyExp: (_def, level) => 6 + level * 4,
  enemyGold: (_def, level) => 3 + level * 2,
};

// ---------- Equipo y progreso ----------

export const ACTORES: Record<string, ActorDef> = {
  ana: { id: 'ana', name: 'Ana', role: 'Espadachina', base: stats(60, 12, 12, 8, 5, 5, 9), growth: stats(9, 2, 3, 2, 1, 1, 1), learn: [[1, 'corte']] },
  leo: { id: 'leo', name: 'Leo', role: 'Mago', base: stats(42, 24, 6, 5, 12, 8, 8), growth: stats(6, 4, 1, 1, 3, 2, 1), learn: [[1, 'fuego'], [3, 'cura']] },
};

const curva = createProgression({ maxLevel: 20, expToNext: n => 20 + n * 15, bonus: id => OBJETOS[id]?.bonus });

/** La partida: interruptores, objetos, oro y equipo vienen del motor; aquí, dónde está el jugador. */
export class Partida extends RpgState {
  map = 1;
  x = 4;
  y = 9;
  dir: 'down' | 'left' | 'right' | 'up' = 'down';
  /** Bestiario (battle/bestiary): lo visto de cada enemigo y los elementos descubiertos. */
  foes: Record<string, FoeLog> = {};
  bestiary: Record<string, string[]> = {};
  get progression() { return curva; }
  actorDef(id: string) { return ACTORES[id]; }
  itemDef(id: string) { return OBJETOS[id]; }
  get heroName() { return ACTORES.ana.name; }

  toJSON() { return { ...this.partyJSON(), actors: this.actors, map: this.map, x: this.x, y: this.y, dir: this.dir, foes: this.foes, bestiary: this.bestiary }; }
  static fromJSON(d: unknown): Partida {
    const p = new Partida(), r = (d ?? {}) as Record<string, unknown>;
    p.readParty(r, id => !!ACTORES[id]);
    for (const id of [...p.party, ...p.reserve]) Object.assign(p.actor(id), (r.actors as Record<string, object> | undefined)?.[id] ?? {});
    if (typeof r.map === 'number' && MAPAS[r.map]) Object.assign(p, { map: r.map, x: Number(r.x) || 0, y: Number(r.y) || 0 });
    // Un ejemplo: se confía en lo guardado (un juego lo revisaría con save/sanitize).
    if (r.foes && typeof r.foes === 'object') p.foes = JSON.parse(JSON.stringify(r.foes));
    if (r.bestiary && typeof r.bestiary === 'object') p.bestiary = JSON.parse(JSON.stringify(r.bestiary));
    return p;
  }
}

// ---------- Mapas ----------

const leyenda: CodeMapSource['legend'] = {
  '.': { tiles: T.pasto }, ',': { tiles: T.pasto2, region: 1 }, '=': { tiles: T.camino }, '~': { tiles: T.agua, solid: true },
  T: { tiles: T.arbol, solid: true }, '*': { tiles: T.flores }, '#': { tiles: T.muro, solid: true }, '^': { tiles: T.techo, solid: true },
  D: { tiles: T.puerta }, _: { tiles: T.piso }, B: { tiles: [T.piso, T.cama], solid: true }, M: { tiles: [T.piso, T.mesa], solid: true, counter: true },
  o: { tiles: T.losa }, ' ': { tiles: -1, solid: true },
};

const FUENTES: Record<number, CodeMapSource> = {
  1: {
    id: 1, name: 'Aldea', legend: leyenda,
    // Región 1 (pasto alto, `,`): combates al azar.
    encounters: [{ troop: 'slime', weight: 2, regions: [1] }, { troop: 'slimes', weight: 1, regions: [1] }], encounterStep: 25,
    rows: [
      'TTTTTTTTTTTTTTTTTTTTTTTT',
      'T......*....,,,,,,,,,,,T',
      'T.^^^^^.....,,,,,,,,,,,T',
      'T.^^^^^..*..,,,,,TT,,,,T',
      'T.##D##.....,,,,,,,,,,,T',
      'T...=.......=========..T',
      'T...=.......=.......=..T',
      'T...=========..o....=..T',
      'T...=.....*.........=..T',
      'T...=....~~~~~......=..T',
      'T...=....~~~~~......=..T',
      'T..*=...............=..T',
      'T...=...............=..T',
      'TTTTTTTTTTTTTTTTTTTT=TTT',
    ],
  },
  2: {
    id: 2, name: 'Casa', legend: leyenda,
    rows: [
      '#########',
      '#_______#',
      '#_B___M_#',
      '#_______#',
      '#_______#',
      '####D####',
    ],
  },
};

export const MAPAS: Record<number, ParsedCodeMap> = Object.fromEntries(Object.values(FUENTES).map(f => [f.id, parseCodeMap(f)]));

// ---------- Eventos ----------

/** Una página: por defecto se activa con el botón y bloquea el paso (una página vacía que ya no debe estorbar va `below`). */
const pagina = (p: Partial<EventPage> & Pick<EventPage, 'cmds'>): EventPage => ({
  conds: [], graphic: { kind: 'none' }, trigger: 'action', priority: 'same', through: false, move: 'fixed', ...p,
});
const pj = (fila: number, dir: 'down' | 'left' | 'right' | 'up' = 'down') => ({ kind: 'char' as const, key: String(fila), dir });
const di = (text: string, who?: string): Cmd => ({ t: 'say', text, who });

export const EVENTOS: Record<number, MapEvent[]> = {
  1: [
    { id: 1, name: 'Anciano', x: 8, y: 6, pages: [
      pagina({ graphic: pj(PJ.anciano), move: 'random', cmds: [
        di('Hola, \\N[1]. Los slimes andan sueltos en el pasto alto del norte.', 'Anciano'),
        di('¿Quieres un consejo?', 'Anciano'),
        { t: 'choice', options: ['Sí', 'No'], cancel: 1, branches: [
          [di('El \\C[2]Fuego\\C[0] les hace mucho daño. Leo lo sabe usar.', 'Anciano'), { t: 'flag', name: 'Consejo', v: true }],
          [di('Como quieras. Cuídate.', 'Anciano')],
        ] },
      ] }),
      pagina({ conds: [{ k: 'flag', name: 'ReyVencido', v: true }], graphic: pj(PJ.anciano), cmds: [di('¡Venciste al Rey Slime! La aldea está a salvo.', 'Anciano')] }),
    ] },
    { id: 2, name: 'Leo', x: 13, y: 8, pages: [
      pagina({ graphic: pj(PJ.leo, 'left'), cmds: [
        di('¿Vas a pelear con el Rey Slime? Voy contigo.', 'Leo'),
        { t: 'party', actor: 'leo', add: true },
        di('Leo se une al equipo.'),
        { t: 'self', key: 'A', v: true },
      ] }),
      pagina({ conds: [{ k: 'self', key: 'A', v: true }], priority: 'below', cmds: [] }),
    ] },
    { id: 3, name: 'Cofre', x: 6, y: 11, pages: [
      pagina({ graphic: pj(PJ.cofre), cmds: [{ t: 'item', id: 'pocion', n: 2 }, di('Encuentras 2 \\C[3]Pociones\\C[0].'), { t: 'self', key: 'A', v: true }] }),
      pagina({ conds: [{ k: 'self', key: 'A', v: true }], graphic: pj(PJ.cofreAbierto), cmds: [di('Está vacío.')] }),
    ] },
    { id: 4, name: 'Entrada de la casa', x: 4, y: 4, pages: [pagina({ trigger: 'touch', priority: 'below', cmds: [{ t: 'transfer', map: 2, x: 4, y: 4, dir: 'up' }] })] },
    { id: 5, name: 'Bloque', x: 14, y: 6, pages: [pagina({ graphic: pj(PJ.bloque), push: true, cmds: [] })] },
    { id: 6, name: 'Losa', x: 15, y: 7, pages: [pagina({ priority: 'below', plate: 'Puente', cmds: [] })] },
    { id: 7, name: 'Roca', x: 20, y: 12, pages: [
      pagina({ graphic: { kind: 'tile', gid: T.roca + 1 }, cmds: [di('Una roca tapa el camino. Quizás la losa de piedra sirva de algo.')] }),
      pagina({ conds: [{ k: 'flag', name: 'Puente', v: true }], priority: 'below', cmds: [] }),
    ] },
    { id: 8, name: 'Rey Slime', x: 20, y: 13, pages: [
      pagina({ graphic: pj(PJ.slime), trigger: 'touch', cmds: [
        di('¡Bluub! ¡Nadie pasa por mi camino!', 'Rey Slime'),
        { t: 'battle', troop: 'rey', canEscape: false, canLose: true, win: [{ t: 'flag', name: 'ReyVencido', v: true }, di('El Rey Slime huye rebotando.')], lose: [di('Mejor volver con más experiencia. En el pasto alto del norte hay slimes para entrenar.', 'Anciano')] },
      ] }),
      pagina({ conds: [{ k: 'flag', name: 'ReyVencido', v: true }], priority: 'below', cmds: [] }),
    ] },
    { id: 9, name: 'Cartel', x: 11, y: 6, pages: [pagina({ graphic: pj(PJ.cartel), cmds: [di('«Norte: pasto alto. Este: camino al Rey Slime.»<br>{menu} abre el menú.')] })] },
  ],
  2: [
    { id: 1, name: 'Salida', x: 4, y: 5, pages: [pagina({ trigger: 'touch', priority: 'below', cmds: [{ t: 'transfer', map: 1, x: 4, y: 5, dir: 'down' }] })] },
    { id: 2, name: 'Cama', x: 2, y: 2, pages: [pagina({ priority: 'below', cmds: [di('Descansas un rato. Todos recuperan su vida y su magia.'), { t: 'healAll' }, { t: 'save' }] })] },
  ],
};
