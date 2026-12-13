// Revisión de datos guardados: una partida o unos ajustes leídos de `localStorage` pueden venir dañados, ser de otra
// versión o estar editados a mano. Estas funciones dejan pasar solo valores del tipo esperado y nunca copian claves que
// cambien el prototipo de un objeto o tapen sus métodos. Sin Phaser.

/**
 * Claves que, copiadas a un objeto, le cambian el prototipo o tapan lo que hereda: `__proto__`, `prototype` y todo lo
 * que un objeto común hereda de `Object.prototype` (`constructor`, `hasOwnProperty`, `toString`...).
 */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(['__proto__', 'prototype', ...Object.getOwnPropertyNames(Object.prototype)]);

/**
 * El valor de una clave propia de `o`, o undefined. Para buscar en un registro por un nombre que viene de afuera: con
 * `o[k]`, un nombre como `constructor` o `toString` devuelve lo que el objeto hereda (una función, que cuenta como verdadero).
 */
export const own = <T>(o: Readonly<Record<string, T>> | null | undefined, k: string): T | undefined =>
  (o && Object.hasOwn(o, k) ? o[k] : undefined);

export const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Un número finito, cero o más. */
export const count = (v: unknown): v is number => finite(v) && v >= 0;
export const isPrimitive = (v: unknown): v is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof v);
export const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');

/** El número, o `def` si no es un número finito. */
export const num = (v: unknown, def: number) => (finite(v) ? v : def);
/** Un entero entre `min` y `max` (redondeado y recortado), o `def` si no es un número. */
export const int = (v: unknown, min: number, max: number, def: number) => (finite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def);
/** Una coordenada o un id de mapa: entero, cero o más. */
export const tile = (v: unknown) => Math.max(0, Math.floor(num(v, 0)));
export const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
/** Un texto no vacío (recortado a `max` caracteres, sin partir un carácter en dos), o `def`. */
export const str = (v: unknown, def: string, max = Infinity) => {
  if (typeof v !== 'string' || !v.trim()) return def;
  if (v.length <= max) return v;
  // Si el corte cae entre las dos mitades de un emoji u otro carácter fuera del plano básico, se corta antes.
  const cut = v.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
};
/** Uno de los valores de `list`, o `def`. */
export const oneOf = <T>(list: readonly T[], v: unknown, def: T): T => (list.includes(v as T) ? v as T : def);
/** Los números finitos de una lista (una lista vacía si no lo es). */
export const numList = (v: unknown): number[] => (Array.isArray(v) ? v.filter(finite) : []);

/** Una clave que se puede copiar a un objeto común (no está en `UNSAFE_KEYS`). */
export const safeKey = (k: string) => !UNSAFE_KEYS.has(k);

/** Copia un registro guardado: solo claves propias y seguras, y valores que pasan `ok` (transformados con `map`). */
export function record<T, U = T>(v: unknown, ok: (x: unknown) => x is T, map: (x: T) => U = x => x as unknown as U): Record<string, U> {
  const out: Record<string, U> = {};
  if (!isRecord(v)) return out;
  for (const [k, x] of Object.entries(v)) if (!UNSAFE_KEYS.has(k) && ok(x)) out[k] = map(x);
  return out;
}
