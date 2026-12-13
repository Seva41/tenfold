// Texto con códigos (los de RPG Maker: \C[n], \N[1], <br>...) convertido en tramos con color, y partido en líneas
// según un ancho. Sin Phaser: el dibujo está en render/richtext.ts.

export interface Span { text: string; color: string }
export interface ParsedText { lines: Span[][]; center: boolean }
/** Recolorea los tramos de una línea (palabras especiales de cada juego); `base` es el color del texto común. */
export type Highlighter = (line: Span[], base: string) => Span[];

/** Colores de \C[n]. */
export const TEXT_COLORS: Record<number, string> = {
  0: '#ffffff', 1: '#7fd4ff', 2: '#ff6b6b', 3: '#7be37b', 4: '#6aa2ff', 5: '#c58cff', 6: '#ffe066', 14: '#ffcc33',
};

/**
 * Convierte un texto con códigos en líneas de tramos con color: \C[n] cambia el color (n de `TEXT_COLORS`; 0 vuelve al
 * color base), \N[1] es el nombre del protagonista, \G el nombre del dinero (`money`), <br> un salto de línea y <center> centra.
 * Los demás códigos de RPG Maker (\I[n], \{, \}, \!, \., \|, \^) se quitan. `highlight`, si se da, colorea cada línea.
 */
export function parseText(raw: string, heroName: string, base = TEXT_COLORS[0], opts: { highlight?: Highlighter; money?: string } = {}): ParsedText {
  const center = /<center>/i.test(raw);
  const src = raw
    .replace(/<\/?center>/gi, '')
    .replace(/\s*<br>\s*/gi, '\n')
    // Con una función y no con el texto: un nombre con `$'` o `$&` se insertaría como patrón de reemplazo.
    .replace(/\\N\[1\]/gi, () => heroName)
    .replace(/\\G/g, () => (opts.money ? ` ${opts.money}` : ''))
    .replace(/\\I\[\d+\]/gi, '')
    .replace(/\\[{}^!.|]/g, '');
  const lines: Span[][] = [];
  let color = base;
  for (const line of src.split('\n')) {
    const spans: Span[] = [];
    const re = /\\C\[(\d+)\]/gi;
    let last = 0, m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m.index > last) spans.push({ text: line.slice(last, m.index), color });
      color = +m[1] === 0 ? base : TEXT_COLORS[+m[1]] ?? base;
      last = re.lastIndex;
    }
    if (last < line.length) spans.push({ text: line.slice(last), color });
    lines.push(opts.highlight ? opts.highlight(spans, base) : spans);
  }
  return { lines, center };
}

/** Parte los tramos en líneas que no superen el ancho dado. `measure` devuelve el ancho en píxeles de un texto. */
export function wrap(lines: Span[][], maxWidth: number, measure: (s: string) => number): Span[][] {
  const out: Span[][] = [];
  for (const line of lines) {
    let cur: Span[] = [], width = 0;
    for (const span of line) {
      for (const word of span.text.split(/(?<= )/)) {
        const w = measure(word);
        if (width + w > maxWidth && cur.length) { out.push(cur); cur = []; width = 0; }
        const prev = cur[cur.length - 1];
        if (prev && prev.color === span.color) prev.text += word; else cur.push({ text: word, color: span.color });
        width += w;
      }
    }
    out.push(cur);
  }
  return out;
}
