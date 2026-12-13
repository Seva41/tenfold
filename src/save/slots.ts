// Ranuras de guardado en `localStorage` (u otro almacenamiento con la misma forma): cada ranura es la clave
// `prefix + número` con `{ savedAt, data }`. Lo leído se guarda en memoria y se vuelve a leer solo si cambió: los menús
// consultan las ranuras a cada rato y una partida puede pesar cientos de KB. Sin Phaser.

/** Lo que las ranuras necesitan del almacenamiento (`localStorage` lo cumple). */
export interface SlotStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Una ranura leída. `data` viene tal como se guardó, sin revisar: no modificarlo (es el de la memoria). */
export interface SlotInfo<T> { slot: number; savedAt: number; data: T }

export interface SaveSlotsConfig {
  /** Comienzo de la clave de cada ranura (por ejemplo, `'mijuego.save.'`). */
  prefix: string;
  /** Números de las ranuras, en el orden en que se muestran. */
  slots: number[];
  /** Ranura del autoguardado, si hay. */
  autoSlot?: number;
  /** Por defecto, `localStorage` (si no existe, ninguna ranura tiene nada y guardar falla). */
  storage?: SlotStorage;
  /** Reloj, para las pruebas (por defecto `Date.now`). */
  now?: () => number;
}

export interface SaveSlots<T> {
  readonly slots: readonly number[];
  /** La ranura, o null si está vacía o no se puede leer. */
  read(slot: number): SlotInfo<T> | null;
  /** Guarda; devuelve false si no se pudo (almacenamiento lleno o bloqueado). */
  write(slot: number, data: T): boolean;
  remove(slot: number): boolean;
  /** La ranura guardada más reciente, o -1 si no hay ninguna. */
  latest(): number;
  /** Hay alguna ranura con partida. */
  any(): boolean;
  /**
   * El autoguardado es más nuevo que todas las demás ranuras: tiene avance que no está en ninguna otra, y empezar o
   * cargar otra partida lo reemplazaría en el próximo autoguardado.
   */
  autosaveAtRisk(): boolean;
}

export function createSaveSlots<T>(cfg: SaveSlotsConfig): SaveSlots<T> {
  const store = (): SlotStorage | null => cfg.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  const now = cfg.now ?? Date.now;
  const cache = new Map<number, { raw: string; info: SlotInfo<T> | null }>();
  const key = (n: number) => cfg.prefix + n;

  const read = (slot: number): SlotInfo<T> | null => {
    let raw: string | null;
    try { raw = store()?.getItem(key(slot)) ?? null; } catch { return null; }
    if (raw === null) { cache.delete(slot); return null; }
    const hit = cache.get(slot);
    if (hit && hit.raw === raw) return hit.info;
    let info: SlotInfo<T> | null = null;
    try {
      const v = JSON.parse(raw) as { savedAt?: unknown; data?: T };
      // `savedAt` finito: una ranura editada con Infinity sería siempre la más nueva.
      const at = typeof v?.savedAt === 'number' && Number.isFinite(v.savedAt) ? Math.max(0, v.savedAt) : 0;
      if (v && typeof v === 'object' && v.data !== undefined) info = { slot, savedAt: at, data: v.data };
    } catch { /* ilegible: cuenta como vacía */ }
    cache.set(slot, { raw, info });
    return info;
  };

  const self: SaveSlots<T> = {
    slots: cfg.slots,
    read,
    write(slot, data) {
      try {
        const s = store();
        if (!s) return false;
        s.setItem(key(slot), JSON.stringify({ savedAt: now(), data }));
        return true;
      } catch { return false; }
    },
    remove(slot) {
      try { store()?.removeItem(key(slot)); cache.delete(slot); return true; } catch { return false; }
    },
    latest() {
      let best = -1, at = -1;
      for (const n of cfg.slots) {
        const info = read(n);
        if (info && info.savedAt > at) { best = n; at = info.savedAt; }
      }
      return best;
    },
    any: () => self.latest() >= 0,
    autosaveAtRisk() {
      if (cfg.autoSlot === undefined) return false;
      const auto = read(cfg.autoSlot);
      return !!auto && cfg.slots.every(n => n === cfg.autoSlot || (read(n)?.savedAt ?? -1) < auto.savedAt);
    },
  };
  return self;
}

/**
 * Cambios sin guardar: `mark()` anota cómo quedó la partida al guardar o cargar y `clean()` dice si sigue igual.
 * `snapshot` es la partida en texto, sin lo que cambia solo (por ejemplo, el tiempo de juego).
 */
export function dirtyTracker(snapshot: () => string) {
  let saved: string | null = null;
  return {
    mark() { saved = snapshot(); },
    forget() { saved = null; },
    clean: () => saved !== null && saved === snapshot(),
  };
}
