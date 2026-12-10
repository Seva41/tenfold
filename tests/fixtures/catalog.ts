// Un catálogo mínimo para probar el combate: pocos enemigos, habilidades y objetos, con estadísticas simples.
import type { BattleCatalog, Combatant } from '../../src/battle/battle';
import type { EnemyDef, ItemDef, SkillDef, Stats } from '../../src/battle/types';

const skill = (s: Partial<SkillDef> & Pick<SkillDef, 'id' | 'target' | 'effects'>): SkillDef => ({ name: s.id, desc: '', mp: 0, ...s });

export const SKILLS: Record<string, SkillDef> = Object.fromEntries([
  skill({ id: 'attack', target: 'enemy', effects: [{ e: 'dmg', stat: 'atk', power: 1 }] }),
  skill({ id: 'fuego', target: 'enemy', mp: 4, magic: true, effects: [{ e: 'dmg', stat: 'mag', power: 1.5, element: 'fire' }] }),
  skill({ id: 'golpe_fuerte', target: 'enemy', breaks: 2, effects: [{ e: 'dmg', stat: 'atk', power: 1.2 }] }),
  skill({ id: 'dormir', target: 'enemy', effects: [{ e: 'status', id: 'sleep', chance: 1, turns: 3 }] }),
  skill({ id: 'aturdir', target: 'enemy', effects: [{ e: 'status', id: 'stun', chance: 1, turns: 1 }] }),
  skill({ id: 'envenenar', target: 'enemy', effects: [{ e: 'status', id: 'poison', chance: 1, turns: 3 }] }),
  skill({ id: 'grito', target: 'self', effects: [{ e: 'buff', stat: 'atk', mult: 1.3, turns: 3 }] }),
  skill({ id: 'robar', target: 'enemy', effects: [{ e: 'steal' }] }),
  skill({ id: 'cargado', target: 'enemies', charge: true, effects: [{ e: 'dmg', stat: 'atk', power: 3 }] }),
  skill({ id: 'llamar', target: 'self', effects: [{ e: 'summon', ids: ['slime'] }] }),
].map(s => [s.id, s]));

const enemy = (e: Partial<EnemyDef> & Pick<EnemyDef, 'id'>): EnemyDef => ({ name: e.id, level: 0, mult: {}, actions: [{ skill: 'attack', weight: 1 }], ...e });

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries([
  enemy({ id: 'slime', weak: ['fire'], drop: { item: 'pocion', chance: 0.5 } }),
  enemy({ id: 'golem', resist: ['fire'], mult: { hp: 3 } }),
  enemy({ id: 'jefe', level: 10, boss: true, rank: 'boss', mult: { hp: 5 }, weak: ['fire'],
    phases: [{ below: 0.5, say: '¡Se enoja!', summon: ['slime'], buffs: [{ stat: 'atk', mult: 1.2 }] }] }),
  enemy({ id: 'cargador', actions: [{ skill: 'cargado', weight: 1, charge: true }] }),
].map(e => [e.id, e]));

export const ITEMS: Record<string, ItemDef> = {
  pocion: { id: 'pocion', name: 'Poción', desc: '', price: 10, kind: 'item', target: 'ally', effects: [{ e: 'heal', flat: 50 }] },
  pluma: { id: 'pluma', name: 'Pluma', desc: '', price: 10, kind: 'item', target: 'fallen', effects: [{ e: 'revive', pct: 0.5 }] },
};

const statsAt = (level: number, m: Partial<Stats> = {}): Stats => {
  const s: Stats = { hp: 40 + level * 10, mp: 0, atk: 8 + level * 2, def: 5 + level, mag: 6 + level * 2, res: 4 + level, agi: 6 + level };
  for (const k of Object.keys(m) as (keyof Stats)[]) s[k] = Math.round(s[k] * (m[k] ?? 1));
  return s;
};

export const CATALOG: BattleCatalog = {
  enemies: ENEMIES,
  skills: SKILLS,
  item: id => ITEMS[id],
  enemyStats: (def, level) => statsAt(level, def.mult),
  enemyExp: (_def, level) => 5 * level,
  enemyGold: (_def, level) => 3 * level,
};

/** Un integrante del equipo con estadísticas parejas. */
export function hero(over: Partial<Combatant> = {}): Combatant {
  const stats: Stats = { hp: 100, mp: 30, atk: 20, def: 10, mag: 18, res: 8, agi: 12 };
  return {
    key: 'p0', id: 'heroe', name: 'Héroe', side: 'party', level: 5, stats, hp: stats.hp, mp: stats.mp,
    skills: ['attack', 'fuego'], statuses: [], buffs: [], guard: false, taunt: 0, ...over,
  };
}
