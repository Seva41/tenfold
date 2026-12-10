# Fps, mando y CSS

- `installFrameLimiter(game, () => tope)` se llama justo después de crear el `Phaser.Game`. `toggleFps(game)` muestra
  u oculta el contador.
- El mando convierte la cruceta y la palanca en flechas, A en Enter y B y Start en Escape. Tu juego solo escucha
  teclas. `Pad.shown()` dice si los textos muestran botones de mando.
- CSS que tu página necesita (los colores son un ejemplo):

```css
html.sin-puntero, html.sin-puntero * { cursor: none; }
.fps { position: fixed; top: 4px; right: 4px; font: 12px monospace; }
.fps.bien { color: #5ee38a; } .fps.medio { color: #ffc94a; } .fps.bajo { color: #ff5a5a; }
```
