// Arcos de las figuras (src/render/arcs.ts): el mismo dibujo que Phaser, con muchos menos puntos.
import { describe, expect, it } from 'vitest';
import { arcPoints, arcSegments, arcsAsPoints, MAX_ERROR } from '../src/render/arcs';

/** Lo que hacía Phaser (GraphicsWebGLRenderer, caso ARC): 100 pasos fijos y el punto final. */
function phaserArc(x: number, y: number, r: number, start: number, end: number, anticlockwise = false, overshoot = 0) {
  const PI2 = Math.PI * 2;
  end -= start;
  if (anticlockwise) { if (end < -PI2) end = -PI2; else if (end > 0) end = -PI2 + (end % PI2); }
  else if (end > PI2) end = PI2;
  else if (end < 0) end = PI2 + (end % PI2);
  const out: number[] = [];
  for (let it = 0; it < 1 + overshoot; it += 0.01) { const a = end * it + start; out.push(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  out.push(x + Math.cos(end + start) * r, y + Math.sin(end + start) * r);
  return out;
}

const CASES: [number, number, number, number, number, boolean?, number?][] = [
  [100, 50, 14, -Math.PI / 2, 0],                 // esquina de un rectángulo redondeado (Phaser usa -TAU... = -π/2)
  [10, 10, 20, 0, Math.PI / 2],
  [0, 0, 6, 0, Math.PI * 2],                       // círculo chico (los alfileres del mapa)
  [0, 0, 120, 0, Math.PI * 2],                     // círculo grande
  [5, 5, 8, Math.PI, Math.PI * 2, true],           // esquina cóncava
  [0, 0, 30, 1, -2],                               // ángulo que hay que llevar a positivo
  [0, 0, 30, 0, 9],                                // más de una vuelta
  [0, 0, 10, 0, Math.PI, false, 0.05],             // con overshoot
];

describe('arcos de las figuras', () => {
  it('empiezan y terminan donde los de Phaser', () => {
    for (const c of CASES) {
      const a = arcPoints(...c), b = phaserArc(...c);
      expect(a[0]).toBeCloseTo(b[0], 9); expect(a[1]).toBeCloseTo(b[1], 9);
      expect(a.at(-2)!).toBeCloseTo(b.at(-2)!, 9); expect(a.at(-1)!).toBeCloseTo(b.at(-1)!, 9);
    }
  });

  it('no se apartan de la curva más que MAX_ERROR', () => {
    for (const [x, y, r, ...rest] of CASES) {
      const p = arcPoints(x, y, r, ...rest);
      for (let i = 0; i + 3 < p.length; i += 2) {
        // Cada punto está en el círculo; el medio de cada tramo, a lo más MAX_ERROR hacia adentro.
        expect(Math.hypot(p[i] - x, p[i + 1] - y)).toBeCloseTo(r, 9);
        const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2;
        expect(r - Math.hypot(mx - x, my - y)).toBeLessThanOrEqual(MAX_ERROR + 1e-9);
      }
    }
  });

  it('las esquinas de la interfaz usan unos pocos puntos (antes, 101)', () => {
    for (const r of [4, 8, 12, 14, 16, 20]) expect(arcSegments(r, Math.PI / 2)).toBeLessThanOrEqual(10);
    expect(arcPoints(0, 0, 14, -Math.PI / 2, 0).length / 2).toBeLessThan(10);
    expect(phaserArc(0, 0, 14, -Math.PI / 2, 0).length / 2).toBeGreaterThanOrEqual(100);
  });

  it('nunca usan más puntos que Phaser, ni siquiera un círculo enorme', () => {
    expect(arcSegments(100000, Math.PI * 2)).toBe(100);
    expect(arcSegments(0, Math.PI)).toBe(1);
    expect(arcSegments(10, 0)).toBe(1);
  });
});

describe('cuándo los arcos van como puntos', () => {
  const WEBGL = 2, CANVAS = 1;
  it('solo con WebGL y las figuras SDF apagadas', () => {
    expect(arcsAsPoints({ type: WEBGL, config: { sdfShapes: false } })).toBe(true);
    expect(arcsAsPoints({ type: WEBGL, config: { sdfShapes: true } })).toBe(false);
    expect(arcsAsPoints({ type: WEBGL, config: {} })).toBe(false);
    expect(arcsAsPoints({ type: CANVAS, config: { sdfShapes: false } })).toBe(false);
    expect(arcsAsPoints(undefined)).toBe(false);
  });
});
