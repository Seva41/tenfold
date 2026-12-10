// Ajustes que valen para todas las partidas (volúmenes, controles, pantalla...): se guardan en localStorage, aparte de
// las partidas, y se revisan al leerlos. Cada juego define los suyos con `createSettings`.

export interface Settings<T extends object> {
  /** Los valores vigentes (no reemplazar el objeto: se cambian con `set`). */
  readonly data: T;
  /** Cambia un ajuste, lo guarda y avisa a quienes escuchan (el audio ajusta sus volúmenes al momento). */
  set<K extends keyof T>(k: K, v: T[K]): void;
  /** Vuelve a los valores de fábrica, los guarda y avisa. */
  reset(): void;
  onChange(f: () => void): void;
}

/**
 * Ajustes guardados en `localStorage` con la clave `key`. `sanitize` recibe lo guardado (cualquier cosa: un JSON roto,
 * otra versión, algo editado a mano) y devuelve valores válidos; si no hay nada guardado o no se puede leer, recibe null.
 */
export function createSettings<T extends object>(key: string, defaults: T, sanitize: (saved: unknown) => T): Settings<T> {
  const read = (): T => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      return sanitize(raw ? JSON.parse(raw) : null);
    } catch { return { ...defaults }; }
  };
  const listeners: (() => void)[] = [];
  const data = read();
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* sin almacenamiento: vale solo esta sesión */ }
    listeners.forEach(f => f());
  };
  return {
    data,
    set(k, v) { data[k] = v; save(); },
    reset() { Object.assign(data, defaults); save(); },
    onChange(f) { listeners.push(f); },
  };
}
