// Alto de los textos (src/render/textmetrics.ts): con medidas con decimales (Firefox), el lienzo cortaba las colas.
import { describe, expect, it } from 'vitest';
import { roundMetrics } from '../src/render/textmetrics';

describe('medidas de los textos', () => {
  it('redondean hacia arriba las de Firefox: cabe la cola de la y', () => {
    // Trebuchet MS negrita de 11 px en Firefox: antes, un lienzo de 11 px con la línea base en 9,7.
    const m = roundMetrics({ ascent: 9.732421875, descent: 2.255859375, fontSize: 11.988 });
    expect(m).toEqual({ ascent: 10, descent: 3, fontSize: 13 });
    expect(m.fontSize).toBeGreaterThanOrEqual(9.732421875 + 2.255859375);
  });

  it('no cambian las enteras de Chromium (la app)', () => {
    expect(roundMetrics({ ascent: 11, descent: 2, fontSize: 13 })).toEqual({ ascent: 11, descent: 2, fontSize: 13 });
    expect(roundMetrics({ ascent: 19.0000001, descent: 4, fontSize: 23 })).toEqual({ ascent: 19, descent: 4, fontSize: 23 });
  });
});
