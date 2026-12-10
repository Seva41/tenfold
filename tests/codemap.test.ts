// Mapas escritos con caracteres: capas, colisión, mostradores, regiones y datos del mapa.
import { describe, expect, it } from 'vitest';
import { parseCodeMap } from '../src/map/codemap';

const legend = {
  '.': { tiles: 0 },
  '#': { tiles: [0, 5], solid: true },
  '=': { tiles: 2, counter: true, solid: true },
  ',': { tiles: 1, region: 3 },
};

describe('parseCodeMap', () => {
  it('arma las capas, la colisión, los mostradores y las regiones', () => {
    const m = parseCodeMap({ id: 4, rows: ['#..', '.=,'], legend });
    expect(m.meta).toMatchObject({ id: 4, name: 'Mapa 4', width: 3, height: 2, encounterStep: 30, encounters: [], disableDash: false });
    expect(m.layers).toEqual([
      [[0, 0, 0], [0, 2, 1]],
      [[5, -1, -1], [-1, -1, -1]],
    ]);
    expect(m.meta.collision).toEqual([15, 0, 0, 0, 15, 0]);
    expect(m.meta.counter).toEqual([0, 0, 0, 0, 1, 0]);
    expect(m.meta.regions).toEqual([0, 0, 0, 0, 0, 3]);
  });

  it('pasa los combates al azar, la música y el nombre', () => {
    const m = parseCodeMap({ id: 1, name: 'Aldea', rows: ['.'], legend, encounters: [{ troop: 'a', weight: 1, regions: [] }], encounterStep: 12, bgm: 'pueblo', disableDash: true });
    expect(m.meta).toMatchObject({ name: 'Aldea', encounterStep: 12, bgm: 'pueblo', disableDash: true });
    expect(m.meta.encounters).toHaveLength(1);
  });

  it('una fila corta se completa con espacios, que tienen que estar en la leyenda', () => {
    expect(() => parseCodeMap({ id: 2, rows: ['...', '.'], legend })).toThrow(/«\s»/);
    const m = parseCodeMap({ id: 2, rows: ['...', '.'], legend: { ...legend, ' ': { tiles: -1, solid: true } } });
    expect(m.meta.collision).toEqual([0, 0, 0, 0, 15, 15]);
  });

  it('avisa qué carácter falta en la leyenda', () => {
    expect(() => parseCodeMap({ id: 9, rows: ['.x'], legend })).toThrow('Mapa 9: el carácter «x» no está en la leyenda');
  });
});
