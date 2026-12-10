// Lo que los menús hechos calculan sin dibujar: textos por idioma, colores, la grilla del nombre, la formación y la
// niebla del mapa de viaje.
import { afterEach, describe, expect, it } from 'vitest';
import { setLocale, uiText } from '../src/text/locale';
import { DEFAULT_THEME, resolveTheme } from '../src/ui/theme';
import { css, diffColor, hex } from '../src/ui/menus/common';
import { formationSwap, nearestCard } from '../src/ui/menus/formation';
import { NAME_ROWS, nameGridMove } from '../src/ui/menus/name';
import { nearestWalkable, revealed } from '../src/ui/menus/travel';
import { DEFAULT_STATUSES, DEFAULT_TEXT, EN_STATUSES, EN_TEXT } from '../src/battle/rules';
import { MENU_BATTLE_TEXT, MENU_BATTLE_TEXT_EN } from '../src/ui/battle';

describe('textos', () => {
  afterEach(() => setLocale('es'));

  it('cambia de idioma y vuelve', () => {
    expect(uiText.yes).toBe('Sí');
    setLocale('en');
    expect(uiText.yes).toBe('Yes');
    expect(uiText.battle.commands[0]).toBe('Attack');
    setLocale('es');
    expect(uiText.battle.commands[0]).toBe('Atacar');
  });

  it('un juego cambia solo lo que pide, también dentro de un grupo', () => {
    setLocale('es', { yes: 'Dale', battle: { missing: n => `Faltan ${n}` } });
    expect(uiText.yes).toBe('Dale');
    expect(uiText.battle.missing(2)).toBe('Faltan 2');
    expect(uiText.battle.victory).toBe('¡VICTORIA!');
    setLocale('es');
    expect(uiText.battle.missing(1)).toContain('un elemento');
  });

  it('las dos tablas tienen las mismas claves', () => {
    const keys = (o: object, at = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${at}${k}.`) : [`${at}${k}`]));
    setLocale('en');
    const en = keys(uiText).sort();
    setLocale('es');
    expect(keys(uiText).sort()).toEqual(en);
  });
});

describe('tema y colores', () => {
  it('mezcla los rellenos', () => {
    const t = resolveTheme({ fill: { card: 0x112233 } });
    expect(t.fill.card).toBe(0x112233);
    expect(t.fill.select).toBe(DEFAULT_THEME.fill.select);
  });

  it('convierte colores y elige el de una diferencia', () => {
    expect(hex('#ffd25e')).toBe(0xffd25e);
    expect(css(0x0a10ff)).toBe('#0a10ff');
    const colors = { good: 'g', bad: 'b', dim: 'd' };
    expect([diffColor(2, colors), diffColor(-1, colors), diffColor(0, colors)]).toEqual(['g', 'b', 'd']);
  });
});

describe('grilla del nombre', () => {
  const rows = NAME_ROWS.length, cols = 10, actions = 4;

  it('da la vuelta por los lados', () => {
    expect(nameGridMove(0, 0, 'left', rows, cols, actions)).toEqual([0, 9]);
    expect(nameGridMove(0, 9, 'right', rows, cols, actions)).toEqual([0, 0]);
    expect(nameGridMove(rows, 3, 'right', rows, cols, actions)).toEqual([rows, 0]);
  });

  it('pasa a la fila de acciones a la más cercana y vuelve', () => {
    expect(nameGridMove(rows - 1, 9, 'down', rows, cols, actions)).toEqual([rows, 3]);
    expect(nameGridMove(rows - 1, 0, 'down', rows, cols, actions)).toEqual([rows, 0]);
    expect(nameGridMove(rows, 0, 'up', rows, cols, actions)).toEqual([rows - 1, 1]);
    expect(nameGridMove(rows, 0, 'down', rows, cols, actions)).toEqual([0, 1]);
    expect(nameGridMove(0, 4, 'up', rows, cols, actions)).toEqual([rows, 1]);
  });
});

describe('formación', () => {
  it('cambia dentro de una fila y entre filas', () => {
    const party = ['a', 'b', 'c'], reserve = ['x', 'y'];
    expect(formationSwap(party, reserve, { z: 'a', id: 'a' }, { z: 'a', id: 'c' })).toBe(true);
    expect(party).toEqual(['c', 'b', 'a']);
    expect(formationSwap(party, reserve, { z: 'r', id: 'y' }, { z: 'a', id: 'b' })).toBe(true);
    expect(party).toEqual(['c', 'y', 'a']);
    expect(reserve).toEqual(['x', 'b']);
  });

  it('entra a un lugar vacío y manda al final dentro de la fila', () => {
    const party = ['a'], reserve = ['x', 'y'];
    expect(formationSwap(party, reserve, { z: 'r', id: 'x' }, { z: 'a' })).toBe(true);
    expect(party).toEqual(['a', 'x']);
    expect(reserve).toEqual(['y']);
    expect(formationSwap(party, reserve, { z: 'a', id: 'a' }, { z: 'a' })).toBe(true);
    expect(party).toEqual(['x', 'a']);
  });

  it('elige la tarjeta más cercana', () => {
    expect(nearestCard(250, 4, i => 100 + i * 100)).toBe(1);
    expect(nearestCard(1000, 4, i => 100 + i * 100)).toBe(3);
  });
});

describe('niebla del mapa', () => {
  it('cada casilla toma la pisable más cercana y se ve si esa se recorrió', () => {
    // 3×3 con solo la columna del medio pisable.
    const owner = nearestWalkable(3, 3, k => k % 3 !== 1);
    expect([...owner]).toEqual([1, 1, 1, 4, 4, 4, 7, 7, 7]);
    expect([...revealed([4], owner)].sort()).toEqual([3, 4, 5]);
    expect([...nearestWalkable(2, 1, () => true)]).toEqual([-1, -1]);
  });
});

describe('combate en inglés', () => {
  it('los mensajes y los textos por menús tienen las mismas claves que en español', () => {
    expect(Object.keys(EN_TEXT).sort()).toEqual(Object.keys(DEFAULT_TEXT).sort());
    expect(Object.keys(MENU_BATTLE_TEXT_EN.stat).sort()).toEqual(Object.keys(MENU_BATTLE_TEXT.stat).sort());
    expect(EN_TEXT.escaped('Ana', true)).toBe('Ana escaped.');
  });

  it('los estados cambian el nombre y no cómo se comportan', () => {
    for (const [id, def] of Object.entries(DEFAULT_STATUSES)) {
      const en = EN_STATUSES[id];
      expect(en.name).not.toBe(def.name);
      const { name: _a, skip: _b, ...comportamiento } = def;
      const { name: _c, skip: _d, ...enComportamiento } = en;
      expect(enComportamiento).toEqual(comportamiento);
      expect(!!en.skip).toBe(!!def.skip);
    }
  });
});
