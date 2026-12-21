// Lo que usan las cinemáticas dibujadas y no necesita Phaser: las herramientas de píxeles, el reloj y el tope de cuadros.
import { describe, expect, it } from 'vitest';
import { blob, createPixels, line, noise, pool, puff, px, rand, rect, rock, shockwave, stamp, wipe, type Pixels, type Tones } from '../src/render/pixels';
import { FrameCap, Timeline, type Cue } from '../src/render/timeline';

const at = (b: Pixels, x: number, y: number) => [...b.data.slice((y * b.w + x) * 4, (y * b.w + x) * 4 + 4)];
const painted = (b: Pixels) => { let n = 0; for (let i = 3; i < b.data.length; i += 4) if (b.data[i]) n++; return n; };
const GREY: Tones = [[200, 200, 200], [140, 140, 140], [80, 80, 80]];

describe('píxeles', () => {
  it('pinta en su casilla con cualquier tamaño de imagen y no se sale por los bordes', () => {
    const b = createPixels(7, 3);
    px(b, 6, 2, [10, 20, 30]);
    expect(at(b, 6, 2)).toEqual([10, 20, 30, 255]);
    for (const [x, y] of [[7, 0], [-1, 1], [0, 3], [0, -1]]) px(b, x, y, [255, 0, 0]);
    expect(painted(b)).toBe(1);
    wipe(b);
    expect(painted(b)).toBe(0);
  });

  it('mezcla según la opacidad, también sobre lo transparente', () => {
    const b = createPixels(2, 1);
    px(b, 0, 0, [100, 100, 100], 0.5);
    expect(at(b, 0, 0)).toEqual([100, 100, 100, 128]);
    px(b, 1, 0, [0, 0, 0]); px(b, 1, 0, [200, 200, 200], 0.5);
    expect(at(b, 1, 0)).toEqual([100, 100, 100, 255]);
  });

  it('lo que se sale de la imagen se recorta sin pasar al otro lado', () => {
    const b = createPixels(40, 24);
    for (const [x, y] of [[-6, 12], [46, 12], [20, -6], [20, 30]]) {
      blob(b, x, y, 5, [255, 0, 0]);
      puff(b, x, y, 5, GREY, 1, 0, 3);
      rock(b, x, y, 4, GREY, [0, 0, 0], 2, 0.4);
      pool(b, x, y, 5, [255, 0, 0], 1);
      shockwave(b, x, y, 3, 2, GREY, 1);
    }
    expect(painted(b)).toBe(0);
    rect(b, -5, -5, 7, 7, [1, 2, 3]);
    expect(painted(b)).toBe(4);
  });

  it('una línea llega a sus dos puntas y un dibujo en texto respeta lo transparente', () => {
    const b = createPixels(10, 10);
    line(b, 1, 1, 8, 5, [9, 9, 9]);
    expect(at(b, 1, 1)[3]).toBe(255);
    expect(at(b, 8, 5)[3]).toBe(255);
    wipe(b);
    stamp(b, { rows: ['a.a', '.a.', 'a.a'], pal: { a: [5, 6, 7] } }, 5, 5);
    expect(painted(b)).toBe(5);
  });

  it('el azar y el ruido dan siempre lo mismo', () => {
    expect(rand(7)).toBe(rand(7));
    for (let k = 0; k < 50; k++) for (const v of [rand(k), noise(k * 0.37, k * 1.9 - 20)]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });
});

/** Los eventos de una escena: solo lo que usa el reloj. */
function fakeEvents() {
  const fns = new Set<() => void>();
  return { once: (_e: string, fn: () => void) => fns.add(fn), off: (_e: string, fn: () => void) => fns.delete(fn), shutdown: () => [...fns].forEach(fn => { fns.delete(fn); fn(); }), size: () => fns.size };
}

describe('reloj de una cinemática', () => {
  const log: string[] = [];
  const cue = (time: number, name: string): Cue => ({ at: time, run: () => log.push(name) });

  it('corre cada aviso una vez, en orden, y avisa al terminar', async () => {
    log.length = 0;
    const events = fakeEvents(), t = new Timeline(events);
    expect(t.time).toBeNull();
    expect(t.update(16)).toBe(false);
    const end = t.play([cue(0.15, 'b'), cue(0, 'a'), cue(0.15, 'c'), cue(9, 'nunca')], 0.25);
    expect(t.time).toBe(0);
    expect(t.update(50)).toBe(false);
    expect(log).toEqual(['a']);
    t.update(100);
    expect(log).toEqual(['a', 'b', 'c']);
    expect(t.update(100)).toBe(true);
    expect(t.time).toBeNull();
    expect(await end).toBe(true);
    expect(events.size()).toBe(0);
    expect(log).toEqual(['a', 'b', 'c']);
  });

  it('un cuadro muy largo no se salta la escena', () => {
    const t = new Timeline();
    void t.play([], 5);
    t.update(60000);
    expect(t.time).toBeCloseTo(0.1);
  });

  it('si la escena se cierra, quien espera sigue y lo que faltaba no corre', async () => {
    log.length = 0;
    const events = fakeEvents(), t = new Timeline(events), end = t.play([cue(0.05, 'x')], 1);
    events.shutdown();
    expect(await end).toBe(false);
    t.update(100);
    expect(log).toEqual([]);
  });

  it('un aviso puede cortarla o empezar otra', async () => {
    log.length = 0;
    const t = new Timeline();
    let second: Promise<boolean> | null = null;
    const first = t.play([{ at: 0, run: () => { second = t.play([cue(0.05, 'segunda')], 0.1); } }, cue(0, 'primera')], 1);
    t.update(10);
    expect(await first).toBe(false);
    expect(log).toEqual([]);
    t.update(50);
    expect(t.update(50)).toBe(true);
    expect(await second).toBe(true);
    expect(log).toEqual(['segunda']);
    const cut = t.play([{ at: 0, run: () => t.stop() }, cue(0, 'después')], 1);
    expect(t.update(10)).toBe(false);
    expect(await cut).toBe(false);
    expect(log).toEqual(['segunda']);
  });
});

describe('tope de cuadros', () => {
  it('dibuja cerca de los cuadros pedidos con cualquier pantalla', () => {
    for (const hz of [60, 144]) {
      const cap = new FrameCap();
      let n = 0;
      for (let k = 0; k < hz * 10; k++) if (cap.ready((k * 1000) / hz, 24)) n++;
      expect(n / 10).toBeGreaterThan(19);
      expect(n / 10).toBeLessThanOrEqual(25.5);
    }
    const cap = new FrameCap();
    cap.ready(1000, 24);
    expect(cap.ready(1001, 24)).toBe(false);
    cap.reset();
    expect(cap.ready(1002, 24)).toBe(true);
  });
});
