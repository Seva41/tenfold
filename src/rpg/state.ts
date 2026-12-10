// Estado de partida base. `PartyState`: interruptores, variables, oro, objetos y equipo (activo y reserva), todo lo que
// el intérprete de eventos necesita. `RpgState` le suma el progreso de cada integrante (nivel, experiencia, equipo
// puesto) y lo que se hace con él: armar el equipo para un combate, guardar cómo terminó, repartir la experiencia,
// curar, equipar. Un juego extiende una de las dos con lo suyo. Sin Phaser.
import type { Battle, Combatant } from '../battle/battle';
import type { ActorDef, ItemDef, Stats } from '../battle/types';
import type { Cond } from '../events/dsl';
import { checkCond, type EventState } from '../events/interp';
import { count, finite, isPrimitive, isRecord, record } from '../save/sanitize';
import type { ActorProgress, EquipSlot, Progression } from './progress';

/** Lo que `PartyState` guarda. */
export interface PartySave {
  flags: Record<string, boolean>;
  vars: Record<string, number>;
  self: Record<string, boolean>;
  party: string[];
  reserve: string[];
  gold: number;
  items: Record<string, number>;
}

export class PartyState implements EventState {
  flags: Record<string, boolean> = {};
  vars: Record<string, number> = {};
  self: Record<string, boolean> = {};
  /** Equipo activo, en orden; los demás reclutados esperan en `reserve`. */
  party: string[] = [];
  reserve: string[] = [];
  gold = 0;
  items: Record<string, number> = {};

  /** Integrantes que pelean a la vez (al unirse, el que no cabe va a la reserva). */
  get maxActive() { return 4; }

  check(c: Cond, map: number, event: number): boolean { return checkCond(c, this, map, event); }
  /** Valor de una variable. Un juego lo cambia para calcular algunas en vez de guardarlas. */
  varValue(name: string): number { return this.vars[name] ?? 0; }
  count(id: string) { return this.items[id] ?? 0; }
  addItem(id: string, n: number) {
    const v = Math.max(0, this.count(id) + n);
    if (v) this.items[id] = v; else delete this.items[id];
  }
  addGold(n: number) { this.gold = Math.max(0, this.gold + n); }
  /** Reclutado, esté en el equipo activo o en la reserva. */
  hasActor(id: string) { return this.party.includes(id) || this.reserve.includes(id); }
  join(id: string) {
    if (this.party.includes(id)) return;
    this.reserve = this.reserve.filter(a => a !== id);
    if (this.party.length < this.maxActive) this.party.push(id); else this.reserve.push(id);
  }
  leave(id: string) {
    this.party = this.party.filter(a => a !== id);
    this.reserve = this.reserve.filter(a => a !== id);
  }
  /** Cambia un integrante activo por uno de la reserva. */
  swap(out: string, inn: string): boolean {
    const i = this.party.indexOf(out), j = this.reserve.indexOf(inn);
    if (i < 0 || j < 0) return false;
    this.party[i] = inn; this.reserve[j] = out;
    return true;
  }

  /** Copia de lo que guarda `PartyState` (para el `toJSON` del juego). */
  partyJSON(): PartySave {
    return {
      flags: { ...this.flags }, vars: { ...this.vars }, self: { ...this.self },
      party: [...this.party], reserve: [...this.reserve], gold: this.gold, items: { ...this.items },
    };
  }

  /**
   * Lee lo que guarda `PartyState` de una partida guardada, revisando cada valor (sanitize.ts). `known` dice qué
   * integrantes existen: los demás se descartan. No lanza errores: el juego decide qué hacer si `party` queda vacío.
   */
  readParty(d: unknown, known: (id: string) => boolean = () => true) {
    const v = isRecord(d) ? d : {};
    const members = (l: unknown) => [...new Set(Array.isArray(l) ? l.filter((id): id is string => typeof id === 'string' && known(id)) : [])];
    this.party = members(v.party);
    this.reserve = members(v.reserve).filter(id => !this.party.includes(id));
    this.flags = record(v.flags, isPrimitive, Boolean);
    this.vars = record(v.vars, finite);
    this.self = record(v.self, isPrimitive, Boolean);
    this.items = record(v.items, count);
    this.gold = finite(v.gold) ? Math.max(0, Math.floor(v.gold)) : 0;
  }
}

export interface LevelUp { id: string; level: number; learned: string[] }
export interface Victory { exp: number; gold: number; drops: string[]; levelUps: LevelUp[] }

export abstract class RpgState<S extends string = EquipSlot> extends PartyState {
  /** Progreso de cada integrante reclutado alguna vez. */
  actors: Record<string, ActorProgress<S>> = {};

  /** Curva de experiencia, estadísticas y equipo del juego (`createProgression`). */
  abstract get progression(): Progression<S>;
  /** Datos de un integrante (undefined si no existe). */
  abstract actorDef(id: string): ActorDef | undefined;
  /** Datos de un objeto. */
  abstract itemDef(id: string): ItemDef;

  private defOf(id: string): ActorDef {
    const def = this.actorDef(id);
    if (!def) throw new Error(`Integrante desconocido: ${id}`);
    return def;
  }

  /** Progreso de un integrante; si todavía no existe, lo crea al nivel promedio del grupo. */
  actor(id: string): ActorProgress<S> {
    if (!this.actors[id]) {
      const levels = [...this.party, ...this.reserve].map(a => this.actors[a]?.level).filter((l): l is number => !!l);
      const level = levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 1;
      this.actors[id] = this.progression.newActor(this.defOf(id), level);
    }
    return this.actors[id];
  }

  /** Estadísticas de un integrante con lo que lleva puesto. */
  stats(id: string): Stats { return this.progression.statsOf(this.defOf(id), this.actor(id)); }

  override join(id: string) {
    const isNew = !this.hasActor(id);
    this.actor(id);
    if (isNew) this.onJoin(id);
    super.join(id);
  }
  /**
   * Se llama cuando se une alguien que no estaba en el grupo (ni activo ni en reserva), antes de ubicarlo: por ejemplo,
   * para darle su equipo inicial si no trae nada puesto.
   */
  protected onJoin(_id: string): void { /* nada por defecto */ }

  /** Recupera la vida y la magia de todo el grupo (activos y reserva). */
  healAll() {
    for (const id of [...this.party, ...this.reserve]) {
      const st = this.actor(id), s = this.stats(id);
      st.hp = s.hp; st.mp = s.mp;
    }
  }

  /** Combatientes del equipo activo (u otros, `ids`), con `name` para el nombre que se muestra. */
  combatants(name: (id: string) => string, ids: string[] = this.party): Combatant[] {
    const p = this.progression;
    return ids.map((id, i) => {
      const def = this.defOf(id), st = this.actor(id), stats = p.statsOf(def, st);
      return {
        key: `p${i}`, id, name: name(id), side: 'party' as const, level: p.combatLevel(st.level), stats,
        hp: Math.min(st.hp, stats.hp), mp: Math.min(st.mp, stats.mp),
        skills: p.knownSkills(def, st.level), statuses: [], buffs: [], guard: false, taunt: 0, attackElement: def.attackElement,
      };
    });
  }

  /** Guarda la vida y la magia con que terminó un combate (quien cayó queda con 1 de vida). */
  syncFrom(battle: Battle) {
    for (const c of [...battle.party, ...battle.out]) {
      const st = this.actor(c.id);
      st.hp = Math.max(1, c.hp);
      st.mp = c.mp;
    }
  }

  /**
   * Guarda un combate ganado: vida y magia, experiencia (para todo el grupo, también la reserva), oro y botín.
   * `expScale(nivel, nivelEnemigos)` ajusta la experiencia de cada uno (el nivel de los enemigos es el promedio de los
   * que no llegaron como refuerzo).
   */
  applyVictory(battle: Battle, opts: { expScale?: (level: number, enemyLevel: number) => number } = {}): Victory {
    const { exp, gold, drops } = battle.rewards();
    this.syncFrom(battle);
    const own = battle.enemies.filter(e => !e.summoned), foes = own.length ? own : battle.enemies;
    const enemyLevel = Math.round(foes.reduce((a, e) => a + e.level, 0) / Math.max(1, foes.length));
    const levelUps: LevelUp[] = [];
    for (const id of [...this.party, ...this.reserve]) {
      const st = this.actor(id);
      const r = this.progression.gainExp(this.defOf(id), st, Math.round(exp * (opts.expScale?.(st.level, enemyLevel) ?? 1)));
      if (r.levels) levelUps.push({ id, level: st.level, learned: r.learned });
    }
    this.addGold(gold);
    for (const d of drops) this.addItem(d, 1);
    return { exp, gold, drops, levelUps };
  }

  /** Objetos del inventario que el integrante puede ponerse en ese espacio (`ItemDef.kind` igual al espacio). */
  equippable(actorId: string, slot: S): string[] {
    return Object.keys(this.items).filter(id => {
      const d = this.itemDef(id);
      return d.kind === slot && (!d.users || d.users.includes(actorId));
    });
  }

  /** Pone un objeto (o nada) en un espacio; lo que estaba puesto vuelve al inventario. */
  equip(actorId: string, slot: S, itemId: string | null): boolean {
    if (itemId && !this.equippable(actorId, slot).includes(itemId)) return false;
    const st = this.actor(actorId) as Record<string, unknown> & ActorProgress<S>;
    const cur = st[slot] as string | undefined;
    if (cur) this.addItem(cur, 1);
    if (itemId) { this.addItem(itemId, -1); (st as Record<string, unknown>)[slot] = itemId; } else delete (st as Record<string, unknown>)[slot];
    const max = this.stats(actorId);
    st.hp = Math.min(st.hp, max.hp); st.mp = Math.min(st.mp, max.mp);
    return true;
  }
}
