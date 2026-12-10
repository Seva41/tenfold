// Tope de fps (src/render/framerate.ts): qué refrescos de la pantalla se dibujan.
import { describe, expect, it } from 'vitest';
import { FrameGate } from '../src/render/framerate';

/** Cuántos cuadros se dibujan en `secs` segundos con una pantalla de `hz` (con algo de ruido) y un tope de `limit`. */
function drawn(hz: number, limit: number, secs = 10, jitter = 0.03) {
  const gate = new FrameGate(), period = 1000 / hz;
  let s = 7, n = 0;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const frames = Math.round(secs * hz);
  const gaps: number[] = [];
  let lastDrawn = -1;
  for (let i = 1; i <= frames; i++) {
    const t = 1000 + i * period + (rand() * 2 - 1) * jitter * period;
    if (gate.pass(t, limit)) { n++; if (lastDrawn >= 0) gaps.push(i - lastDrawn); lastDrawn = i; }
  }
  return { fps: n / secs, gaps };
}

describe('límite de fps', () => {
  it('libre dibuja todos los refrescos', () => {
    for (const hz of [30, 60, 144, 165]) expect(drawn(hz, 0).fps).toBeCloseTo(hz, 0);
  });

  it('con un tope, el promedio es el tope aunque no divida la frecuencia', () => {
    for (const [hz, limit] of [[165, 60], [144, 60], [165, 30], [144, 120], [165, 144], [120, 30]]) {
      expect(Math.abs(drawn(hz, limit).fps - limit)).toBeLessThan(limit * 0.02);
    }
  });

  it('un tope que divide la frecuencia toma un refresco de cada tantos, parejo', () => {
    expect(new Set(drawn(120, 60).gaps)).toEqual(new Set([2]));
    expect(new Set(drawn(144, 72).gaps)).toEqual(new Set([2]));
    expect(new Set(drawn(120, 30).gaps)).toEqual(new Set([4]));
  });

  it('un tope igual o más alto que la pantalla no salta refrescos, aunque lleguen un poco antes', () => {
    for (const [hz, limit] of [[60, 60], [30, 30], [144, 144], [60, 144], [30, 60]]) {
      const r = drawn(hz, limit, 10, 0.08);
      expect(r.fps).toBeCloseTo(hz, 0);
      expect(Math.max(...r.gaps)).toBe(1);
    }
  });

  it('tras una pausa vuelve a dibujar de inmediato, sin ponerse al día de golpe', () => {
    const gate = new FrameGate();
    let t = 0, n = 0;
    for (let i = 0; i < 120; i++) gate.pass((t += 1000 / 120), 60);
    t += 3000;   // pestaña escondida
    for (let i = 0; i < 120; i++) if (gate.pass((t += 1000 / 120), 60)) n++;
    expect(n).toBeGreaterThanOrEqual(59);
    expect(n).toBeLessThanOrEqual(61);
  });
});
