// Reglas del combate: cada número de balance y cada texto que el combate escribe. Un juego cambia los que quiera
// (`BattleCatalog.rules` para todos sus combates, `BattleSetup.rules` para uno solo); lo que no cambie queda como en
// `DEFAULT_RULES`. Los estados (veneno, sueño...) también son datos: `DEFAULT_STATUSES`, ampliables con
// `BattleCatalog.statuses`.
import type { Element, EnemyDef } from './types';

/** Lo que el combate escribe en sus mensajes (`{ t: 'msg' }`). Cada uno recibe los nombres que necesita. */
export interface BattleText {
  stillBroken(name: string): string;
  rises(name: string): string;
  swap(out: string, next: string): string;
  taunt(name: string): string;
  nothingToSteal: string;
  stole(item: string): string;
  stealFailed: string;
  scanKnown: string;
  scanNone(name: string): string;
  /** Un efecto `kill` contra un jefe final: no lo derrota, pero le quita una parte de la vida. */
  killFinal(name: string): string;
  noSummon: string;
  /** Un jefe que acaba de salir de un estado con `guardAfter` no se deja poner otro. */
  statusGuarded(name: string): string;
  /** `alone`: el equipo es una sola persona. */
  escaped(name: string, alone: boolean): string;
  escapeFailed: string;
}

/** Una mejora de magia: fracción del máximo, con un mínimo. */
export interface MpGain { frac: number; min: number }

export interface BattleRules {
  /** Daño extra que recibe un enemigo roto. */
  brokenMult: number;
  /** Daño que hacen los enemigos respecto de la fórmula común. */
  enemyDamage: number;
  /** Fórmula base del daño, antes del azar y los multiplicadores. Por defecto `power × max(1, 2 × ataque − defensa)`. */
  damageBase(power: number, atk: number, def: number): number;
  /** Azar del daño: `roll[0] + rng × roll[1]` (por defecto, de 0,9 a 1,1). */
  damageRoll: [number, number];
  critChance: number;
  critMult: number;
  weakMult: number;
  resistMult: number;
  /** Daño que recibe quien se defiende. */
  guardMult: number;
  /** Magia que recupera un integrante al defender, con el ataque básico y al empezar cada turno. */
  mpGuard: MpGain;
  /**
   * Desgaste de `mpGuard`: cada vez que un integrante recupera magia al defender, la siguiente en el mismo combate rinde
   * esta fracción de la anterior (0,5: 20 %, 10 %, 5 %...). Con 1 rinde siempre lo mismo.
   */
  mpGuardDecay: number;
  mpAttack: MpGain;
  mpTurn: MpGain;
  /** Un aliado caído se levanta solo tras estas rondas enteras en el suelo (sin banca), con esta fracción de su vida. */
  reviveRounds: number;
  revivePct: number;
  /** Con banca: ronda en que sale un caído al que nadie revivió, contada desde la de su caída. */
  benchLeave: number;
  /** Turnos propios de un jefe, tras salir de un estado con `guardAfter`, en que no se le puede volver a poner. */
  stunGuard: number;
  /** Las mejoras con esta duración o más son de todo el combate: sobreviven a una caída. */
  lastingTurns: number;
  /** Enemigos a la vez en el campo (los refuerzos no pasan de aquí). */
  maxFoes: number;
  /** Capas de mejora (o empeoramiento) por estadística y dirección, y el peso de cada una, de la más fuerte a la más débil. */
  maxStacks: number;
  stackWeight: number[];
  /** Lo menos que puede quedar una estadística con empeoramientos. */
  buffFloor: number;
  /** Capas de una mejora propia que un enemigo se pone antes de dejar de usarla. */
  enemyStacks: number;
  /** Azar del orden de la ronda: la agilidad se multiplica por `jitter[0] + rng × jitter[1]`. */
  orderJitter: [number, number];
  stealChance: number;
  /** Probabilidad de huir si el equipo es en promedio más rápido (`faster`) o no (`slower`). */
  escapeChance: { faster: number; slower: number };
  /** Probabilidad de que un jefe vaya por el aliado con menos vida. */
  bossFocusWeakest: number;
  /** Los enemigos no se curan (ni curan a un aliado) si todos están sobre esta fracción de su vida. */
  healBelow: number;
  /** Elemento con que se anota el daño de un efecto `kill`. */
  killElement: Element;
  /** Escudo de un enemigo que no trae uno propio. */
  shieldOf(def: EnemyDef, level: number): number;
  /** Tope de rondas: pasado esto, el combate se da por perdido. */
  maxRounds: number;
  text: BattleText;
}

/** Escudo por defecto: según el rango del jefe, o según el nivel (uno menos sin debilidades). */
export function defaultShield(def: EnemyDef, level: number): number {
  const rank = def.rank ?? (def.boss ? 'boss' : null);
  if (rank === 'mini') return 5;
  if (rank === 'boss') return 7;
  if (rank === 'final') return 9;
  return (level < 8 ? 2 : level < 18 ? 3 : 4) + (def.weak?.length ? 0 : -1);
}

export const DEFAULT_TEXT: BattleText = {
  stillBroken: n => `${n} sigue sin guardia.`,
  rises: n => `${n} se levanta.`,
  swap: (out, next) => `${out} sale del combate. Entra ${next}.`,
  taunt: n => `${n} llama la atención de los enemigos.`,
  nothingToSteal: 'No tiene nada que robar.',
  stole: item => `¡Robó ${item}!`,
  stealFailed: 'No logró robar nada.',
  scanKnown: 'Ya conoces todos sus puntos débiles.',
  scanNone: n => `${n} no tiene puntos débiles ni resistencias.`,
  killFinal: n => `${n} no se deja derrotar así nomás, pero lo sintió.`,
  noSummon: 'Nadie acude al llamado.',
  statusGuarded: n => `${n} no se deja aturdir otra vez tan pronto.`,
  escaped: (n, alone) => (alone ? `${n} escapó.` : 'El equipo escapó.'),
  escapeFailed: 'No se pudo escapar.',
};

/** Los mensajes del combate en inglés: `rules: { text: EN_TEXT }` en el catálogo. */
export const EN_TEXT: BattleText = {
  stillBroken: n => `${n} is still off guard.`,
  rises: n => `${n} gets back up.`,
  swap: (out, next) => `${out} leaves the battle. ${next} steps in.`,
  taunt: n => `${n} draws the enemies' attention.`,
  nothingToSteal: 'There is nothing to steal.',
  stole: item => `Stole ${item}!`,
  stealFailed: 'Could not steal anything.',
  scanKnown: 'You already know all its weak points.',
  scanNone: n => `${n} has no weaknesses or resistances.`,
  killFinal: n => `${n} won't go down that easily, but it felt that.`,
  noSummon: 'Nobody answers the call.',
  statusGuarded: n => `${n} won't be stunned again so soon.`,
  escaped: (n, alone) => (alone ? `${n} escaped.` : 'The party escaped.'),
  escapeFailed: 'Could not escape.',
};

export const DEFAULT_RULES: Readonly<BattleRules> = {
  brokenMult: 1.5,
  enemyDamage: 0.7,
  damageBase: (power, atk, def) => power * Math.max(1, atk * 2 - def),
  damageRoll: [0.9, 0.2],
  critChance: 0.05,
  critMult: 1.5,
  weakMult: 1.5,
  resistMult: 0.5,
  guardMult: 0.5,
  mpGuard: { frac: 0.2, min: 3 },
  mpGuardDecay: 1,
  mpAttack: { frac: 0.08, min: 1 },
  mpTurn: { frac: 0.03, min: 1 },
  reviveRounds: 3,
  revivePct: 0.25,
  benchLeave: 2,
  stunGuard: 1,
  lastingTurns: 99,
  maxFoes: 5,
  maxStacks: 3,
  // La segunda y la tercera capa suman menos que la primera: tres mejoras de x1,3 dan x1,53 y no x2,2.
  stackWeight: [1, 0.5, 0.25],
  buffFloor: 0.3,
  enemyStacks: 2,
  orderJitter: [0.85, 0.3],
  stealChance: 0.6,
  escapeChance: { faster: 0.8, slower: 0.5 },
  bossFocusWeakest: 0.35,
  healBelow: 0.75,
  killElement: 'dark',
  shieldOf: defaultShield,
  maxRounds: 200,
  text: DEFAULT_TEXT,
};

/** Reglas a medias: `text` también se puede dar a medias. */
export type RulesPatch = Partial<Omit<BattleRules, 'text'>> & { text?: Partial<BattleText> };

/** Junta las reglas de fábrica con los cambios de un juego y de un combate (los últimos mandan). */
export function resolveRules(...patches: (RulesPatch | undefined)[]): BattleRules {
  const out: BattleRules = { ...DEFAULT_RULES, text: { ...DEFAULT_TEXT } };
  for (const p of patches) {
    if (!p) continue;
    const { text, ...rest } = p;
    Object.assign(out, rest);
    if (text) Object.assign(out.text, text);
  }
  return out;
}

/** Cómo se comporta un estado. Los de fábrica son `DEFAULT_STATUSES`; un juego suma los suyos en el catálogo. */
export interface StatusDef {
  /** Nombre que ve el jugador (en minúsculas). */
  name: string;
  /** Quien lo tiene pierde su turno: el mensaje que se muestra. */
  skip?: (name: string) => string;
  /** No deja usar habilidades de magia. */
  blocksMagic?: boolean;
  /** Daño al final de cada turno: fracción de la vida máxima (`bossPct` para los jefes). Este daño no quita `wakesOnHit`. */
  dot?: { pct: number; bossPct?: number };
  /** Un golpe lo quita. */
  wakesOnHit?: boolean;
  /** Ponerlo interrumpe un ataque cargado. */
  interrupts?: boolean;
  /** A un jefe que sale de este estado no se le puede volver a poner por `stunGuard` turnos. */
  guardAfter?: boolean;
}

/**
 * Los estados de fábrica. El orden importa: si alguien tiene dos que hacen perder el turno, se muestra el primero.
 */
export const DEFAULT_STATUSES: Readonly<Record<string, StatusDef>> = {
  stun: { name: 'aturdimiento', skip: n => `${n} está aturdido.`, interrupts: true, guardAfter: true },
  sleep: { name: 'sueño', skip: n => `${n} duerme.`, wakesOnHit: true, interrupts: true },
  mute: { name: 'mudez', blocksMagic: true },
  poison: { name: 'veneno', dot: { pct: 0.06, bossPct: 0.02 } },
};

/** Los estados de fábrica con nombres y mensajes en inglés: `statuses: EN_STATUSES` en el catálogo. */
export const EN_STATUSES: Readonly<Record<string, StatusDef>> = {
  stun: { ...DEFAULT_STATUSES.stun, name: 'stun', skip: n => `${n} is stunned.` },
  sleep: { ...DEFAULT_STATUSES.sleep, name: 'sleep', skip: n => `${n} is asleep.` },
  mute: { ...DEFAULT_STATUSES.mute, name: 'silence' },
  poison: { ...DEFAULT_STATUSES.poison, name: 'poison' },
};
