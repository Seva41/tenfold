// Tipos del combate y de los datos que lo alimentan: estadísticas, elementos, estados, efectos, habilidades, enemigos,
// objetos e integrantes. Los datos de cada juego se escriben con estos tipos.

export interface Stats { hp: number; mp: number; atk: number; def: number; mag: number; res: number; agi: number }
export type StatKey = keyof Stats;
/**
 * Elementos y estados: un juego suma los suyos ampliando estas interfaces (los valores no importan, solo las claves):
 *
 *   declare module 'tenfold-engine/battle/types' {   // o el alias con que se importa el motor
 *     interface ElementRegistry { water: true }
 *     interface StatusRegistry { burn: true }
 *   }
 *
 * Un estado nuevo necesita además su `StatusDef` en `BattleCatalog.statuses` (battle/rules.ts).
 */
export interface ElementRegistry { phys: true; fire: true; ice: true; bolt: true; dark: true }
export interface StatusRegistry { poison: true; sleep: true; mute: true; stun: true }
export type Element = keyof ElementRegistry & string;
export type StatusId = keyof StatusRegistry & string;
export type TargetKind = 'enemy' | 'enemies' | 'ally' | 'allies' | 'self' | 'fallen';

export type Effect =
  /** Daño: potencia por ataque o magia. `hits` golpes; `random` reparte los golpes entre enemigos al azar. */
  | { e: 'dmg'; stat: 'atk' | 'mag'; power: number; element?: Element; hits?: number; random?: boolean; pierce?: boolean; drain?: number; critBonus?: number }
  /** Curación: cantidad fija más potencia por magia, o porcentaje de la vida máxima. */
  | { e: 'heal'; flat?: number; power?: number; pct?: number }
  | { e: 'mp'; flat: number }
  | { e: 'status'; id: StatusId; chance: number; turns: number }
  | { e: 'buff'; stat: 'atk' | 'def' | 'mag' | 'res' | 'agi'; mult: number; turns: number }
  | { e: 'cure' }
  | { e: 'revive'; pct: number }
  | { e: 'taunt'; turns: number }
  | { e: 'steal' }
  /** El objetivo pierde un porcentaje de su vida actual (nunca lo mata). */
  | { e: 'hurt'; pct: number }
  /** Revela las debilidades y resistencias del objetivo (quedan anotadas en el bestiario). */
  | { e: 'scan' }
  /** Llama refuerzos (solo enemigos): aparecen mientras haya sitio en el campo. */
  | { e: 'summon'; ids: string[] }
  /** Derrota al objetivo de inmediato; a un jefe final (rango 'final') solo le quita esa fracción de su vida máxima. */
  | { e: 'kill'; finalPct: number };

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  mp: number;
  target: TargetKind;
  effects: Effect[];
  /** Objeto que se consume al usarla. */
  itemCost?: string;
  /** Es magia: no se puede usar con mudez. */
  magic?: boolean;
  /** Puntos de escudo que quita además de los de debilidad y crítico (golpes que desarman la guardia). */
  breaks?: number;
  /** Efecto visual; si falta, el juego lo deduce (por ejemplo, del elemento y del tipo de habilidad). */
  fx?: string;
  /**
   * Se carga un turno: quien la elige la anuncia y sale sola en su próximo turno (la magia se paga al salir). Si lo
   * aturden, lo duermen o cae mientras tanto, se interrumpe. Las de los enemigos se marcan en `EnemyAction.charge`.
   */
  charge?: boolean;
}

export interface ActorDef {
  id: string;
  name: string;
  role: string;
  base: Stats;
  growth: Stats;
  /** Elemento del ataque básico. */
  attackElement?: Element;
  learn: [level: number, skill: string][];
}

export interface EnemyAction {
  skill: string;
  weight: number;
  hpBelow?: number;
  /** Ataque cargado: el enemigo lo anuncia en su turno y lo lanza en el siguiente. Romper su escudo lo interrumpe. */
  charge?: boolean;
}

/** Rango de un enemigo con nivel propio: cambia la presentación (tamaño, cartel, música) y el escudo por defecto. */
export type Rank = 'mini' | 'boss' | 'final';

/** Cambio de comportamiento de un jefe al bajar de cierta vida. Cada fase ocurre una sola vez. */
export interface EnemyPhase {
  /** Fracción de vida bajo la cual empieza. */
  below: number;
  /** Lo que dice o lo que se ve al empezar. */
  say: string;
  actions?: EnemyAction[];
  actionsPerTurn?: number;
  summon?: string[];
  buffs?: { stat: 'atk' | 'def' | 'mag' | 'res' | 'agi'; mult: number }[];
  /** Escudo nuevo (si falta, se rellena el que tenía). */
  shield?: number;
  /** Debilidades y resistencias nuevas (un enemigo que cambia de forma). */
  weak?: Element[];
  resist?: Element[];
}

export interface EnemyDef {
  id: string;
  name: string;
  level: number;
  /** Multiplicadores sobre los valores base del nivel. */
  mult: Partial<Stats>;
  weak?: Element[];
  resist?: Element[];
  immune?: StatusId[];
  actions: EnemyAction[];
  /** Acciones por turno (jefes). */
  actionsPerTurn?: number;
  /** Nivel propio y sin huida posible. */
  boss?: boolean;
  /** Mini-jefe, jefe o jefe final: presentación y escudo por defecto. Sin rango, un jefe es 'boss'. */
  rank?: Rank;
  /** Epíteto del cartel de presentación. */
  title?: string;
  /** Puntos de escudo. Por defecto, según rango y debilidades. */
  shield?: number;
  phases?: EnemyPhase[];
  drop?: { item: string; chance: number };
  exp?: number;
  gold?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  kind: 'item' | 'weapon' | 'armor' | 'accessory' | 'key';
  /** Para consumibles: a quién se aplica y qué hace. */
  target?: TargetKind;
  effects?: Effect[];
  /** Solo en combate / solo en el menú. */
  battleOnly?: boolean;
  /** Para equipo: bonificaciones y quién puede usarlo (vacío: todos). */
  bonus?: Partial<Stats>;
  users?: string[];
  /** Lo que se ve en combate al usarlo (por ejemplo, quién aparece). */
  msg?: string;
  /**
   * Efecto distinto según quién lo usa (`user`) o en quién se usa (`target`): por ejemplo, un
   * instrumento que suena mejor en manos de quien sabe tocarlo, o una medicina que no le hace nada a un robot. `self` (solo con `who: 'user'`) son efectos extra sobre
   * quien lo usa.
   */
  special?: { who: 'user' | 'target'; ids: string[]; effects: Effect[]; msg?: string; self?: Effect[] };
  /** Se fusiona desde el menú con otro objeto: los dos se gastan y queda `into`. */
  fuse?: { with: string; into: string };
}
