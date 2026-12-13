// Datos del ejemplo: personajes, enemigos, habilidades, objetos, la curva de niveles, la partida, los dos mapas y sus
// eventos. Todo es información: las escenas (scenes.ts) no saben nada de esta historia.
import type { BattleCatalog } from '../../src/battle/battle';
import type { FoeLog } from '../../src/battle/bestiary';
import { EN_STATUSES, EN_TEXT } from '../../src/battle/rules';
import type { ActorDef, EnemyDef, ItemDef, SkillDef, Stats } from '../../src/battle/types';
import type { Cmd, EventPage, MapEvent } from '../../src/events/dsl';
import { parseCodeMap, type CodeMapSource, type ParsedCodeMap } from '../../src/map/codemap';
import { createProgression } from '../../src/rpg/progress';
import { RpgState } from '../../src/rpg/state';
import { count, finite, int, isRecord, isStringList, oneOf, own, record } from '../../src/save/sanitize';
import { CH, T } from './art';

// ---------- Combate ----------

const stats = (hp: number, mp: number, atk: number, def: number, mag: number, res: number, agi: number): Stats => ({ hp, mp, atk, def, mag, res, agi });

export const SKILLS: Record<string, SkillDef> = {
  attack: { id: 'attack', name: 'Attack', desc: 'A simple hit.', mp: 0, target: 'enemy', effects: [{ e: 'dmg', stat: 'atk', power: 1 }] },
  double_cut: { id: 'double_cut', name: 'Double Cut', desc: 'Two hits.', mp: 4, target: 'enemy', breaks: 1, effects: [{ e: 'dmg', stat: 'atk', power: 0.7, hits: 2 }] },
  fire: { id: 'fire', name: 'Fire', desc: 'Burns one enemy.', mp: 5, target: 'enemy', magic: true, effects: [{ e: 'dmg', stat: 'mag', power: 1.6, element: 'fire' }] },
  heal: { id: 'heal', name: 'Heal', desc: 'Restores HP.', mp: 4, target: 'ally', magic: true, effects: [{ e: 'heal', power: 1.2 }] },
  bite: { id: 'bite', name: 'Bite', desc: '', mp: 0, target: 'enemy', effects: [{ e: 'dmg', stat: 'atk', power: 1.3 }] },
};

const enemy = (e: Partial<EnemyDef> & Pick<EnemyDef, 'id' | 'name'>): EnemyDef => ({ level: 0, mult: {}, actions: [{ skill: 'attack', weight: 1 }], ...e });
export const ENEMIES: Record<string, EnemyDef> = {
  slime: enemy({ id: 'slime', name: 'Slime', weak: ['fire'], drop: { item: 'potion', chance: 0.3 } }),
  slime_king: enemy({ id: 'slime_king', name: 'Slime King', level: 2, boss: true, rank: 'boss', mult: { hp: 1.8, atk: 1.1 }, weak: ['fire'],
    actions: [{ skill: 'attack', weight: 2 }, { skill: 'bite', weight: 1 }],
    phases: [{ below: 0.5, say: 'The Slime King calls his court!', summon: ['slime'] }] }),
};

/** Grupos de enemigos: lo que pelea cada combate. */
export const TROOPS: Record<string, string[]> = { slimes: ['slime', 'slime'], slime: ['slime'], king: ['slime_king'] };

export const ITEMS: Record<string, ItemDef> = {
  potion: { id: 'potion', name: 'Potion', desc: 'Restores 40 HP.', price: 20, kind: 'item', target: 'ally', effects: [{ e: 'heal', flat: 40 }] },
  sword: { id: 'sword', name: 'Wooden Sword', desc: '', price: 50, kind: 'weapon', bonus: { atk: 4 }, users: ['ana'] },
};

const enemyLevel = (lv: number) => stats(30 + lv * 8, 0, 7 + lv * 2, 4 + lv, 5 + lv * 2, 3 + lv, 5 + lv);
export const CATALOG: BattleCatalog = {
  enemies: ENEMIES,
  skills: SKILLS,
  item: id => ITEMS[id],
  enemyStats: (def, level) => {
    const s = enemyLevel(level);
    for (const k of Object.keys(def.mult) as (keyof Stats)[]) s[k] = Math.round(s[k] * (def.mult[k] ?? 1));
    return s;
  },
  enemyExp: (_def, level) => 6 + level * 4,
  enemyGold: (_def, level) => 3 + level * 2,
  // El ejemplo va en inglés: mensajes del combate y estados de fábrica en inglés.
  rules: { text: EN_TEXT },
  statuses: EN_STATUSES,
};

// ---------- Equipo y progreso ----------

export const ACTORS: Record<string, ActorDef> = {
  ana: { id: 'ana', name: 'Ana', role: 'Swordswoman', base: stats(60, 12, 12, 8, 5, 5, 9), growth: stats(9, 2, 3, 2, 1, 1, 1), learn: [[1, 'double_cut']] },
  leo: { id: 'leo', name: 'Leo', role: 'Mage', base: stats(42, 24, 6, 5, 12, 8, 8), growth: stats(6, 4, 1, 1, 3, 2, 1), learn: [[1, 'fire'], [3, 'heal']] },
};

const curve = createProgression({ maxLevel: 20, expToNext: n => 20 + n * 15, bonus: id => ITEMS[id]?.bonus });

const DIRS = ['down', 'left', 'right', 'up'] as const;
const isFoeLog = (v: unknown): v is FoeLog => isRecord(v) && count(v.seen) && count(v.won) && finite(v.lv) && finite(v.hp)
  && Array.isArray(v.maps) && v.maps.every(finite);

/** La partida: interruptores, objetos, oro y equipo vienen del motor; aquí, dónde está el jugador. */
export class Save extends RpgState {
  map = 1;
  x = 4;
  y = 9;
  dir: (typeof DIRS)[number] = 'down';
  /** Bestiario (battle/bestiary): lo visto de cada enemigo y los elementos descubiertos. */
  foes: Record<string, FoeLog> = {};
  bestiary: Record<string, string[]> = {};
  get progression() { return curve; }
  actorDef(id: string) { return own(ACTORS, id); }
  itemDef(id: string) { return ITEMS[id]; }
  get heroName() { return ACTORS.ana.name; }

  toJSON() { return { ...this.partyJSON(), actors: this.actors, map: this.map, x: this.x, y: this.y, dir: this.dir, foes: this.foes, bestiary: this.bestiary }; }
  /** Lee una partida guardada revisando cada valor (save/sanitize): puede venir dañada o editada a mano. */
  static fromJSON(d: unknown): Save {
    const p = new Save(), r = isRecord(d) ? d : {};
    p.readParty(r, id => !!own(ACTORS, id));
    p.readActors(r.actors);
    const map = typeof r.map === 'number' ? own(MAPS, String(r.map)) : undefined;
    if (map) Object.assign(p, { map: r.map, x: int(r.x, 0, map.meta.width - 1, 0), y: int(r.y, 0, map.meta.height - 1, 0) });
    p.dir = oneOf(DIRS, r.dir, p.dir);
    p.foes = record(r.foes, isFoeLog, f => ({ ...f, maps: [...f.maps] }));
    p.bestiary = record(r.bestiary, isStringList, l => [...l]);
    return p;
  }
}

// ---------- Mapas ----------

const legend: CodeMapSource['legend'] = {
  '.': { tiles: T.grass }, ',': { tiles: T.grass2, region: 1 }, '=': { tiles: T.path }, '~': { tiles: T.water, solid: true },
  T: { tiles: T.tree, solid: true }, '*': { tiles: T.flowers }, '#': { tiles: T.wall, solid: true }, '^': { tiles: T.roof, solid: true },
  D: { tiles: T.door }, _: { tiles: T.floor }, B: { tiles: [T.floor, T.bed], solid: true }, M: { tiles: [T.floor, T.table], solid: true, counter: true },
  o: { tiles: T.plate }, ' ': { tiles: -1, solid: true },
};

const SOURCES: Record<number, CodeMapSource> = {
  1: {
    id: 1, name: 'Village', legend,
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
    id: 2, name: 'House', legend,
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

export const MAPS: Record<number, ParsedCodeMap> = Object.fromEntries(Object.values(SOURCES).map(f => [f.id, parseCodeMap(f)]));

// ---------- Eventos ----------

/** Una página: por defecto se activa con el botón y bloquea el paso (una página vacía que ya no debe estorbar va `below`). */
const page = (p: Partial<EventPage> & Pick<EventPage, 'cmds'>): EventPage => ({
  conds: [], graphic: { kind: 'none' }, trigger: 'action', priority: 'same', through: false, move: 'fixed', ...p,
});
const char = (row: number, dir: 'down' | 'left' | 'right' | 'up' = 'down') => ({ kind: 'char' as const, key: String(row), dir });
const say = (text: string, who?: string): Cmd => ({ t: 'say', text, who });

export const EVENTS: Record<number, MapEvent[]> = {
  1: [
    { id: 1, name: 'Elder', x: 8, y: 6, pages: [
      page({ graphic: char(CH.elder), move: 'random', cmds: [
        say('Hello, \\N[1]. Slimes are roaming the tall grass up north.', 'Elder'),
        say('Want some advice?', 'Elder'),
        { t: 'choice', options: ['Yes', 'No'], cancel: 1, branches: [
          [say('\\C[2]Fire\\C[0] hurts them a lot. Leo knows how to use it.', 'Elder'), { t: 'flag', name: 'Advice', v: true }],
          [say('As you wish. Take care.', 'Elder')],
        ] },
      ] }),
      page({ conds: [{ k: 'flag', name: 'KingDefeated', v: true }], graphic: char(CH.elder), cmds: [say('You beat the Slime King! The village is safe.', 'Elder')] }),
    ] },
    { id: 2, name: 'Leo', x: 13, y: 8, pages: [
      page({ graphic: char(CH.leo, 'left'), cmds: [
        say('Going after the Slime King? I\'m coming with you.', 'Leo'),
        { t: 'party', actor: 'leo', add: true },
        say('Leo joins the party.'),
        { t: 'self', key: 'A', v: true },
      ] }),
      page({ conds: [{ k: 'self', key: 'A', v: true }], priority: 'below', cmds: [] }),
    ] },
    { id: 3, name: 'Chest', x: 6, y: 11, pages: [
      page({ graphic: char(CH.chest), cmds: [{ t: 'item', id: 'potion', n: 2 }, say('You find 2 \\C[3]Potions\\C[0].'), { t: 'self', key: 'A', v: true }] }),
      page({ conds: [{ k: 'self', key: 'A', v: true }], graphic: char(CH.chestOpen), cmds: [say('It\'s empty.')] }),
    ] },
    { id: 4, name: 'House entrance', x: 4, y: 4, pages: [page({ trigger: 'touch', priority: 'below', cmds: [{ t: 'transfer', map: 2, x: 4, y: 4, dir: 'up' }] })] },
    { id: 5, name: 'Block', x: 14, y: 6, pages: [page({ graphic: char(CH.block), push: true, cmds: [] })] },
    { id: 6, name: 'Plate', x: 15, y: 7, pages: [page({ priority: 'below', plate: 'Bridge', cmds: [] })] },
    { id: 7, name: 'Rock', x: 20, y: 12, pages: [
      page({ graphic: { kind: 'tile', gid: T.rock + 1 }, cmds: [say('A rock blocks the path. Maybe the stone plate is good for something.')] }),
      page({ conds: [{ k: 'flag', name: 'Bridge', v: true }], priority: 'below', cmds: [] }),
    ] },
    { id: 8, name: 'Slime King', x: 20, y: 13, pages: [
      page({ graphic: char(CH.slime), trigger: 'touch', cmds: [
        say('Blub! Nobody gets past me!', 'Slime King'),
        { t: 'battle', troop: 'king', canEscape: false, canLose: true, win: [{ t: 'flag', name: 'KingDefeated', v: true }, say('The Slime King bounces away.')], lose: [say('Better come back with more experience. There are slimes to train on in the tall grass up north.', 'Elder')] },
      ] }),
      page({ conds: [{ k: 'flag', name: 'KingDefeated', v: true }], priority: 'below', cmds: [] }),
    ] },
    { id: 9, name: 'Sign', x: 11, y: 6, pages: [page({ graphic: char(CH.sign), cmds: [say('"North: tall grass. East: path to the Slime King."<br>{menu} opens the menu.')] })] },
  ],
  2: [
    { id: 1, name: 'Exit', x: 4, y: 5, pages: [page({ trigger: 'touch', priority: 'below', cmds: [{ t: 'transfer', map: 1, x: 4, y: 5, dir: 'down' }] })] },
    { id: 2, name: 'Bed', x: 2, y: 2, pages: [page({ priority: 'below', cmds: [say('You rest for a while. Everyone recovers their HP and MP.'), { t: 'healAll' }, { t: 'save' }] })] },
  ],
};
