// Texto con tramos de color (códigos \C[n], palabras especiales de cada juego) que se parte en líneas según un ancho,
// con los botones dibujados (glyphs.ts). Lo usan diálogos, fichas y descripciones de menús.
import type Phaser from 'phaser';
import { parseText, wrap, type ParsedText } from '../text/markup';
import { drawRun, glyphMeasure, keyMarks } from './glyphs';

/**
 * Lo que cada juego elige: la fuente y cómo lee sus textos (por ejemplo, con sus palabras especiales coloreadas).
 * Se configura una vez, antes del primer texto.
 */
export const richTextConfig: {
  font: string;
  parse: (raw: string, hero: string, color: string, opts: { status?: boolean }) => ParsedText;
} = {
  font: 'sans-serif',
  parse: (raw, hero, color) => parseText(raw, hero, color),
};

/** Tope de anchos guardados por medidor: al llenarse se vacía (los textos de un menú se vuelven a medir una vez). */
const MEASURE_CACHE = 4000;

/**
 * Mide con un texto invisible y guarda los anchos: cada medición nueva dibuja el canvas del texto y lo sube a la GPU,
 * y partir un párrafo en líneas mide cada palabra (y los menús vuelven a partir su descripción con cada tecla).
 */
export function cachedMeasure(text: Phaser.GameObjects.Text): (s: string) => number {
  const widths = new Map<string, number>();
  return (s: string) => {
    let w = widths.get(s);
    if (w === undefined) {
      if (widths.size >= MEASURE_CACHE) widths.clear();
      w = text.setText(s).width;
      widths.set(s, w);
    }
    return w;
  };
}

const measurers = new WeakMap<Phaser.Scene, Map<string, { text: Phaser.GameObjects.Text; measure: (s: string) => number }>>();
/** Ancho en píxeles de un texto con esa fuente (un texto invisible por escena y tamaño). */
export function measurer(scene: Phaser.Scene, size: number, bold = false): (s: string) => number {
  let m = measurers.get(scene);
  if (!m) measurers.set(scene, (m = new Map()));
  const key = `${size}:${bold}`;
  let entry = m.get(key);
  if (!entry || !entry.text.active) {
    const text = scene.add.text(0, -200, '', { fontFamily: richTextConfig.font, fontSize: size, fontStyle: bold ? 'bold' : 'normal' }).setVisible(false);
    entry = { text, measure: cachedMeasure(text) };
    m.set(key, entry);
  }
  return entry.measure;
}

export interface RichOpts {
  width: number;
  size: number;
  /** Alto de cada línea (por defecto, 1,4 veces el tamaño). */
  lineH?: number;
  /** Color del texto común. */
  color?: string;
  /** Colorear también los estados (veneno, sueño...): lo interpreta `richTextConfig.parse`. */
  status?: boolean;
  /** Nombre del protagonista para \N[1]. */
  hero?: string;
  /** Texto antes de la primera línea (una viñeta) y sangría de las siguientes. */
  bullet?: string;
  /** Alto disponible: si el texto no cabe, la letra se achica (hasta MIN_SIZE) en vez de pisar lo que hay debajo. */
  maxH?: number;
}

const MIN_SIZE = 12;

/**
 * Dibuja el texto dentro de un contenedor nuevo en (x, y) y devuelve el contenedor y su alto. Los saltos de línea
 * (\n o <br>) se respetan.
 */
export function richText(scene: Phaser.Scene, raw: string, x: number, y: number, o: RichOpts): { box: Phaser.GameObjects.Container; height: number } {
  const color = o.color ?? '#ffffff';
  // {ok}, {menu}...: el botón dibujado, de la tecla o del mando según lo último que se usó (glyphs.ts).
  const parsed = richTextConfig.parse(keyMarks(raw).replace(/\n/g, '<br>'), o.hero ?? '', color, { status: o.status });
  let size = o.size, lineH = o.lineH ?? Math.round(o.size * 1.4), measure = glyphMeasure(size, measurer(scene, size));
  let indent = o.bullet ? measure(o.bullet) : 0, lines = wrap(parsed.lines, o.width - indent, measure);
  // Si no cabe en el alto pedido, letra más chica (el interlineado se achica en la misma proporción).
  while (o.maxH && lines.length * lineH > o.maxH && size > MIN_SIZE) {
    size--;
    lineH = Math.round((o.lineH ?? Math.round(o.size * 1.4)) * size / o.size);
    measure = glyphMeasure(size, measurer(scene, size));
    indent = o.bullet ? measure(o.bullet) : 0;
    lines = wrap(parsed.lines, o.width - indent, measure);
  }
  const box = scene.add.container(x, y);
  if (o.bullet) box.add(scene.add.text(0, 0, o.bullet, { fontFamily: richTextConfig.font, fontSize: size, color }));
  lines.forEach((line, i) => {
    let cx = indent;
    for (const s of line) cx += drawRun(scene, box, s.text, cx, i * lineH, { font: richTextConfig.font, size, color: s.color });
  });
  return { box, height: lines.length * lineH };
}
