// Ajustes guardados: se revisan al leerlos, se guardan al cambiarlos y avisan a quien escucha.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSettings } from '../src/platform/settings';

type Opts = { volume: number; mute: boolean };
const DEF: Opts = { volume: 8, mute: false };
const sanitize = (v: unknown): Opts => {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof Opts, unknown>>;
  return {
    volume: typeof o.volume === 'number' && o.volume >= 0 && o.volume <= 10 ? Math.round(o.volume) : DEF.volume,
    mute: o.mute === true,
  };
};

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
  };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

describe('ajustes', () => {
  it('sin nada guardado, o con algo roto, quedan los de fábrica', () => {
    expect(createSettings('t', DEF, sanitize).data).toEqual(DEF);
    store.set('t', '{roto');
    expect(createSettings('t', DEF, sanitize).data).toEqual(DEF);
    store.set('t', JSON.stringify({ volume: 99, mute: 'sí' }));
    expect(createSettings('t', DEF, sanitize).data).toEqual(DEF);
  });

  it('lee lo guardado, guarda al cambiar y avisa', () => {
    store.set('t', JSON.stringify({ volume: 3, mute: true }));
    const s = createSettings('t', DEF, sanitize);
    expect(s.data).toEqual({ volume: 3, mute: true });
    let calls = 0;
    s.onChange(() => calls++);
    s.set('volume', 5);
    expect(JSON.parse(store.get('t')!)).toEqual({ volume: 5, mute: true });
    s.reset();
    expect(s.data).toEqual(DEF);
    expect(calls).toBe(2);
  });

  it('sin almacenamiento funciona igual durante la sesión', () => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
    const s = createSettings('t', DEF, sanitize);
    s.set('mute', true);
    expect(s.data.mute).toBe(true);
  });
});
