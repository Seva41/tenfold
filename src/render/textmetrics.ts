// Alto de los textos de Phaser en píxeles enteros. Phaser mide cada estilo con `measureText` (actualBoundingBoxAscent y
// Descent) y hace el lienzo del texto de ascent + descent de alto. Chromium da esas medidas enteras; Firefox, con decimales
// (Trebuchet de 11 px: 9,6 + 2,26), y el lienzo, que solo tiene filas enteras, quedaba con 11 px: se perdía la última fila,
// la de las colas de g, j, p, q e y («Rayo» se leía «Ravo» en las etiquetas del combate). Redondeando hacia arriba las dos
// medidas, la línea base cae en una fila entera y cabe la letra entera. En Chromium (la app) no cambia nada.
export function roundMetrics<T extends { ascent: number; descent: number; fontSize: number }>(m: T): T {
  if (!m) return m;
  const ascent = Math.ceil(m.ascent - 1e-6), descent = Math.ceil(m.descent - 1e-6);
  return { ...m, ascent, descent, fontSize: ascent + descent };
}
