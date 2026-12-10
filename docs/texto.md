# Texto y botones

- `richTextConfig` fija una vez la fuente y el lector de códigos. Por defecto el lector es `parseText` de
  `tenfold/text/markup`; envuélvelo con tu propio `highlight` para colorear palabras de tu juego (nombres de objetos,
  por ejemplo).
- `richText(escena, texto, x, y, { width, size, maxH? })` dibuja el texto en un contenedor y devuelve su alto. Con
  `maxH`, la letra se achica hasta caber en vez de pisar lo que hay debajo.
- Marcas de controles: `{ok}`, `{cancel}`, `{menu}`, `{run}`, `{move}`, `{dirs}` y otras. Se dibujan como la tecla
  o el botón del mando que se usó por última vez. `{key:F11}` dibuja una tecla con nombre.
- `keyLine` dibuja una línea con botones; `keyText` cambia las marcas por texto donde no se puede dibujar.
- `openingMarks` (`tenfold/text/spanish`) agrega los ¡ y ¿ que falten.
