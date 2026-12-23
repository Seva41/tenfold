// Progreso de los integrantes: nivel, experiencia, estadísticas con el equipo puesto y habilidades aprendidas. La curva
// de experiencia y la fórmula de las estadísticas son de cada juego (`createProgression`). Sin Phaser.
import type { ActorDef, Stats, StatKey } from '../battle/types';

/** Espacios de equipo de fábrica. Un juego puede usar otros (`ProgressionConfig.slots`). */
export type EquipSlot = 'weapon' | 'armor' | 'accessory';
export const EQUIP_SLOTS: readonly EquipSlot[] = ['weapon', 'armor', 'accessory'];

/** Progreso guardado de un integrante: nivel, experiencia hacia el siguiente, vida y magia actuales y lo que lleva puesto. */
export type ActorProgress<S extends string = EquipSlot> = {
  level: number; exp: number; hp: number; mp: number;
  /** Habilidades aprendidas al subir de nivel que el jugador todavía no ve (`RpgState.seeSkills` las da por vistas). */
  fresh?: string[];
} & { [K in S]?: string };

export const STAT_KEYS: readonly StatKey[] = ['hp', 'mp', 'atk', 'def', 'mag', 'res', 'agi'];

export interface ProgressionConfig<S extends string = EquipSlot> {
  maxLevel: number;
  /** Experiencia para pasar de `level` al siguiente. */
  expToNext(level: number): number;
  /** Bonificación de un objeto que se lleva puesto (por lo general, `item(id).bonus`). */
  bonus(itemId: string): Partial<Stats> | undefined;
  /** Estadísticas propias a un nivel, sin equipo. Por defecto, `round(base + growth × (nivel − 1))`. */
  statsAt?(def: ActorDef, level: number): Stats;
  /** Nivel en que se aprende una entrada de `ActorDef.learn` (por si el juego las escribe en otra escala). */
  learnLevel?(lv: number): number;
  /** Nivel con que el integrante entra al combate (por si el combate usa otra escala). */
  combatLevel?(level: number): number;
  /** Espacios de equipo, en orden. Por defecto arma, armadura y accesorio. */
  slots?: readonly S[];
}

export interface Progression<S extends string = EquipSlot> {
  readonly maxLevel: number;
  readonly slots: readonly S[];
  expToNext(level: number): number;
  /** Estadísticas con el equipo puesto (`st`: el nivel y lo que lleva en cada espacio). */
  statsOf(def: ActorDef, st: { level: number }): Stats;
  /** Un integrante nuevo a ese nivel, con la vida y la magia llenas. */
  newActor(def: ActorDef, level: number): ActorProgress<S>;
  /** Suma experiencia y sube de nivel las veces que haga falta; al subir se recupera lo ganado en vida y magia. */
  gainExp(def: ActorDef, st: ActorProgress<S>, amount: number): { levels: number; learned: string[] };
  /** Habilidades que sabe a ese nivel. */
  knownSkills(def: ActorDef, level: number): string[];
  learnLevel(lv: number): number;
  combatLevel(level: number): number;
}

export function createProgression<S extends string = EquipSlot>(cfg: ProgressionConfig<S>): Progression<S> {
  const slots = (cfg.slots ?? EQUIP_SLOTS) as readonly S[];
  const learnLevel = cfg.learnLevel ?? (lv => lv);
  const statsAt = cfg.statsAt ?? ((def: ActorDef, level: number) => {
    const out = {} as Stats;
    for (const k of STAT_KEYS) out[k] = Math.round(def.base[k] + def.growth[k] * (level - 1));
    return out;
  });
  const statsOf = (def: ActorDef, st: { level: number }): Stats => {
    const out = { ...statsAt(def, st.level) };
    for (const slot of slots) {
      const id = (st as Record<string, unknown>)[slot];
      if (typeof id !== 'string' || !id) continue;
      const bonus = cfg.bonus(id) ?? {};
      for (const k of STAT_KEYS) out[k] += bonus[k] ?? 0;
    }
    return out;
  };
  return {
    maxLevel: cfg.maxLevel,
    slots,
    expToNext: cfg.expToNext,
    statsOf,
    newActor(def, level) {
      const st = { level, exp: 0, hp: 0, mp: 0 } as ActorProgress<S>;
      const s = statsOf(def, st);
      st.hp = s.hp; st.mp = s.mp;
      return st;
    },
    gainExp(def, st, amount) {
      let levels = 0;
      const learned: string[] = [];
      st.exp += amount;
      while (st.level < cfg.maxLevel && st.exp >= cfg.expToNext(st.level)) {
        const before = statsOf(def, st);
        st.exp -= cfg.expToNext(st.level);
        st.level++;
        levels++;
        const after = statsOf(def, st);
        st.hp += after.hp - before.hp;
        st.mp += after.mp - before.mp;
        learned.push(...def.learn.filter(([lv]) => learnLevel(lv) === st.level).map(([, s]) => s));
      }
      if (st.level >= cfg.maxLevel) st.exp = 0;
      if (learned.length) (st as { fresh?: string[] }).fresh = [...new Set([...(st.fresh ?? []), ...learned])];
      return { levels, learned };
    },
    knownSkills: (def, level) => def.learn.filter(([lv]) => learnLevel(lv) <= level).map(([, s]) => s),
    learnLevel,
    combatLevel: cfg.combatLevel ?? (l => l),
  };
}
