// Herramientas de desarrollo: verificador de mapas, autotile, sintetizador y recorrido automático.
import { describe, expect, it } from 'vitest';
import { pickBlob, readTemplate, reduce, seamError, N, E, S, W, NE, type Pixels } from '../src/dev/autotile';
import { arrivalsOf, lintMap, reachable } from '../src/dev/lint';
import { headlessHost, progress, Walker, type WalkState } from '../src/dev/walker';
import { note, SR, wav16 } from '../src/audio/synth';
import type { Cond, EventPage, MapEvent } from '../src/events/dsl';
import { activePage, checkCond, run } from '../src/events/interp';

const page = (p: Partial<EventPage>): EventPage => ({ conds: [], graphic: { kind: 'none' }, trigger: 'action', priority: 'same', through: false, move: 'fixed', cmds: [], ...p } as EventPage);
const ev = (id: number, x: number, y: number, pages: EventPage[]): MapEvent => ({ id, name: `EV${id}`, x, y, pages });

describe('verificador de mapas', () => {
  // 5×3: un muro en la columna 2 (bloquea sus cuatro lados).
  const W5 = 5, H3 = 3, col = Array.from({ length: 15 }, (_, k) => (k % 5 === 2 ? 15 : 0));

  it('sabe hasta dónde se camina', () => {
    const r = reachable(col, W5, H3, [[0, 1]]);
    expect([...r].filter(Boolean)).toHaveLength(6);
    expect(r[3]).toBe(0);
  });

  it('reporta lo que no se alcanza y los bordes abiertos', () => {
    const events = [ev(1, 4, 1, [page({ cmds: [{ t: 'say', text: 'hola' }] })]), ev(2, 0, 0, [page({ trigger: 'touch', priority: 'below', cmds: [{ t: 'transfer', map: 2, x: 0, y: 0 }] })])];
    const arrivals = arrivalsOf(new Map([[1, events]]), { map: 1, x: 0, y: 1 });
    expect(arrivals.get(2)).toEqual([[0, 0]]);
    const problems = lintMap({ id: 1, width: W5, height: H3, collision: col, events, arrivals: arrivals.get(1)! });
    expect(problems.map(p => p.kind)).toEqual(['evento de acción inalcanzable', 'borde abierto sin transferencia']);
  });
});

describe('autotile', () => {
  /** Una plantilla de 2 piezas de 16×16: una llena y otra solo con la mitad de arriba. */
  const img: Pixels = (() => {
    const w = 32, h = 16, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 16 || y < 8) data.set([200, 100, 50, 255], (y * w + x) * 4);
    return { width: w, height: h, data };
  })();

  it('lee las conexiones de cada pieza y elige la más parecida', () => {
    const t = readTemplate(img, 0, 0, null, 2, 1, 100);
    // La de arriba: solo el lado norte (los costados son terreno justo hasta la mitad, que no alcanza).
    expect(t.map(x => x.sig)).toEqual([reduce(N | E | S | W | 0xf0), N]);
    expect(pickBlob(t, N | NE)).toBe(t[1]);
    expect(pickBlob(t, 0xff)).toBe(t[0]);
  });

  it('mide la diferencia entre dos líneas', () => {
    expect(seamError([10, 10, 10, 255], [10, 10, 10, 255])).toBe(0);
    expect(seamError([0, 0, 0, 255], [30, 30, 30, 255])).toBe(30);
  });
});

describe('sintetizador', () => {
  it('es determinista y arma un WAV válido', () => {
    const make = () => { const b = new Float32Array(SR / 4); note(b, { wave: 'pulse', gain: 0.5 } as never, 0, 0.2, 69); return b; };
    const a = make(), b = make();
    expect(a).toEqual(b);
    expect(a.some(v => v !== 0)).toBe(true);
    const wav = wav16(a);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe('RIFF');
    expect(new DataView(wav.buffer).getUint32(40, true)).toBe(a.length * 2);
  });
});

describe('recorrido automático', () => {
  class St implements WalkState {
    map = 1; x = 0; y = 1; dir = 'down' as const;
    flags: Record<string, boolean> = {}; vars: Record<string, number> = {}; self: Record<string, boolean> = {};
    items: Record<string, number> = {}; party = ['heroe']; reserve: string[] = [];
    check(c: Cond, map: number, event: number) { return checkCond(c, this, map, event); }
    addGold() {}
    addItem(id: string, n: number) { this.items[id] = (this.items[id] ?? 0) + n; }
    join(a: string) { this.party.push(a); }
    leave(a: string) { this.party = this.party.filter(x => x !== a); }
  }
  const json = (s: St) => ({ ...s });
  const restore = (d: ReturnType<typeof json>) => Object.assign(new St(), JSON.parse(JSON.stringify(d)));

  it('habla, cruza al otro mapa y termina la historia', async () => {
    const col = new Array(9).fill(0);
    const events = new Map<number, MapEvent[]>([
      [1, [ev(1, 2, 1, [page({ cmds: [{ t: 'item', id: 'llave', n: 1 }] }), page({ conds: [{ k: 'item', id: 'llave', v: true }], cmds: [{ t: 'transfer', map: 2, x: 1, y: 1 }] })])]],
      [2, [ev(2, 1, 0, [page({ cmds: [{ t: 'flag', name: 'fin', v: true }] })])]],
    ]);
    const w = new Walker({
      events, meta: () => ({ width: 3, height: 3, collision: col, name: 'sala' }),
      clone: restore, toJSON: json, fromJSON: restore, create: () => new St(),
      run: (cmds, ctx) => run(cmds, ctx), activePage: (e, s, m) => activePage(e, s, m),
    });
    const labels: string[] = [];
    for (let i = 0; i < 5; i++) { const l = await w.step(); if (!l) break; labels.push(l); }
    expect(w.s.flags.fin).toBe(true);
    expect(labels.length).toBeGreaterThanOrEqual(2);
    expect(progress(w.s)).toContain('fin=true');
    const again = new Walker({ ...w['cfg'] }).load(w.toJSON());
    expect(again.s.flags.fin).toBe(true);
    expect(headlessHost(new St(), [], []).battle).toBeTypeOf('function');
  });
});
