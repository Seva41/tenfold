// Texto con códigos: tramos de color, corte en líneas y signos de apertura.
import { describe, expect, it } from 'vitest';
import { parseText, TEXT_COLORS, wrap } from '../src/text/markup';
import { openingMarks } from '../src/text/spanish';

describe('texto con códigos', () => {
  it('el nombre del protagonista se pone tal cual, aunque tenga $', () => {
    const line = (hero: string) => parseText('Hola \\N[1], bienvenido', hero).lines[0].map(x => x.text).join('');
    expect(line("$'")).toBe("Hola $', bienvenido");
    expect(line('$&$1$$')).toBe('Hola $&$1$$, bienvenido');
    expect(parseText('5\\G', 'Ana', '#fff', { money: "$'" }).lines[0].map(x => x.text).join('')).toBe("5 $'");
  });

  it('colores, protagonista, moneda y saltos de línea', () => {
    const p = parseText('Hola \\N[1]: \\C[2]rojo\\C[0] y 5\\G<br>fin', 'Ana', '#fff', { money: 'Oro' });
    expect(p.lines).toEqual([
      [{ text: 'Hola Ana: ', color: '#fff' }, { text: 'rojo', color: TEXT_COLORS[2] }, { text: ' y 5 Oro', color: '#fff' }],
      [{ text: 'fin', color: '#fff' }],
    ]);
    expect(p.center).toBe(false);
    expect(parseText('<center>x</center>', '').center).toBe(true);
  });

  it('quita los códigos que no dibuja y aplica el resaltado', () => {
    const p = parseText('\\I[3]Una \\{poción\\}', '', '#fff', { highlight: line => line.map(s => ({ ...s, color: '#0f0' })) });
    expect(p.lines[0]).toEqual([{ text: 'Una poción', color: '#0f0' }]);
  });

  it('parte en líneas por palabras sin pasarse del ancho', () => {
    const lines = wrap(parseText('uno dos tres cuatro', '').lines, 9, s => s.length);
    expect(lines.map(l => l.map(s => s.text).join(''))).toEqual(['uno dos ', 'tres ', 'cuatro']);
    for (const l of lines) expect(l.map(s => s.text.trimEnd()).join('').length).toBeLessThanOrEqual(9);
  });

  it('agrega los signos de apertura que faltan', () => {
    expect(openingMarks('Hola! Que fue eso?')).toBe('¡Hola! ¿Que fue eso?');
    expect(openingMarks('¡Ya estaba!')).toBe('¡Ya estaba!');
    expect(openingMarks('El Sr. Pérez dice hola!')).toBe('¡El Sr. Pérez dice hola!');
  });
});
