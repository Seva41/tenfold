# Text and buttons

- `richTextConfig` sets the font and the code reader once. By default the reader is `parseText` from
  `tenfold-engine/text/markup`; wrap it with your own `highlight` to color your game's words (item names, for example).
- `richText(scene, text, x, y, { width, size, maxH? })` draws the text in a container and returns its height. With
  `maxH`, the font shrinks until it fits instead of overlapping what is below.
- Control marks: `{ok}`, `{cancel}`, `{menu}`, `{run}`, `{move}`, `{dirs}` and others. They are drawn as the key or
  gamepad button used last. `{key:F11}` draws a named key.
- `keyLine` draws a line with buttons; `keyText` replaces the marks with text where they can't be drawn.
- `openingMarks` (`tenfold-engine/text/spanish`) adds missing Spanish opening marks (¡ and ¿).
