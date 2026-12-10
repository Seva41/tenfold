// Lenguaje declarativo de eventos: páginas con condiciones y listas de comandos (diálogos, elecciones, interruptores,
// transferencias, combates, tiendas...). Un juego suma sus propios comandos con el parámetro `X` de `Cmd`, `EventPage`
// y `MapEvent`, y los resuelve en `Ctx.custom` (interp.ts).

export type Dir = 'down' | 'left' | 'right' | 'up';

/** Comparación de números en las condiciones. */
export type CmpOp = '==' | '>=' | '<=' | '>' | '<' | '!=';

export type Cond =
  | { k: 'flag'; name: string; v: boolean }
  | { k: 'var'; name: string; op: CmpOp; v: number }
  /** Oro del grupo. */
  | { k: 'gold'; op: CmpOp; v: number }
  | { k: 'self'; key: string; v: boolean }
  | { k: 'actor'; id: string; v: boolean }
  /** El integrante está en el equipo activo (no en la reserva). */
  | { k: 'active'; id: string; v: boolean }
  | { k: 'item'; id: string; v: boolean }
  /** Se cumplen todas (`all`) o alguna (`any`). */
  | { k: 'all' | 'any'; of: Cond[] }
  | { k: 'not'; c: Cond };

/** Objetivo de un comando: el jugador, el evento actual o un evento por id. */
export type Target = 'player' | 'this' | number;

export type RouteStep =
  | { m: 'move'; dir: Dir }
  | { m: 'forward' }
  | { m: 'turn'; dir: Dir }
  | { m: 'wait'; frames: number }
  | { m: 'through'; v: boolean }
  | { m: 'transparent'; v: boolean }
  | { m: 'dirfix'; v: boolean };

/** Un comando propio de un juego: el motor no lo conoce y se lo pasa a `Ctx.custom`. */
export interface CustomCmd { t: string }

export type SayCmd = {
  t: 'say'; who?: string; face?: string; pos?: 'top' | 'middle' | 'bottom'; dim?: boolean; text: string;
  /** Lo pone el intérprete cuando sigue una elección: el último cuadro queda a la vista mientras se elige. */
  hold?: boolean;
};
export type EffectCmd =
  | { t: 'tint'; rgb: [number, number, number]; frames: number }
  | { t: 'flash'; frames: number }
  | { t: 'shake'; frames: number }
  | { t: 'transparent'; v: boolean }
  | { t: 'audio'; kind: 'bgm' | 'bgs' | 'me' | 'se' | 'fadebgs'; name: string };

/** Los comandos que el motor conoce. */
export type CoreCmd<X extends CustomCmd = never> =
  | SayCmd
  | EffectCmd
  | { t: 'choice'; options: string[]; branches: Cmd<X>[][]; cancel?: number }
  | { t: 'if'; cond: Cond; then: Cmd<X>[]; else?: Cmd<X>[] }
  | { t: 'flag'; name: string; v: boolean }
  | { t: 'self'; key: string; v: boolean }
  /** `div` redondea hacia abajo; `rand` deja un entero al azar de `v` a `max` (ambos incluidos). */
  | { t: 'var'; name: string; op: 'set' | 'add' | 'sub' | 'mul' | 'div' | 'mod'; v: number }
  | { t: 'var'; name: string; op: 'rand'; v: number; max: number }
  /** Repite `cmds` hasta un `break` (o un `exit`). `max`: tope de vueltas, por seguridad (por defecto 10000). */
  | { t: 'loop'; cmds: Cmd<X>[]; max?: number }
  /** Sale del `loop` más cercano (fuera de un bucle, termina la lista en curso). */
  | { t: 'break' }
  | { t: 'gold'; n: number }
  | { t: 'item'; id: string; n: number }
  | { t: 'party'; actor: string; add: boolean }
  | { t: 'transfer'; map: number; x: number; y: number; dir?: Dir }
  | { t: 'route'; target: Target; steps: RouteStep[]; wait: boolean }
  | { t: 'balloon'; target: Target; id: number }
  | { t: 'erase' }
  | { t: 'exit' }
  | { t: 'wait'; frames: number }
  /** Ramas opcionales según cómo terminó: `win`, `lose` (solo si `canLose`) y `escape` (solo si `canEscape`). */
  | { t: 'battle'; troop: string; canEscape: boolean; canLose: boolean; win?: Cmd<X>[]; lose?: Cmd<X>[]; escape?: Cmd<X>[] }
  /** `cond`: ese objeto solo se vende si se cumple (el catálogo crece con la historia). */
  | { t: 'shop'; goods: { id: string; price?: number; cond?: Cond }[] }
  | { t: 'name'; actor: string; max: number }
  | { t: 'hp'; n: number; allowDeath: boolean }
  | { t: 'healAll' }
  | { t: 'save' }
  /** Créditos finales. */
  | { t: 'credits' }
  /** Tutorial: una ficha que explica una mecánica (una sola vez por partida: queda el interruptor `Tutorial_<id>`). */
  | { t: 'tutorial'; id: string };

/** Un comando: uno del motor o uno propio del juego (`X`). */
export type Cmd<X extends CustomCmd = never> = CoreCmd<X> | X;

export type Graphic =
  | { kind: 'none' }
  | { kind: 'char'; key: string; dir: Dir }
  | { kind: 'tile'; gid: number };

export interface EventPage<X extends CustomCmd = never> {
  conds: Cond[];
  graphic: Graphic;
  /** action: botón; touch: contacto; auto: se ejecuta sola; parallel: en paralelo. */
  trigger: 'action' | 'touch' | 'auto' | 'parallel';
  /** below: se puede pisar; same: bloquea; above: se dibuja encima. */
  priority: 'below' | 'same' | 'above';
  through: boolean;
  move: 'fixed' | 'random';
  cmds: Cmd<X>[];
  /** Bloque empujable: al chocar con él avanza una casilla si puede. */
  push?: boolean;
  /** Placa de presión: cuando todas las placas del mismo nombre tienen un bloque encima, se activa ese flag. */
  plate?: string;
}

export interface MapEvent<X extends CustomCmd = never> {
  id: number;
  name: string;
  x: number;
  y: number;
  pages: EventPage<X>[];
}

export interface Encounter {
  troop: string;
  weight: number;
  regions: number[];
}

export interface MapMeta {
  id: number;
  name: string;
  width: number;
  height: number;
  bgm: string;
  bgs: string;
  disableDash: boolean;
  encounterStep: number;
  encounters: Encounter[];
  /** Máscara por casilla: 1 abajo, 2 izquierda, 4 derecha, 8 arriba bloqueados. */
  collision: number[];
  /** 1 si la casilla es un mostrador (se puede hablar a través). */
  counter: number[];
  regions: number[];
  /** Casillas con maleza pisable (arbustos, flores, matas): ahí los combates al azar son más frecuentes. */
  brush?: number[];
  /** Nivel de los enemigos comunes; si falta, lo decide el juego (por ejemplo, con una tabla por zona). */
  level?: number;
}
