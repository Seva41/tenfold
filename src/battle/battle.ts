// Combate por turnos sin gráficos: rondas con orden por agilidad, escudo y ruptura, ataques cargados, estados, mejoras
// por capas, fases de jefes, refuerzos, robo, caídos que se levantan solos y banca de reemplazo. Lo dibuja el juego (con
// Phaser, en su escena de combate) a partir de los eventos (`BEvent`). Los datos (enemigos, habilidades, objetos,
// estados y fórmulas) llegan en un `BattleCatalog`; los números de balance y los textos, en las reglas (rules.ts).
import { DEFAULT_RULES, DEFAULT_STATUSES, resolveRules, type BattleRules, type MpGain, type RulesPatch, type StatusDef } from './rules';
import type { Effect, Element, EnemyAction, EnemyDef, ItemDef, Rank, SkillDef, Stats, StatusId, TargetKind } from './types';

export { DEFAULT_RULES, DEFAULT_STATUSES, DEFAULT_TEXT, defaultShield, resolveRules } from './rules';
export type { BattleRules, BattleText, MpGain, RulesPatch, StatusDef } from './rules';

/** Lo que el combate necesita de los datos de un juego. */
export interface BattleCatalog {
  enemies: Record<string, EnemyDef>;
  /** Habilidades por id. Tiene que estar `attack`, el ataque básico. */
  skills: Record<string, SkillDef>;
  item(id: string): ItemDef;
  /** Estadísticas, experiencia y oro de un enemigo a un nivel. */
  enemyStats(def: EnemyDef, level: number): Stats;
  enemyExp(def: EnemyDef, level: number): number;
  enemyGold(def: EnemyDef, level: number): number;
  /** Estados propios del juego, o cambios a los de fábrica (`DEFAULT_STATUSES`). */
  statuses?: Partial<Record<StatusId, StatusDef>>;
  /** Cambios a las reglas de fábrica para todos los combates del juego. */
  rules?: RulesPatch;
}

let catalog: BattleCatalog | null = null;
/**
 * Catálogo por defecto: el que usan los combates y `makeEnemy` cuando no reciben uno propio. Se llama una vez, antes
 * del primer combate.
 */
export function setBattleCatalog(c: BattleCatalog) { catalog = c; ruleCache = null; }
function cat(): BattleCatalog {
  if (!catalog) throw new Error('Combate sin datos: falta setBattleCatalog (o pasar `catalog` al combate)');
  return catalog;
}
/** El catálogo por defecto (el de `setBattleCatalog`). */
export function battleCatalog(): BattleCatalog { return cat(); }
let ruleCache: { of: BattleCatalog; rules: BattleRules } | null = null;
/** Reglas de un catálogo (las de fábrica con sus cambios), guardadas para no rearmarlas en cada enemigo. */
function rulesOf(c: BattleCatalog): BattleRules {
  if (ruleCache?.of !== c) ruleCache = { of: c, rules: resolveRules(c.rules) };
  return ruleCache.rules;
}

/** Reglas vigentes de un catálogo (por defecto, el de `setBattleCatalog`): las de fábrica con sus cambios. */
export function battleRules(c?: BattleCatalog): BattleRules { return rulesOf(c ?? cat()); }

/** Definiciones de los estados de un catálogo: las de fábrica con las del juego encima. */
export function statusDefs(c: BattleCatalog | null = catalog): Record<string, StatusDef> {
  return c?.statuses ? { ...DEFAULT_STATUSES, ...c.statuses } as Record<string, StatusDef> : DEFAULT_STATUSES;
}
/** Nombre de un estado para mostrarlo (del catálogo por defecto si no se da otro). */
export function statusName(id: StatusId, c: BattleCatalog | null = catalog): string {
  return statusDefs(c)[id]?.name ?? id;
}

export type Rng = () => number;

/** Generador determinista, para pruebas y simulaciones reproducibles. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type BuffStat = 'atk' | 'def' | 'mag' | 'res' | 'agi';

/**
 * Multiplicador total de las capas de una estadística: las mejoras suman y los empeoramientos restan, cada capa con su
 * peso (`stackWeight`) y sin bajar de `buffFloor`.
 */
export function stackMult(buffs: { stat: BuffStat; mult: number }[], stat: BuffStat, rules: Pick<BattleRules, 'maxStacks' | 'stackWeight' | 'buffFloor'> = DEFAULT_RULES): number {
  const of = (up: boolean) => buffs.filter(b => b.stat === stat && (b.mult >= 1) === up).map(b => Math.abs(b.mult - 1)).sort((a, b) => b - a);
  const sum = (l: number[]) => l.slice(0, rules.maxStacks).reduce((a, d, i) => a + d * (rules.stackWeight[i] ?? 0), 0);
  return Math.max(rules.buffFloor, 1 + sum(of(true)) - sum(of(false)));
}

export interface Combatant {
  key: string;
  id: string;
  name: string;
  side: 'party' | 'enemy';
  /** Nivel en la escala de los enemigos (la que usan sus estadísticas); puede tener decimales. */
  level: number;
  stats: Stats;
  hp: number;
  mp: number;
  skills: string[];
  statuses: { id: StatusId; turns: number }[];
  buffs: { stat: BuffStat; mult: number; turns: number }[];
  guard: boolean;
  taunt: number;
  attackElement?: Element;
  enemy?: EnemyDef;
  robbed?: boolean;
  /**
   * Jefes: turnos propios en que no se les puede poner un estado con `guardAfter`, tras salir de él (`stunGuard`). Sin
   * esto, una habilidad con 85 % de aturdir usada cada turno los dejaba sin actuar casi nunca.
   */
  stunGuard?: number;
  // ---- Solo enemigos ----
  /** Escudo: cada golpe a una debilidad (o crítico) quita un punto; en cero, el enemigo queda roto. */
  shield?: number;
  shieldMax?: number;
  /** Ronda hasta la que sigue roto (0: no lo está). Roto no actúa y recibe más daño. */
  brokenUntil?: number;
  /** Habilidad que está cargando para lanzar en su próximo turno. */
  charging?: string;
  /** A quién apunta lo que está cargando (las habilidades de un solo objetivo del equipo). */
  chargeTarget?: Combatant;
  /** Acciones vigentes (cambian con las fases). */
  actions?: EnemyAction[];
  actionsPerTurn?: number;
  weak?: Element[];
  resist?: Element[];
  /** Fases ya ocurridas. */
  phase?: number;
  /** Llegó como refuerzo: no da experiencia ni oro. */
  summoned?: boolean;
  // ---- Solo el equipo ----
  /** Ronda en que cayó (se levanta solo después de `reviveRounds` rondas enteras; ver autoRevive). */
  koRound?: number;
  /** Veces que recuperó magia al defender en este combate (con `mpGuardDecay`, cada una rinde menos). */
  guardRests?: number;
}

export type Action =
  | { kind: 'skill'; skill: string; target?: Combatant }
  | { kind: 'item'; item: string; target?: Combatant }
  | { kind: 'guard' }
  | { kind: 'escape' };

export type BEvent =
  | { t: 'use'; who: Combatant; name: string; skill?: string; item?: string; targets: Combatant[] }
  | { t: 'dmg'; target: Combatant; n: number; crit: boolean; weak: boolean; resist: boolean; el?: Element; source?: Combatant; broken?: boolean }
  | { t: 'heal'; target: Combatant; n: number }
  | { t: 'mp'; target: Combatant; n: number }
  | { t: 'status'; target: Combatant; id: StatusId; on: boolean }
  | { t: 'buff'; target: Combatant; stat: BuffStat; up: boolean; stacks: number }
  | { t: 'ko'; target: Combatant }
  | { t: 'revive'; target: Combatant }
  | { t: 'guard'; who: Combatant }
  | { t: 'shield'; target: Combatant; n: number }
  | { t: 'break'; target: Combatant }
  | { t: 'recover'; target: Combatant }
  | { t: 'reveal'; target: Combatant; el: Element; weak: boolean }
  | { t: 'charge'; who: Combatant; name: string }
  | { t: 'cancel'; who: Combatant }
  | { t: 'phase'; who: Combatant; text: string }
  | { t: 'summon'; who: Combatant; added: Combatant[] }
  /** Con banca: un caído que nadie levantó sale del combate y entra el siguiente de la banca en su lugar. */
  | { t: 'swap'; out: Combatant; in: Combatant }
  | { t: 'msg'; text: string };

export const rankOf = (def?: EnemyDef): Rank | null => (def?.rank ?? (def?.boss ? 'boss' : null));

/** Escudo de un enemigo: el que trae, o el de las reglas (por defecto, según su rango y debilidades). */
export function shieldOf(def: EnemyDef, level: number, rules: Pick<BattleRules, 'shieldOf'> = catalog ? rulesOf(catalog) : DEFAULT_RULES): number {
  return def.shield || rules.shieldOf(def, level);
}

/** Opciones de `makeEnemy`: catálogo y reglas, si no son los de por defecto. */
export interface EnemyOpts { catalog?: BattleCatalog; rules?: BattleRules }

/** `floor`: nivel mínimo también para los jefes (por ejemplo, una arena que los sube a la altura del final). */
export function makeEnemy(id: string, zoneLevel: number, index: number, label = '', floor = 0, opts: EnemyOpts = {}): Combatant {
  const c = opts.catalog ?? cat(), rules = opts.rules ?? rulesOf(c);
  const def = c.enemies[id];
  if (!def) throw new Error(`Enemigo desconocido: ${id}`);
  const level = def.boss ? Math.max(def.level, floor) : Math.max(1, floor, zoneLevel + def.level);
  const stats = c.enemyStats(def, level);
  const shield = Math.max(1, shieldOf(def, level, rules));
  return {
    key: `e${index}`, id, name: def.name + label, side: 'enemy', level, stats, hp: stats.hp, mp: 0,
    skills: def.actions.map(a => a.skill), statuses: [], buffs: [], guard: false, taunt: 0, enemy: def,
    shield, shieldMax: shield, brokenUntil: 0, actions: def.actions, actionsPerTurn: def.actionsPerTurn ?? 1,
    weak: def.weak ?? [], resist: def.resist ?? [], phase: 0,
  };
}

/** Todo lo que arma un combate. Solo `party`, `enemies` y `rng` son obligatorios. */
export interface BattleSetup {
  party: Combatant[];
  enemies: Combatant[];
  rng: Rng;
  /** Inventario compartido; el combate descuenta lo que se usa (se modifica en el lugar). */
  items?: Record<string, number>;
  canEscape?: boolean;
  /** Bestiario: elementos conocidos de cada enemigo. Se modifica en el lugar. */
  known?: Record<string, string[]>;
  /** Banca de reemplazos (ver `Battle.bench`). */
  bench?: Combatant[];
  /** Factor de las estadísticas de los refuerzos (por ejemplo, más débiles con un equipo chico). */
  sizeFactor?: number;
  /** Nivel de la zona, para los refuerzos de enemigos comunes. */
  zoneLevel?: number;
  /** Datos de este combate; si falta, los de `setBattleCatalog`. */
  catalog?: BattleCatalog;
  /** Cambios a las reglas solo para este combate (sobre las del catálogo). */
  rules?: RulesPatch;
}

export class Battle {
  round = 0;
  /** Orden de la ronda en curso (para mostrarlo). */
  queue: Combatant[] = [];
  /** Objetos obtenidos robando. */
  loot: string[] = [];
  /** Factor de tamaño del equipo para los refuerzos (ver party.ts). */
  sizeFactor = 1;
  /** Nivel de la zona, para los refuerzos de enemigos comunes. */
  zoneLevel = 1;
  /**
   * Banca (por ejemplo, para una seguidilla de combates): los que esperan para entrar, en orden. Si existe, un caído
   * no se levanta solo: tiene la ronda siguiente para que lo revivan y, si nadie lo hace, sale del combate (va a `out`) y entra el primero de la
   * banca. Si caen los cuatro a la vez, entran de inmediato (nadie podría revivirlos).
   */
  bench?: Combatant[];
  /** Los que salieron del combate por caer (solo con banca). */
  out: Combatant[] = [];

  party: Combatant[];
  enemies: Combatant[];
  /** Inventario compartido; el combate descuenta lo que se usa. */
  items: Record<string, number>;
  canEscape: boolean;
  /** Bestiario: elementos conocidos de cada enemigo (debilidades y resistencias descubiertas). Se modifica en el lugar. */
  known: Record<string, string[]>;
  readonly catalog: BattleCatalog;
  /** Las reglas vigentes: las de fábrica con los cambios del catálogo y del combate. */
  readonly rules: BattleRules;
  /** Cómo se comporta cada estado. */
  readonly statuses: Record<string, StatusDef>;
  private rng: Rng;

  /**
   * `new Battle({ party, enemies, rng, ... })`. También acepta la forma de antes, con parámetros en orden:
   * `new Battle(party, enemies, rng, items?, canEscape?, known?)`.
   */
  constructor(setup: BattleSetup);
  constructor(party: Combatant[], enemies: Combatant[], rng: Rng, items?: Record<string, number>, canEscape?: boolean, known?: Record<string, string[]>);
  constructor(a: BattleSetup | Combatant[], enemies?: Combatant[], rng?: Rng, items?: Record<string, number>, canEscape?: boolean, known?: Record<string, string[]>) {
    const s: BattleSetup = Array.isArray(a) ? { party: a, enemies: enemies!, rng: rng!, items, canEscape, known } : a;
    this.party = s.party;
    this.enemies = s.enemies;
    this.rng = s.rng;
    this.items = s.items ?? {};
    this.canEscape = s.canEscape ?? true;
    this.known = s.known ?? {};
    if (s.bench) this.bench = s.bench;
    if (s.sizeFactor !== undefined) this.sizeFactor = s.sizeFactor;
    if (s.zoneLevel !== undefined) this.zoneLevel = s.zoneLevel;
    this.catalog = s.catalog ?? cat();
    this.rules = s.rules ? resolveRules(this.catalog.rules, s.rules) : rulesOf(this.catalog);
    this.statuses = statusDefs(this.catalog);
  }

  alive(c: Combatant) { return c.hp > 0; }
  living(side: 'party' | 'enemy') { return (side === 'party' ? this.party : this.enemies).filter(c => c.hp > 0); }
  has(c: Combatant, id: StatusId) { return c.statuses.some(s => s.id === id); }
  /** Tiene un estado que no lo deja usar magia (mudez). */
  silenced(c: Combatant) { return c.statuses.some(s => this.statuses[s.id]?.blocksMagic); }
  /** Ronda en cuyo comienzo se levanta solo un aliado caído (0 si no está caído, o con banca). */
  reviveRound(c: Combatant): number {
    if (this.bench || c.side !== 'party' || c.hp > 0 || c.koRound === undefined) return 0;
    return c.koRound + this.rules.reviveRounds + 1;
  }
  /** Con banca: ronda en cuyo comienzo sale del combate un caído al que nadie revivió (0 si no aplica). */
  leaveRound(c: Combatant): number {
    if (!this.bench || c.side !== 'party' || c.hp > 0 || c.koRound === undefined) return 0;
    return c.koRound + this.rules.benchLeave;
  }

  /** Con banca: el caído sale y entra en su lugar el primero de la banca (si queda alguien). */
  private swapOut(c: Combatant): BEvent[] {
    const next = this.bench?.shift();
    if (!next) return [];
    const i = this.party.indexOf(c);
    next.key = c.key;
    this.party[i] = next;
    this.out.push(c);
    return [{ t: 'msg', text: this.rules.text.swap(c.name, next.name) }, { t: 'swap', out: c, in: next }];
  }

  /** Con banca: si cayeron todos los que pelean, entran los de la banca de inmediato. */
  refill(): BEvent[] {
    if (!this.bench?.length || this.living('party').length) return [];
    return this.party.filter(c => c.hp <= 0).flatMap(c => this.swapOut(c));
  }

  /**
   * Al empezar la ronda, los aliados que ya pasaron `reviveRounds` rondas enteras en el suelo se levantan. En el
   * combate con banca, en cambio, el que lleva una ronda entera caído sale y lo reemplaza el siguiente de la banca.
   */
  autoRevive(): BEvent[] {
    const events: BEvent[] = [];
    if (this.bench) {
      for (const c of [...this.party]) if (c.hp <= 0 && c.koRound !== undefined && this.leaveRound(c) <= this.round) events.push(...this.swapOut(c));
      return events;
    }
    for (const c of this.party) {
      if (c.hp > 0 || c.koRound === undefined || this.reviveRound(c) > this.round) continue;
      c.hp = Math.max(1, Math.round(c.stats.hp * this.rules.revivePct));
      c.koRound = undefined;
      events.push({ t: 'msg', text: this.rules.text.rises(c.name) }, { t: 'revive', target: c });
    }
    return events;
  }

  isBroken(c: Combatant) { return !!c.brokenUntil && c.brokenUntil >= this.round; }

  /**
   * Un enemigo cuya ruptura ya pasó recupera el escudo entero. Va al empezar la ronda (runBattle): si esperara a su
   * turno, los aliados más rápidos le pegarían antes con el escudo todavía en cero y lo volverían a romper de un golpe.
   */
  recoverGuard(c: Combatant): BEvent[] {
    if (!c.brokenUntil || this.isBroken(c)) return [];
    c.brokenUntil = 0;
    c.shield = c.shieldMax;
    return c.hp > 0 ? [{ t: 'recover', target: c }] : [];
  }

  recoverGuards(): BEvent[] { return this.enemies.flatMap(c => this.recoverGuard(c)); }
  knows(c: Combatant, el: Element) { return !!this.known[c.id]?.includes(el); }

  eff(c: Combatant, stat: BuffStat): number {
    return c.stats[stat] * stackMult(c.buffs, stat, this.rules);
  }

  /** Capas de mejora (up) o de empeoramiento de una estadística. */
  stacks(c: Combatant, stat: BuffStat, up: boolean) { return c.buffs.filter(b => b.stat === stat && (b.mult >= 1) === up).length; }

  /**
   * Agrega una capa de mejora o empeoramiento. Hasta `maxStacks` por estadística y dirección; con el tope, la nueva
   * reemplaza a la que menos turnos le queda (o a la más débil, si dura lo mismo).
   */
  addBuff(target: Combatant, stat: BuffStat, mult: number, turns: number, events: BEvent[]) {
    const up = mult >= 1, same = target.buffs.filter(b => b.stat === stat && (b.mult >= 1) === up);
    if (same.length >= this.rules.maxStacks) {
      const old = [...same].sort((a, b) => a.turns - b.turns || Math.abs(a.mult - 1) - Math.abs(b.mult - 1))[0];
      target.buffs = target.buffs.filter(b => b !== old);
    }
    target.buffs.push({ stat, mult, turns });
    events.push({ t: 'buff', target, stat, up, stacks: this.stacks(target, stat, up) });
  }

  outcome(): 'win' | 'lose' | null {
    if (!this.living('enemy').length) return 'win';
    if (!this.living('party').length && !this.bench?.length) return 'lose';
    return null;
  }

  /**
   * El azar del orden de la ronda siguiente, sorteado al armar la actual: así el combate puede mostrar quién viene
   * después sin que el orden cambie al llegar (salvo que cambie la agilidad o alguien entre o salga).
   */
  private nextJitter = new Map<Combatant, number>();

  /** Orden de actuación de la ronda, por agilidad con un poco de azar. */
  order(): Combatant[] {
    const [j0, j1] = this.rules.orderJitter, roll = () => j0 + this.rng() * j1;
    const live = [...this.party, ...this.enemies].filter(c => c.hp > 0);
    const jitter = new Map(live.map(c => [c, this.nextJitter.get(c) ?? roll()]));
    this.nextJitter = new Map([...this.party, ...this.enemies, ...(this.bench ?? [])].map(c => [c, roll()]));
    return live.map(c => ({ c, v: this.eff(c, 'agi') * jitter.get(c)! })).sort((a, b) => b.v - a.v).map(o => o.c);
  }

  /**
   * Orden previsto de la ronda siguiente, con las estadísticas de ahora: los vivos, los caídos que se levantan al
   * empezarla y, con banca, quien entra de la banca por un caído que sale.
   */
  nextOrder(): Combatant[] {
    const next = this.round + 1, bench = [...(this.bench ?? [])];
    const who = [...this.party, ...this.enemies].flatMap(c => {
      if (c.hp > 0) return [c];
      if (this.reviveRound(c) === next) return [c];
      if (this.bench && this.leaveRound(c) <= next) { const b = bench.shift(); return b ? [b] : []; }
      return [];
    });
    return who.map(c => ({ c, v: this.eff(c, 'agi') * (this.nextJitter.get(c) ?? 1) })).sort((a, b) => b.v - a.v).map(o => o.c);
  }

  private pick<T>(list: T[]): T { return list[Math.floor(this.rng() * list.length)]; }

  canUse(c: Combatant, skill: SkillDef): boolean {
    if (c.mp < skill.mp) return false;
    if (skill.magic && this.silenced(c)) return false;
    if (skill.itemCost && !(this.items[skill.itemCost] > 0)) return false;
    return true;
  }

  /** Efectos de inicio de turno. Devuelve si el combatiente puede actuar. */
  startTurn(c: Combatant): { events: BEvent[]; canAct: boolean } {
    const events: BEvent[] = [];
    c.guard = false;
    // Cada turno se recupera un poco de magia, sin aviso (solo se mueve la barra).
    if (c.hp > 0) this.regainMp(c, this.rules.mpTurn);
    if (this.isBroken(c)) { events.push({ t: 'msg', text: this.rules.text.stillBroken(c.name) }); return { events, canAct: false }; }
    events.push(...this.recoverGuard(c));
    // Un estado que hace perder el turno (aturdimiento, sueño...): se muestra el primero en el orden de las definiciones.
    for (const [id, def] of Object.entries(this.statuses)) {
      if (def.skip && this.has(c, id as StatusId)) { events.push({ t: 'msg', text: def.skip(c.name) }); return { events, canAct: false }; }
    }
    return { events, canAct: true };
  }

  /** Efectos de fin de turno: veneno y duración de estados y mejoras. */
  endTurn(c: Combatant): BEvent[] {
    const events: BEvent[] = [];
    for (const [id, def] of Object.entries(this.statuses)) {
      if (!def.dot || c.hp <= 0 || !this.has(c, id as StatusId)) continue;
      const n = Math.max(1, Math.round(c.stats.hp * (c.enemy?.boss ? def.dot.bossPct ?? def.dot.pct : def.dot.pct)));
      // El daño de un estado no despierta: si no, dormir y envenenar a la vez dejaba dormido un solo turno.
      this.damage(c, n, events, false, false, false, undefined, undefined, false);
    }
    for (const s of c.statuses) s.turns--;
    if (c.stunGuard) c.stunGuard--;
    for (const s of c.statuses.filter(s => s.turns <= 0)) {
      events.push({ t: 'status', target: c, id: s.id, on: false });
      if (this.statuses[s.id]?.guardAfter && c.enemy?.boss) c.stunGuard = this.rules.stunGuard;
    }
    c.statuses = c.statuses.filter(s => s.turns > 0);
    for (const b of c.buffs) b.turns--;
    c.buffs = c.buffs.filter(b => b.turns > 0);
    if (c.taunt > 0) c.taunt--;
    this.phaseCheck(events);
    return events;
  }

  private damage(target: Combatant, n: number, events: BEvent[], crit: boolean, weak: boolean, resist: boolean, el?: Element, source?: Combatant, wake = true) {
    if (target.hp <= 0) return;
    target.hp = Math.max(0, target.hp - n);
    events.push({ t: 'dmg', target, n, crit, weak, resist, el, source, broken: this.isBroken(target) });
    if (wake) {
      const woken = target.statuses.filter(s => this.statuses[s.id]?.wakesOnHit);
      if (woken.length) {
        target.statuses = target.statuses.filter(s => !woken.includes(s));
        for (const s of woken) events.push({ t: 'status', target, id: s.id, on: false });
      }
    }
    if (target.hp <= 0) {
      // Las mejoras de todo el combate (fases, accesorios, pasivas) no se pierden al caer.
      target.statuses = []; target.buffs = target.buffs.filter(b => b.turns >= this.rules.lastingTurns); target.taunt = 0; target.charging = undefined; target.stunGuard = 0;
      if (target.side === 'party') target.koRound = this.round;
      events.push({ t: 'ko', target });
    }
  }

  /** Quita puntos de escudo; en cero, el enemigo queda roto el resto de esta ronda y toda la siguiente. */
  private chip(target: Combatant, n: number, events: BEvent[]) {
    if (target.side !== 'enemy' || target.hp <= 0 || this.isBroken(target) || n <= 0) return;
    events.push(...this.recoverGuard(target));
    target.shield = Math.max(0, (target.shield ?? 0) - n);
    events.push({ t: 'shield', target, n });
    if (target.shield > 0) return;
    target.brokenUntil = this.round + 1;
    events.push({ t: 'break', target });
    if (target.charging) { target.charging = undefined; events.push({ t: 'cancel', who: target }); }
  }

  private reveal(target: Combatant, el: Element, events: BEvent[]) {
    if (target.side !== 'enemy' || this.knows(target, el)) return;
    const weak = !!target.weak?.includes(el);
    if (!weak && !target.resist?.includes(el)) return;
    (this.known[target.id] ??= []).push(el);
    events.push({ t: 'reveal', target, el, weak });
  }

  private opponents(c: Combatant) { return this.living(c.side === 'party' ? 'enemy' : 'party'); }
  private allies(c: Combatant) { return this.living(c.side); }

  targetsFor(actor: Combatant, kind: TargetKind, chosen?: Combatant): Combatant[] {
    switch (kind) {
      case 'self': return [actor];
      case 'allies': return this.allies(actor);
      case 'enemies': return this.opponents(actor);
      case 'ally': return [chosen && chosen.hp > 0 && chosen.side === actor.side ? chosen : actor];
      case 'fallen': {
        const side = actor.side === 'party' ? this.party : this.enemies;
        const t = chosen && chosen.hp <= 0 ? chosen : side.find(c => c.hp <= 0);
        return t ? [t] : [];
      }
      case 'enemy': {
        const opp = this.opponents(actor);
        if (!opp.length) return [];
        const taunter = opp.find(c => c.taunt > 0);
        if (actor.side === 'enemy' && taunter) return [taunter];
        return [chosen && chosen.hp > 0 && chosen.side !== actor.side ? chosen : this.pick(opp)];
      }
    }
  }

  private applyEffect(actor: Combatant, target: Combatant, fx: Effect, skill: SkillDef | undefined, events: BEvent[]) {
    switch (fx.e) {
      case 'dmg': {
        const hits = fx.hits ?? 1;
        for (let h = 0; h < hits; h++) {
          let t = target;
          if (fx.random || t.hp <= 0) {
            const opp = this.opponents(actor);
            if (!opp.length) return;
            if (fx.random) t = this.pick(opp); else return;
          }
          const el = fx.element ?? (fx.stat === 'atk' ? actor.attackElement : undefined) ?? 'phys';
          const a = this.eff(actor, fx.stat);
          const d = fx.pierce ? 0 : this.eff(t, fx.stat === 'atk' ? 'def' : 'res');
          const weak = !!t.weak?.includes(el), resist = !!t.resist?.includes(el);
          const r = this.rules;
          const crit = this.rng() < r.critChance + (fx.critBonus ?? 0);
          let n = r.damageBase(fx.power, a, d) * (r.damageRoll[0] + this.rng() * r.damageRoll[1]);
          if (crit) n *= r.critMult;
          if (weak) n *= r.weakMult;
          if (resist) n *= r.resistMult;
          if (t.guard) n *= r.guardMult;
          if (this.isBroken(t)) n *= r.brokenMult;
          if (actor.side === 'enemy') n *= r.enemyDamage;
          const dealt = Math.max(1, Math.round(n));
          this.damage(t, dealt, events, crit, weak, resist, el, actor);
          if (weak || resist) this.reveal(t, el, events);
          if (fx.drain && actor.hp > 0) this.heal(actor, Math.round(dealt * fx.drain), events);
          if (t.side === 'enemy' && actor.side === 'party' && t.hp > 0) {
            const extra = h === 0 && skill?.breaks ? skill.breaks : 0;
            this.chip(t, (weak ? 1 : 0) + (crit ? 1 : 0) + extra, events);
          }
        }
        break;
      }
      case 'heal': {
        if (target.hp <= 0) return;
        const n = (fx.flat ?? 0) + (fx.power ?? 0) * this.eff(actor, 'mag') + (fx.pct ?? 0) * target.stats.hp;
        this.heal(target, Math.round(n), events);
        break;
      }
      case 'mp': {
        if (target.hp <= 0) return;
        const n = Math.min(fx.flat, target.stats.mp - target.mp);
        target.mp += n;
        events.push({ t: 'mp', target, n });
        break;
      }
      case 'status': {
        if (target.hp <= 0 || target.enemy?.immune?.includes(fx.id)) return;
        const def = this.statuses[fx.id];
        if (def?.guardAfter && target.stunGuard) { events.push({ t: 'msg', text: this.rules.text.statusGuarded(target.name) }); return; }
        if (this.rng() >= fx.chance) return;
        const cur = target.statuses.find(s => s.id === fx.id);
        if (cur) cur.turns = Math.max(cur.turns, fx.turns); else target.statuses.push({ id: fx.id, turns: fx.turns });
        events.push({ t: 'status', target, id: fx.id, on: true });
        // Aturdir o dormir a quien carga un ataque lo interrumpe.
        if (def?.interrupts && target.charging) { target.charging = undefined; events.push({ t: 'cancel', who: target }); }
        break;
      }
      case 'buff': {
        if (target.hp <= 0) return;
        this.addBuff(target, fx.stat, fx.mult, fx.turns, events);
        break;
      }
      case 'cure': {
        for (const s of target.statuses) events.push({ t: 'status', target, id: s.id, on: false });
        target.statuses = [];
        target.buffs = target.buffs.filter(b => b.mult >= 1);
        break;
      }
      case 'revive': {
        if (target.hp > 0) return;
        target.hp = Math.max(1, Math.round(target.stats.hp * fx.pct));
        target.koRound = undefined;
        events.push({ t: 'revive', target });
        break;
      }
      case 'taunt': target.taunt = fx.turns; events.push({ t: 'msg', text: this.rules.text.taunt(target.name) }); break;
      case 'steal': {
        const drop = target.enemy?.drop;
        if (!drop || target.robbed) { events.push({ t: 'msg', text: this.rules.text.nothingToSteal }); break; }
        if (this.rng() < this.rules.stealChance) {
          target.robbed = true;
          this.loot.push(drop.item);
          events.push({ t: 'msg', text: this.rules.text.stole(this.catalog.item(drop.item).name) });
        } else events.push({ t: 'msg', text: this.rules.text.stealFailed });
        break;
      }
      case 'hurt': {
        if (target.hp <= 0) return;
        const n = Math.min(target.hp - 1, Math.max(1, Math.round(target.hp * fx.pct)));
        if (n > 0) { target.hp -= n; events.push({ t: 'dmg', target, n, crit: false, weak: false, resist: false }); }
        break;
      }
      case 'scan': {
        if (target.side !== 'enemy') return;
        const els = [...(target.weak ?? []), ...(target.resist ?? [])].filter(el => !this.knows(target, el));
        for (const el of els) this.reveal(target, el, events);
        if (!els.length) events.push({ t: 'msg', text: (target.weak?.length || target.resist?.length) ? this.rules.text.scanKnown : this.rules.text.scanNone(target.name) });
        break;
      }
      case 'summon': this.summon(actor, fx.ids, events); break;
      case 'kill': {
        if (target.hp <= 0) return;
        const final = target.enemy?.rank === 'final';
        const n = final ? Math.max(1, Math.round(target.stats.hp * fx.finalPct)) : target.hp;
        this.damage(target, n, events, false, false, false, this.rules.killElement, actor);
        if (final) events.push({ t: 'msg', text: this.rules.text.killFinal(target.name) });
        break;
      }
    }
  }

  /**
   * Nombre de un refuerzo: con letra si hay otro igual en pie (el que va sin letra cuenta como el A). Solo cuentan los
   * vivos: los caídos siguen en `enemies`, y en una pelea larga las letras se acababan.
   */
  private freeName(name: string, id: string, added: Combatant[]) {
    const used = new Set([...this.living('enemy'), ...added].filter(e => e.id === id).map(e => (e.name === name ? `${name} A` : e.name)));
    if (!used.size) return name;
    for (let i = 0; ; i++) {
      const next = `${name} ${i < 26 ? String.fromCharCode(65 + i) : i + 1}`;
      if (!used.has(next)) return next;
    }
  }

  /** Refuerzos de un enemigo, mientras quepan en el campo. */
  summon(owner: Combatant, ids: string[], events: BEvent[]) {
    const added: Combatant[] = [];
    for (const id of ids) {
      if (this.living('enemy').length + added.length >= this.rules.maxFoes || !this.catalog.enemies[id]) continue;
      const base = owner.enemy?.boss ? Math.max(this.zoneLevel, owner.level - 3) : this.zoneLevel;
      const c = makeEnemy(id, base, this.enemies.length + added.length, '', 0, { catalog: this.catalog, rules: this.rules });
      c.key = `e${this.enemies.length + added.length}`;
      c.name = this.freeName(c.name, id, added);
      c.summoned = true;
      c.stats.hp = c.hp = Math.max(1, Math.round(c.stats.hp * this.sizeFactor));
      c.stats.atk = Math.round(c.stats.atk * this.sizeFactor);
      c.stats.mag = Math.round(c.stats.mag * this.sizeFactor);
      added.push(c);
    }
    this.enemies.push(...added);
    events.push(added.length ? { t: 'summon', who: owner, added } : { t: 'msg', text: this.rules.text.noSummon });
  }

  /** Fases de los jefes: al bajar de cierta vida cambian de comportamiento. */
  private phaseCheck(events: BEvent[]) {
    for (const c of this.enemies) {
      const phases = c.enemy?.phases;
      if (!phases || c.hp <= 0) continue;
      while ((c.phase ?? 0) < phases.length && c.hp / c.stats.hp <= phases[c.phase ?? 0].below) {
        const p = phases[c.phase ?? 0];
        c.phase = (c.phase ?? 0) + 1;
        events.push({ t: 'phase', who: c, text: p.say });
        if (p.actions) { c.actions = p.actions; c.skills = p.actions.map(a => a.skill); }
        if (p.actionsPerTurn) c.actionsPerTurn = p.actionsPerTurn;
        if (p.weak) c.weak = p.weak;
        if (p.resist) c.resist = p.resist;
        for (const b of p.buffs ?? []) this.addBuff(c, b.stat, b.mult, this.rules.lastingTurns, events);
        if (p.shield) c.shieldMax = p.shield;
        if (!this.isBroken(c)) c.shield = c.shieldMax;
        if (p.summon) this.summon(c, p.summon, events);
      }
    }
  }

  private heal(target: Combatant, n: number, events: BEvent[]) {
    const real = Math.max(0, Math.min(n, target.stats.hp - target.hp));
    target.hp += real;
    events.push({ t: 'heal', target, n: real });
  }

  /** Ejecuta una acción y devuelve lo ocurrido, en orden, para mostrarlo. */
  perform(actor: Combatant, action: Action): BEvent[] {
    const events: BEvent[] = [];
    if (action.kind === 'guard') {
      actor.guard = true;
      events.push({ t: 'guard', who: actor });
      // Defenderse también es tomar aire: recupera magia.
      if (this.regainMp(actor, this.guardGain(actor), events)) actor.guardRests = (actor.guardRests ?? 0) + 1;
      return events;
    }
    if (action.kind === 'escape') return events;
    let name: string, target: TargetKind, effects: Effect[], skill: SkillDef | undefined;
    let msg: string | undefined, perTarget: ((t: Combatant) => Effect[]) | undefined, selfFx: Effect[] = [];
    if (action.kind === 'item') {
      const def = this.catalog.item(action.item);
      if (!(this.items[action.item] > 0) || !def.effects || !def.target) return events;
      this.items[action.item]--;
      if (!this.items[action.item]) delete this.items[action.item];
      name = def.name; target = def.target; effects = def.effects; msg = def.msg;
      // Objetos que cambian según quién los usa o en quién se usan.
      const sp = def.special;
      if (sp?.who === 'user' && sp.ids.includes(actor.id)) { effects = sp.effects; msg = sp.msg ?? msg; selfFx = sp.self ?? []; }
      if (sp?.who === 'target') perTarget = t => (sp.ids.includes(t.id) ? sp.effects : effects);
    } else {
      skill = this.catalog.skills[action.skill];
      if (!this.canUse(actor, skill)) return this.perform(actor, { kind: 'skill', skill: 'attack', target: action.target });
      actor.mp -= skill.mp;
      if (skill.itemCost) { this.items[skill.itemCost]--; if (!this.items[skill.itemCost]) delete this.items[skill.itemCost]; }
      name = skill.name; target = skill.target; effects = skill.effects;
    }
    const targets = this.targetsFor(actor, target, action.target);
    events.push(action.kind === 'item'
      ? { t: 'use', who: actor, name, item: action.item, targets }
      : { t: 'use', who: actor, name, skill: action.skill, targets });
    if (msg) events.push({ t: 'msg', text: msg });
    if (perTarget) {
      // Cada objetivo recibe su versión del objeto (y su mensaje, si es el especial).
      const sp = this.catalog.item((action as { item: string }).item).special!;
      for (const t of targets) {
        const own = perTarget(t);
        if (own !== effects && sp.msg) events.push({ t: 'msg', text: sp.msg });
        for (const fx of own) this.applyEffect(actor, t, fx, skill, events);
      }
    } else for (const fx of effects) {
      // Los golpes al azar se reparten una sola vez, no una vez por objetivo.
      const list = fx.e === 'dmg' && fx.random ? targets.slice(0, 1) : fx.e === 'summon' ? [actor] : targets;
      for (const t of list) this.applyEffect(actor, t, fx, skill, events);
    }
    for (const fx of selfFx) this.applyEffect(actor, actor, fx, skill, events);
    // El ataque básico también deja recuperar algo de magia (menos que defender).
    if (action.kind === 'skill' && skill?.id === 'attack' && actor.hp > 0) this.regainMp(actor, this.rules.mpAttack, events);
    this.phaseCheck(events);
    return events;
  }

  /** Lo que rinde defender ahora: `mpGuard`, con el desgaste de las veces anteriores en este combate. */
  private guardGain(c: Combatant): MpGain {
    const { mpGuard, mpGuardDecay } = this.rules, k = mpGuardDecay ** (c.guardRests ?? 0);
    return { frac: mpGuard.frac * k, min: Math.round(mpGuard.min * k) };
  }

  /** Magia que recuperaría un integrante si se defendiera ahora (0 con la barra llena). */
  guardMp(c: Combatant): number { return this.mpGain(c, this.guardGain(c)); }

  /** Magia que da una recuperación: una fracción del máximo, con un mínimo, sin pasarse de la barra. Solo al equipo. */
  private mpGain(c: Combatant, gain: MpGain): number {
    if (c.side !== 'party') return 0;
    return Math.max(0, Math.min(c.stats.mp - c.mp, Math.max(gain.min, Math.round(c.stats.mp * gain.frac))));
  }

  /** Un integrante del equipo recupera magia. Devuelve cuánta. */
  private regainMp(c: Combatant, gain: MpGain, events?: BEvent[]): number {
    const n = this.mpGain(c, gain);
    if (!n) return 0;
    c.mp += n;
    events?.push({ t: 'mp', target: c, n });
    return n;
  }

  /** Decide la acción de un enemigo según sus pesos y condiciones, y a quién apunta. */
  enemyAction(c: Combatant): Action & { charge?: boolean } {
    const actions = c.actions ?? c.enemy!.actions;
    const foes = this.living('party');
    const options = actions.filter(a => {
      const s = this.catalog.skills[a.skill];
      if (!s) return false;
      if (a.hpBelow !== undefined && c.hp / c.stats.hp > a.hpBelow) return false;
      if (s.magic && this.silenced(c)) return false;
      // Acumula sus mejoras hasta `enemyStacks` capas (el jugador puede llegar a `maxStacks`) y no llama refuerzos sin sitio.
      if (s.target === 'self' && s.effects.every(fx => fx.e === 'buff') && s.effects.every(fx => fx.e === 'buff' && this.stacks(c, fx.stat, fx.mult >= 1) >= this.rules.enemyStacks)) return false;
      if (s.effects.some(fx => fx.e === 'summon') && this.living('enemy').length >= this.rules.maxFoes - 1) return false;
      if (s.effects.some(fx => fx.e === 'heal') && s.target === 'self' && c.hp / c.stats.hp > this.rules.healBelow) return false;
      // Curar a un compañero solo si alguno lo necesita (la Savia de los brotes se gastaba en aliados llenos).
      if (s.effects.some(fx => fx.e === 'heal') && s.target === 'ally' && this.living('enemy').every(e => e.hp / e.stats.hp > this.rules.healBelow)) return false;
      return true;
    });
    if (!options.length) return { kind: 'skill', skill: 'attack' };
    let r = this.rng() * options.reduce((a, o) => a + o.weight, 0);
    let pick = options[0];
    for (const o of options) { r -= o.weight; if (r <= 0) { pick = o; break; } }
    const skill = this.catalog.skills[pick.skill];
    let target: Combatant | undefined;
    if (skill.target === 'enemy' && foes.length) {
      const status = skill.effects.find(fx => fx.e === 'status');
      const pool = status && status.e === 'status' ? foes.filter(f => !this.has(f, status.id)) : foes;
      const list = pool.length ? pool : foes;
      // Los jefes a veces van por el más débil.
      if (c.enemy?.boss && this.rng() < this.rules.bossFocusWeakest) target = [...list].sort((a, b) => a.hp / a.stats.hp - b.hp / b.stats.hp)[0];
      else target = this.pick(list);
    } else if (skill.target === 'ally') {
      target = [...this.living('enemy')].sort((a, b) => a.hp / a.stats.hp - b.hp / b.stats.hp)[0];
    }
    return { kind: 'skill', skill: pick.skill, target, charge: pick.charge };
  }

  tryEscape(): boolean {
    if (!this.canEscape) return false;
    const avg = (l: Combatant[]) => l.reduce((a, c) => a + this.eff(c, 'agi'), 0) / Math.max(1, l.length);
    const ch = this.rules.escapeChance;
    return this.rng() < (avg(this.living('party')) >= avg(this.living('enemy')) ? ch.faster : ch.slower);
  }

  /** Recompensas por los enemigos derrotados (los refuerzos no dan nada). */
  rewards(): { exp: number; gold: number; drops: string[] } {
    let exp = 0, gold = 0;
    const drops = [...this.loot];
    for (const e of this.enemies) {
      if (e.hp > 0 || !e.enemy || e.summoned) continue;
      exp += this.catalog.enemyExp(e.enemy, e.level);
      gold += this.catalog.enemyGold(e.enemy, e.level);
      if (e.enemy.drop && !e.robbed && this.rng() < e.enemy.drop.chance) drops.push(e.enemy.drop.item);
    }
    return { exp, gold, drops };
  }
}

export interface BattleIO {
  /** Pide la acción de un integrante del equipo. */
  choose(actor: Combatant, battle: Battle): Promise<Action>;
  /** Muestra lo ocurrido. */
  show(events: BEvent[], battle: Battle): Promise<void>;
  /** Empieza una ronda (para mostrar el orden). */
  round?(battle: Battle): Promise<void>;
  /** Le toca a alguien (para resaltarlo). */
  turn?(c: Combatant, battle: Battle): Promise<void>;
}

/** Bucle completo de un combate. */
export async function runBattle(b: Battle, io: BattleIO): Promise<'win' | 'lose' | 'escape'> {
  for (b.round = 1; b.round <= b.rules.maxRounds; b.round++) {
    // Quien se levanta al empezar la ronda ya actúa en ella (entra en el orden de turnos).
    const up = [...b.recoverGuards(), ...b.autoRevive()];
    b.queue = b.order();
    if (io.round) await io.round(b);
    if (up.length) await io.show(up, b);
    for (let qi = 0; qi < b.queue.length; qi++) {
      const c = b.queue[qi];
      if (c.hp <= 0) continue;
      if (io.turn) await io.turn(c, b);
      const turns = c.side === 'enemy' ? c.actionsPerTurn ?? 1 : 1;
      const start = b.startTurn(c);
      if (start.events.length) await io.show(start.events, b);
      for (let i = 0; i < turns && start.canAct && c.hp > 0 && !b.outcome() && b.living('party').length && !b.isBroken(c); i++) {
        // Un ataque cargado sale al turno siguiente de anunciarse.
        if (c.charging) {
          const skill = c.charging, target = c.chargeTarget?.hp ? c.chargeTarget : undefined;
          c.charging = undefined; c.chargeTarget = undefined;
          const events = b.perform(c, { kind: 'skill', skill, target });
          if (events.length) await io.show(events, b);
          continue;
        }
        const action = c.side === 'party' ? await io.choose(c, b) : b.enemyAction(c);
        if (action.kind === 'escape') {
          if (b.tryEscape()) { await io.show([{ t: 'msg', text: b.rules.text.escaped(c.name, b.party.length <= 1) }], b); return 'escape'; }
          await io.show([{ t: 'msg', text: b.rules.text.escapeFailed }], b);
          continue;
        }
        // Habilidades del equipo que se cargan (SkillDef.charge): se anuncian ahora y salen en su próximo turno.
        const skills = b.catalog.skills;
        if (c.side === 'party' && action.kind === 'skill' && skills[action.skill].charge && b.canUse(c, skills[action.skill])) {
          c.charging = action.skill; c.chargeTarget = action.target;
          await io.show([{ t: 'charge', who: c, name: skills[action.skill].name }], b);
          break;
        }
        if ('charge' in action && action.charge && action.kind === 'skill') {
          c.charging = action.skill;
          await io.show([{ t: 'charge', who: c, name: skills[action.skill].name }], b);
          break;
        }
        const events = b.perform(c, action);
        if (events.length) await io.show(events, b);
      }
      const end = b.endTurn(c);
      if (end.length) await io.show(end, b);
      // Con banca: si cayeron todos los que pelean, entra la banca.
      const refill = b.refill();
      if (refill.length) await io.show(refill, b);
      const result = b.outcome();
      if (result) return result;
    }
  }
  return 'lose';
}
