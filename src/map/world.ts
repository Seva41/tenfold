// Lógica de un mapa por casillas, sin dibujo: qué página tiene cada evento, por dónde se puede pasar, qué evento se
// activa al hablar, al chocar o al pisar, bloques que se empujan, placas de presión, suelo resbaladizo, paseo al azar y
// combates al azar. La escena del juego (con Phaser) mueve los sprites y le pregunta todo esto; un bot sin gráficos
// puede usarla igual. Sin Phaser.
import type { CustomCmd, Dir, Encounter, EventPage, MapEvent, MapMeta } from '../events/dsl';
import { activePage, type EventState } from '../events/interp';
import { DELTA, DIRS, edgeBlocked, inBounds } from './grid';

/** Lo que el mapa necesita de un personaje (el jugador o un evento): su casilla y si atraviesa a los demás. */
export interface GridBody {
  x: number;
  y: number;
  dir: Dir;
  /** Atraviesa paredes y personajes (y los demás lo atraviesan a él). */
  through: boolean;
  /** A mitad de un paso. */
  moving: boolean;
}

/** Un evento del mapa con su página vigente. */
export interface LiveEvent<X extends CustomCmd = never, B extends GridBody = GridBody> {
  ev: MapEvent<X>;
  body: B;
  page: EventPage<X> | null;
  /** Borrado por un comando `erase` hasta salir del mapa. */
  erased: boolean;
  /** Cuándo da su próximo paso al azar (ms). */
  nextWander: number;
}

export interface MapWorldOptions {
  /** Región de suelo resbaladizo: quien entra sigue deslizándose en la misma dirección hasta chocar. */
  iceRegion?: number;
  /** El jugador atraviesa todo (por ejemplo, desde un menú de depuración). Se consulta en cada paso. */
  noclip?: () => boolean;
}

/** Una página que bloquea el paso (la que no se pisa ni se atraviesa; los bloques empujables siempre bloquean). */
export const isSolid = (page: Pick<EventPage, 'through' | 'priority' | 'push'> | null) => !!page && !page.through && (page.priority === 'same' || !!page.push);

/** Una página que hace algo al activarla con el botón. */
const acts = <X extends CustomCmd>(e: { page: EventPage<X> | null }) => e.page!.trigger === 'action' && e.page!.cmds.length > 0;

export class MapWorld<X extends CustomCmd = never, B extends GridBody = GridBody> {
  readonly events: LiveEvent<X, B>[] = [];

  constructor(readonly meta: MapMeta, readonly player: B, private readonly opts: MapWorldOptions = {}) {}

  /** Suma un evento del mapa con el cuerpo que lo representa. */
  add(ev: MapEvent<X>, body: B): LiveEvent<X, B> {
    const e: LiveEvent<X, B> = { ev, body, page: null, erased: false, nextWander: 0 };
    this.events.push(e);
    return e;
  }

  /**
   * Vuelve a elegir la página de cada evento y devuelve los que cambiaron (todos, con `force`), para que la escena
   * actualice su gráfico. También fija si cada uno se atraviesa.
   */
  refresh(state: Pick<EventState, 'check'>, map: number, force = false): LiveEvent<X, B>[] {
    const changed: LiveEvent<X, B>[] = [];
    for (const e of this.events) {
      const page = e.erased ? null : activePage(e.ev, state, map);
      if (page === e.page && !force) continue;
      e.page = page;
      e.body.through = !isSolid(page);
      changed.push(e);
    }
    return changed;
  }

  /** Borra un evento (hasta salir del mapa). Devuelve si existía. */
  erase(id: number): LiveEvent<X, B> | undefined {
    const e = this.byId(id);
    if (e) e.erased = true;
    return e;
  }

  byId(id: number) { return this.events.find(e => e.ev.id === id); }

  /** Eventos con página vigente en una casilla. */
  eventsAt(x: number, y: number) { return this.events.filter(e => e.page && e.body.x === x && e.body.y === y); }

  regionAt(x: number, y: number) { return this.meta.regions[y * this.meta.width + x] ?? 0; }

  /** `who` puede dar un paso desde (x, y) hacia `dir`: ni la colisión, ni un evento sólido, ni el jugador lo impiden. */
  passable(x: number, y: number, dir: Dir, who: B): boolean {
    const [dx, dy] = DELTA[dir], nx = x + dx, ny = y + dy;
    if (!inBounds(this.meta, nx, ny)) return false;
    if (who.through || (who === this.player && this.opts.noclip?.())) return true;
    if (edgeBlocked(this.meta, x, y, dir)) return false;
    if (this.events.some(e => e.page && !e.body.through && e.body !== who && e.body.x === nx && e.body.y === ny)) return false;
    if (who !== this.player && this.player.x === nx && this.player.y === ny) return false;
    return true;
  }

  /**
   * El evento automático que tiene que correr ahora (tienen prioridad sobre todo lo demás). `skip` deja fuera algunos
   * (los que fallaron).
   */
  autoEvent(skip?: (e: LiveEvent<X, B>) => boolean) { return this.events.find(e => e.page?.trigger === 'auto' && !skip?.(e)); }
  /** Los eventos en paralelo vigentes. */
  parallelEvents() { return this.events.filter(e => e.page?.trigger === 'parallel'); }

  /**
   * A quién le habla el jugador al apretar el botón: un evento bajo sus pies que no bloquea, el de enfrente o, a través
   * de un mostrador, el del otro lado (`counter`). Solo cuentan las páginas que hacen algo: una vacía (un personaje que
   * ya se fue) no tapa al que está detrás.
   */
  actionTarget(): { e: LiveEvent<X, B>; x: number; y: number; counter: boolean } | null {
    const p = this.player, [dx, dy] = DELTA[p.dir], w = this.meta.width;
    const here = this.eventsAt(p.x, p.y).find(e => acts(e) && e.page!.priority !== 'same');
    if (here) return { e: here, x: p.x, y: p.y, counter: false };
    let x = p.x + dx, y = p.y + dy;
    let front = this.eventsAt(x, y).find(e => acts(e));
    let counter = false;
    if (!front && inBounds(this.meta, x, y) && this.meta.counter[y * w + x]) {
      x += dx; y += dy;
      front = this.eventsAt(x, y).find(e => acts(e));
      counter = true;
    }
    return front ? { e: front, x, y, counter } : null;
  }

  /** Evento sólido de contacto contra el que el jugador choca al intentar avanzar hacia `dir`. */
  bumpTarget(dir: Dir) {
    const [dx, dy] = DELTA[dir], p = this.player;
    return this.eventsAt(p.x + dx, p.y + dy).find(e => e.page!.trigger === 'touch' && e.page!.priority === 'same');
  }

  /** Evento de contacto que se activa al pisar (x, y). */
  touchAt(x: number, y: number) {
    return this.eventsAt(x, y).find(e => e.page!.trigger === 'touch' && e.page!.priority !== 'same');
  }

  /**
   * Bloque que el jugador empuja al avanzar hacia `dir`, si puede moverse: uno que no se está moviendo, con la casilla
   * siguiente libre y que no quede en una salida ni a su lado (taparía la única puerta).
   */
  pushTarget(dir: Dir) {
    const [dx, dy] = DELTA[dir], p = this.player;
    const block = this.eventsAt(p.x + dx, p.y + dy).find(e => e.page!.push);
    if (!block || block.body.moving || !this.passable(block.body.x, block.body.y, dir, block.body)) return undefined;
    return this.nearExit(block.body.x + dx, block.body.y + dy) ? undefined : block;
  }

  /** Hay bloques que se empujan en este mapa. */
  hasBlocks() { return this.events.some(e => e.page?.push); }

  /** (x, y) es una salida (un evento de contacto que transfiere) o está al lado de una. */
  nearExit(x: number, y: number) {
    return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.eventsAt(x + dx, y + dy)
      .some(e => e.page!.trigger === 'touch' && e.page!.cmds.some(c => c.t === 'transfer')));
  }

  /** Nombres de los grupos de placas de presión que tienen todas sus placas cubiertas por un bloque. */
  platesDone(): string[] {
    const groups = new Map<string, boolean>();
    for (const e of this.events) {
      const name = e.page?.plate;
      if (!name) continue;
      const covered = this.events.some(b => b.page?.push && b.body.x === e.body.x && b.body.y === e.body.y);
      groups.set(name, (groups.get(name) ?? true) && covered);
    }
    return [...groups].filter(([, done]) => done).map(([name]) => name);
  }

  /** Quien está en (x, y) mirando a `dir` sigue deslizándose: suelo resbaladizo, paso libre y nada que pisar ahí. */
  slides(x: number, y: number, dir: Dir, who: B = this.player): boolean {
    return this.opts.iceRegion !== undefined && this.regionAt(x, y) === this.opts.iceRegion && this.passable(x, y, dir, who)
      && !this.eventsAt(x, y).some(e => e.page!.trigger === 'touch');
  }

  /**
   * Eventos que pasean al azar y a los que les toca dar un paso a la hora `time` (ms), con la dirección elegida.
   * `pause(rng)` es la espera hasta el paso siguiente (por defecto, de 0,9 a 2,5 s).
   */
  wanderers(time: number, rng: () => number = Math.random, pause = (r: () => number) => 900 + r() * 1600): { e: LiveEvent<X, B>; dir: Dir }[] {
    const out: { e: LiveEvent<X, B>; dir: Dir }[] = [];
    for (const e of this.events) {
      if (e.page?.move !== 'random' || e.body.moving || time < e.nextWander) continue;
      e.nextWander = time + pause(rng);
      const dir = DIRS[Math.floor(rng() * 4)];
      if (this.passable(e.body.x, e.body.y, dir, e.body)) out.push({ e, dir });
    }
    return out;
  }
}

/**
 * Cuenta regresiva de los combates al azar. Cada paso descuenta `step(cuánto)`; al llegar a cero toca un combate y se
 * vuelve a sortear (`reset`) con la frecuencia del mapa: en promedio, uno cada `encounterStep` pasos.
 */
export class EncounterCounter {
  count = 0;
  constructor(private readonly rng: () => number = Math.random) {}
  /** `encounterStep`: pasos promedio entre combates (al menos `min`). */
  reset(encounterStep: number, min = 20) {
    const base = Math.max(min, encounterStep);
    this.count = 1 + Math.floor(this.rng() * base) + Math.floor(this.rng() * base);
  }
  /** Descuenta un paso (`amount`: más en la maleza, por ejemplo). Devuelve true si toca un combate. */
  step(amount = 1): boolean {
    this.count -= amount;
    return this.count <= 0;
  }
}

/** Elige un grupo de los combates al azar de un mapa según su peso, entre los que valen en esa región. */
export function pickEncounter(list: Encounter[], region: number, rng: () => number = Math.random): Encounter | null {
  const valid = list.filter(e => !e.regions.length || e.regions.includes(region));
  if (!valid.length) return null;
  let r = rng() * valid.reduce((a, e) => a + e.weight, 0);
  return valid.find(e => (r -= e.weight) <= 0) ?? valid[0];
}
