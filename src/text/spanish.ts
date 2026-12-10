// Utilidades para textos en español.

/**
 * Signos de apertura: el prototipo escribía «Hola!» y «Que fue eso?». Cada oración que termina en ! o ? sin su ¡ o ¿
 * lo recibe al comienzo (después de códigos de color, comillas, rayas y puntos suspensivos). Una oración empieza al
 * comienzo del texto, tras un salto de línea o <br>, o tras . ! ? … y un espacio (salvo abreviaturas como «Mr.»).
 * Se aplica al cargar los eventos, después de los parches: los parches siguen buscando el texto del prototipo.
 */
export function openingMarks(text: string): string {
  const ABBR = /(?:^|[\s(])(?:Mr|Mrs|Sr|Sra|Srta|Dr|Dra|St)\.$/;
  const out: string[] = [];
  let start = 0;   // comienzo de la oración actual en `text`
  const lead = (s: number): number => {
    // Salta lo que va antes de la primera palabra: espacios, códigos (\C[n], \I[n], \{, \}), etiquetas, comillas, rayas, puntos.
    for (let i = s; i < text.length;) {
      const rest = text.slice(i);
      const m = rest.match(/^(?:\s+|\\[CI]\[\d+\]|\\[{}]|<[^>]*>|["«'“\-—–]|\.\.\.|…)/);
      if (!m) return i;
      i += m[0].length;
    }
    return text.length;
  };
  let i = 0;
  const flush = (end: number, marks: string) => {
    const seg = text.slice(start, end);
    const at = lead(start) - start;
    let add = '';
    if (marks.includes('?') && !seg.includes('¿')) add += '¿';
    if (marks.includes('!') && !seg.includes('¡')) add = (add ? '¡' + add : '¡');
    out.push(add && at < seg.length ? seg.slice(0, at) + add + seg.slice(at) : seg);
    start = end;
  };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '!' || ch === '?') {
      let j = i; while (j < text.length && /[!?]/.test(text[j])) j++;
      flush(j, text.slice(i, j));
      i = j; continue;
    }
    if (ch === '\n' || text.startsWith('<br>', i)) {
      const j = ch === '\n' ? i + 1 : i + 4;
      out.push(text.slice(start, j)); start = j; i = j; continue;
    }
    // «pue.. salir» (el diario borroso) no termina la oración: dos puntos seguidos no son punto ni puntos suspensivos.
    const twoDots = ch === '.' && text[i - 1] === '.' && text[i - 2] !== '.';
    // «¿Esa... soy yo?»: tras puntos suspensivos, una minúscula sigue la misma oración.
    const goesOn = /^\s+[a-záéíóúñü]/.test(text.slice(i + 1));
    if ((ch === '.' || ch === '…') && !twoDots && !goesOn && /\s/.test(text[i + 1] ?? '') && !ABBR.test(text.slice(Math.max(0, i - 5), i + 1))) {
      out.push(text.slice(start, i + 1)); start = i + 1; i++; continue;
    }
    i++;
  }
  out.push(text.slice(start));
  return out.join('');
}
