// Datos guardados: revisión de valores y ranuras de guardado.
import { describe, expect, it } from 'vitest';
import { bool, count, int, isRecord, num, numList, oneOf, own, record, safeKey, str, tile, UNSAFE_KEYS } from '../src/save/sanitize';
import { createSaveSlots, dirtyTracker, type SlotStorage } from '../src/save/slots';

function memory(): SlotStorage & { reads: number; map: Map<string, string> } {
  const map = new Map<string, string>();
  const s = {
    reads: 0, map,
    getItem(k: string) { s.reads++; return map.get(k) ?? null; },
    setItem(k: string, v: string) { map.set(k, v); },
    removeItem(k: string) { map.delete(k); },
  };
  return s;
}

describe('revisión de datos guardados', () => {
  it('números, textos, listas y valores permitidos', () => {
    expect(num('3', 1)).toBe(1);
    expect(num(NaN, 1)).toBe(1);
    expect(int(12.6, 0, 10, 5)).toBe(10);
    expect(int(-1, 0, 10, 5)).toBe(0);
    expect(int(undefined, 0, 10, 5)).toBe(5);
    expect(tile(-3)).toBe(0);
    expect(tile(4.7)).toBe(4);
    expect(bool('true', false)).toBe(false);
    expect(str('   ', 'x')).toBe('x');
    expect(str('abcdef', 'x', 3)).toBe('abc');
    expect(oneOf(['a', 'b'] as const, 'c', 'a')).toBe('a');
    expect(numList([1, 'x', Infinity, 2])).toEqual([1, 2]);
    expect(isRecord([])).toBe(false);
  });

  it('un registro guardado no cambia prototipos ni deja valores de otro tipo', () => {
    const raw = JSON.parse('{"pocion": 3, "malo": -1, "texto": "x", "__proto__": {"hack": 1}, "constructor": 5}');
    const out = record(raw, count);
    expect(out).toEqual({ pocion: 3 });
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
  });
});

describe('claves heredadas', () => {
  it('un registro guardado no tapa lo que un objeto hereda', () => {
    const raw = JSON.parse('{"llave": true, "hasOwnProperty": true, "toString": true, "valueOf": 1, "isPrototypeOf": true, "__defineGetter__": true}');
    const out = record(raw, (x): x is unknown => true);
    expect(Object.keys(out)).toEqual(['llave']);
    expect(Object.hasOwn(out, 'llave')).toBe(true);
    for (const k of Object.getOwnPropertyNames(Object.prototype)) expect(UNSAFE_KEYS.has(k) && !safeKey(k)).toBe(true);
    expect(safeKey('pocion')).toBe(true);
  });

  it('own solo devuelve claves propias', () => {
    const o: Record<string, number> = { a: 1 };
    expect(own(o, 'a')).toBe(1);
    expect(own(o, 'constructor')).toBeUndefined();
    expect(own(o, 'toString')).toBeUndefined();
    expect(own(undefined, 'a')).toBeUndefined();
  });

  it('str no parte un carácter en dos', () => {
    expect(str('ab😀', '', 3)).toBe('ab');
    expect(str('ab😀', '', 4)).toBe('ab😀');
  });
});

describe('ranuras de guardado', () => {
  it('guarda, lee, borra y sabe cuál es la más reciente', () => {
    let t = 100;
    const store = memory();
    const slots = createSaveSlots<{ n: number }>({ prefix: 'j.', slots: [0, 1, 2], autoSlot: 0, storage: store, now: () => t });
    expect(slots.any()).toBe(false);
    expect(slots.latest()).toBe(-1);
    slots.write(1, { n: 1 }); t = 200;
    slots.write(2, { n: 2 });
    expect(slots.read(2)).toEqual({ slot: 2, savedAt: 200, data: { n: 2 } });
    expect(slots.latest()).toBe(2);
    expect(slots.autosaveAtRisk()).toBe(false);
    t = 300; slots.write(0, { n: 0 });
    expect(slots.autosaveAtRisk()).toBe(true);
    t = 400; slots.write(1, { n: 11 });
    expect(slots.autosaveAtRisk()).toBe(false);
    expect(slots.remove(1)).toBe(true);
    expect(slots.read(1)).toBeNull();
    expect(store.map.has('j.1')).toBe(false);
  });

  it('una ranura ilegible cuenta como vacía y las partidas de antes se leen', () => {
    const store = memory();
    store.map.set('j.1', '{roto');
    store.map.set('j.2', JSON.stringify({ savedAt: 5, data: { viejo: true } }));
    const slots = createSaveSlots({ prefix: 'j.', slots: [1, 2], storage: store });
    expect(slots.read(1)).toBeNull();
    expect(slots.read(2)?.data).toEqual({ viejo: true });
  });

  it('una fecha que no es un número finito cuenta como la más vieja', () => {
    const store = memory();
    store.map.set('j.1', '{"savedAt": 1e999, "data": 1}');
    store.map.set('j.2', JSON.stringify({ savedAt: 'mañana', data: 2 }));
    store.map.set('j.3', JSON.stringify({ savedAt: 10, data: 3 }));
    const slots = createSaveSlots({ prefix: 'j.', slots: [1, 2, 3], autoSlot: 1, storage: store });
    expect(slots.read(1)?.savedAt).toBe(0);
    expect(slots.read(2)?.savedAt).toBe(0);
    expect(slots.latest()).toBe(3);
    expect(slots.autosaveAtRisk()).toBe(false);
  });

  it('no vuelve a interpretar una ranura que no cambió', () => {
    const store = memory();
    const slots = createSaveSlots<{ n: number }>({ prefix: 'j.', slots: [1], storage: store });
    slots.write(1, { n: 1 });
    const a = slots.read(1), b = slots.read(1);
    expect(a).toBe(b);
    store.map.set('j.1', JSON.stringify({ savedAt: 9, data: { n: 2 } }));
    expect(slots.read(1)?.data).toEqual({ n: 2 });
  });

  it('sin almacenamiento, guardar falla sin romper nada', () => {
    const bad: SlotStorage = { getItem: () => null, setItem: () => { throw new Error('lleno'); }, removeItem: () => {} };
    const slots = createSaveSlots({ prefix: 'j.', slots: [1], storage: bad });
    expect(slots.write(1, {})).toBe(false);
  });

  it('cambios sin guardar', () => {
    let state = 'a';
    const d = dirtyTracker(() => state);
    expect(d.clean()).toBe(false);
    d.mark();
    expect(d.clean()).toBe(true);
    state = 'b';
    expect(d.clean()).toBe(false);
    d.forget();
    state = 'a';
    expect(d.clean()).toBe(false);
  });
});
