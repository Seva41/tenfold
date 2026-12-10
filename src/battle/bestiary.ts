// Bestiario: lo que el grupo sabe de cada enemigo por haberlo enfrentado. Los combates anotan quién apareció, quién
// cayó, dónde y con qué nivel (`record`); las debilidades y resistencias descubiertas son las que el combate ya anota
// en `Battle.known` (el mismo objeto que guarda la partida). De eso sale cuánto se sabe de cada uno (`knowledge`) y el
// porcentaje completado (`completion`). Sin Phaser: lo usan la interfaz, las pruebas y las herramientas.
import { battleCatalog, makeEnemy, type Battle, type BattleCatalog } from './battle';
import type { Element, EnemyDef } from './types';

/** Lo que se sabe de un enemigo por haberlo enfrentado. */
export interface FoeLog {
  /** Veces que apareció en un combate. */
  seen: number;
  /** Veces que cayó. */
  won: number;
  /** Mapas donde se lo enfrentó. */
  maps: number[];
  /** Nivel (en la escala que se muestra) y vida más altos con que se lo vio. */
  lv: number;
  hp: number;
}

/** Lo que el bestiario lee y escribe de la partida. */
export interface BestiaryState {
  /** Registro por enemigo. */
  foes: Record<string, FoeLog>;
  /** Elementos descubiertos por enemigo (el `known` del combate). */
  bestiary: Record<string, string[]>;
}

/** Lo que se sabe de un enemigo ya visto. */
export interface FoeKnowledge {
  def: EnemyDef;
  log: FoeLog;
  weak: Element[];
  resist: Element[];
  /** Elementos que faltan por descubrir. */
  missing: number;
  /** Qué parte de lo que se puede saber de él ya se sabe (0 a 1). */
  done: number;
}

export interface BestiaryConfig {
  /** Catálogo de enemigos y habilidades (por defecto, el de `setBattleCatalog`). */
  catalog?: () => BattleCatalog;
  /** Enemigos que no cuentan (los que nunca aparecen). */
  exclude?: readonly string[];
  /**
   * Grupos de enemigos que pueden salir más de una vez. Los que no están en ninguno y los jefes se pelean una sola vez:
   * al vencerlos quedan completos aunque no se haya descubierto todo, porque no hay otra oportunidad.
   */
  troops?: Record<string, { members: readonly string[] }>;
  /** Nivel que se muestra (por si el juego lleva otra escala). */
  shownLevel?: (level: number) => number;
  /** Peso de haberlo visto, vencido y descubierto sus elementos (suman 1). */
  weights?: { seen: number; won: number; elements: number };
}

export interface Bestiary {
  /** Los enemigos que cuentan, en el orden del catálogo. */
  entries(): EnemyDef[];
  /** Los que se pelean una sola vez. */
  onceOnly(): Set<string>;
  /** Refuerzos que llama un enemigo (por fase o con una habilidad). */
  summonsOf(def: EnemyDef): string[];
  /** Elementos a los que es débil o resistente, contando sus fases (uno que es ambas cosas cuenta como debilidad). */
  elementsOf(def: EnemyDef): { weak: Element[]; resist: Element[] };
  /**
   * Anota un combate: todos los que aparecieron (también los refuerzos) y los que cayeron. Si se ganó, los que se
   * pelean una sola vez quedan completos, y también los refuerzos que solo llegan con ellos aunque no alcanzaran a
   * aparecer (si no, el bestiario no se podría completar).
   */
  record(state: BestiaryState, battle: Battle, map: number, won?: boolean): void;
  /** Lo que se sabe de un enemigo; null si nunca se lo vio. */
  knowledge(state: BestiaryState, def: EnemyDef): FoeKnowledge | null;
  /** Avance: vistos, completos y el porcentaje (entero; 100 solo con todo completo). */
  completion(state: BestiaryState): { seen: number; complete: number; total: number; pct: number };
  /** Dónde aparece cada enemigo: los grupos que se pelean en cada mapa, más los refuerzos en los mapas de quien los llama. */
  whereFoesAppear(fights: Iterable<[troop: string, map: number]>): Map<string, Set<number>>;
  /** Lo completa entero (para depurar): cada uno visto y vencido donde aparece, al nivel de `zoneLevel` del mapa. */
  complete(state: BestiaryState, where: Map<string, Set<number>>, zoneLevel: (map: number) => number): void;
}

const newLog = (): FoeLog => ({ seen: 0, won: 0, maps: [], lv: 0, hp: 0 });

export function createBestiary(cfg: BestiaryConfig = {}): Bestiary {
  const catalog = cfg.catalog ?? battleCatalog;
  const exclude = new Set(cfg.exclude ?? []);
  const shown = cfg.shownLevel ?? (l => l);
  const w = cfg.weights ?? { seen: 0.4, won: 0.3, elements: 0.3 };
  let once: Set<string> | null = null;

  const entries = () => Object.values(catalog().enemies).filter(e => !exclude.has(e.id));
  const onceOnly = () => {
    if (once) return once;
    const inTroops = new Set(Object.values(cfg.troops ?? {}).flatMap(t => t.members));
    return (once = new Set(entries().filter(d => d.boss || !inTroops.has(d.id)).map(d => d.id)));
  };

  const summonsOf = (def: EnemyDef) => {
    const skills = catalog().skills, calls = new Set<string>();
    for (const p of def.phases ?? []) p.summon?.forEach(x => calls.add(x));
    for (const a of [...def.actions, ...(def.phases ?? []).flatMap(p => p.actions ?? [])])
      for (const fx of skills[a.skill]?.effects ?? []) if (fx.e === 'summon') fx.ids.forEach(x => calls.add(x));
    return [...calls];
  };

  const elementsOf = (def: EnemyDef) => {
    const weak = new Set<Element>(def.weak ?? []), resist = new Set<Element>(def.resist ?? []);
    for (const p of def.phases ?? []) { p.weak?.forEach(el => weak.add(el)); p.resist?.forEach(el => resist.add(el)); }
    for (const el of weak) resist.delete(el);
    return { weak: [...weak], resist: [...resist] };
  };

  const revealAll = (state: BestiaryState, def: EnemyDef) => {
    const { weak, resist } = elementsOf(def), known = (state.bestiary[def.id] ??= []);
    for (const el of [...weak, ...resist]) if (!known.includes(el)) known.push(el);
  };

  const completeOnceOnly = (state: BestiaryState, battle: Battle, map: number) => {
    const sealed = onceOnly();
    for (const e of battle.enemies) {
      if (!e.enemy || !sealed.has(e.id)) continue;
      revealAll(state, e.enemy);
      for (const id of summonsOf(e.enemy)) {
        if (!sealed.has(id) || battle.enemies.some(o => o.id === id)) continue;
        // El refuerzo que no alcanzó a llegar: con el nivel y la vida con que lo habría llamado (Battle.summon).
        const c = makeEnemy(id, Math.max(battle.zoneLevel, e.level - 3), 0, '', 0, { catalog: battle.catalog }), log = (state.foes[id] ??= newLog());
        log.seen = Math.max(1, log.seen); log.won = Math.max(1, log.won);
        if (map && !log.maps.includes(map)) log.maps.push(map);
        log.lv = Math.max(log.lv, shown(c.level));
        log.hp = Math.max(log.hp, Math.max(1, Math.round(c.stats.hp * battle.sizeFactor)));
        revealAll(state, battle.catalog.enemies[id]);
      }
    }
  };

  const knowledge = (state: BestiaryState, def: EnemyDef): FoeKnowledge | null => {
    const log = state.foes[def.id];
    if (!log?.seen) return null;
    // Uno que se pelea una sola vez y ya se venció se sabe entero.
    const all = elementsOf(def), sealed = onceOnly().has(def.id) && log.won > 0;
    const known = sealed ? [...all.weak, ...all.resist] : state.bestiary[def.id] ?? [];
    const total = all.weak.length + all.resist.length;
    const weak = all.weak.filter(el => known.includes(el)), resist = all.resist.filter(el => known.includes(el));
    const missing = total - weak.length - resist.length;
    // Completo es exactamente 1 (sumar los pesos en coma flotante puede quedar en 0,9999...).
    const done = log.won && !missing ? 1 : w.seen + (log.won ? w.won : 0) + w.elements * (total ? (total - missing) / total : 1);
    return { def, log, weak, resist, missing, done };
  };

  return {
    entries, onceOnly, summonsOf, elementsOf, knowledge,
    record(state, battle, map, won = false) {
      for (const e of battle.enemies) {
        if (!e.enemy || exclude.has(e.id)) continue;
        const log = (state.foes[e.id] ??= newLog());
        log.seen++;
        if (e.hp <= 0) log.won++;
        if (map && !log.maps.includes(map)) log.maps.push(map);
        log.lv = Math.max(log.lv, shown(e.level));
        log.hp = Math.max(log.hp, e.stats.hp);
      }
      if (won) completeOnceOnly(state, battle, map);
    },
    completion(state) {
      let sum = 0, seen = 0, complete = 0;
      const all = entries();
      for (const def of all) {
        const k = knowledge(state, def);
        if (!k) continue;
        seen++; sum += k.done;
        if (k.done >= 1) complete++;
      }
      const total = all.length, exact = total ? (sum / total) * 100 : 100;
      return { seen, complete, total, pct: complete === total ? 100 : Math.min(99, Math.floor(exact + 1e-9)) };
    },
    whereFoesAppear(fights) {
      const where = new Map<string, Set<number>>(), troops = cfg.troops ?? {};
      const put = (id: string, maps: Iterable<number>) => { const set = where.get(id) ?? new Set<number>(); for (const m of maps) set.add(m); where.set(id, set); };
      for (const [troop, map] of fights) troops[troop]?.members.forEach(id => put(id, [map]));
      // Refuerzos (y los refuerzos de los refuerzos), con los mapas de quien los llama.
      for (let changed = true; changed;) {
        changed = false;
        for (const [id, maps] of [...where]) {
          const def = catalog().enemies[id];
          if (!def) continue;
          for (const x of summonsOf(def)) {
            const before = where.get(x)?.size ?? -1;
            put(x, maps);
            if (where.get(x)!.size !== before) changed = true;
          }
        }
      }
      return where;
    },
    complete(state, where, zoneLevel) {
      for (const def of entries()) {
        const maps = [...(where.get(def.id) ?? [])];
        const log = (state.foes[def.id] ??= newLog());
        log.seen = Math.max(1, log.seen); log.won = Math.max(1, log.won);
        for (const m of maps) if (!log.maps.includes(m)) log.maps.push(m);
        for (const m of maps.length ? maps : [0]) {
          const c = makeEnemy(def.id, zoneLevel(m), 0, '', 0, { catalog: catalog() });
          log.lv = Math.max(log.lv, shown(c.level)); log.hp = Math.max(log.hp, c.stats.hp);
        }
        revealAll(state, def);
      }
    },
  };
}
