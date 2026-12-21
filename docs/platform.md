# Phaser patches, fps, gamepad, desktop and CSS

## Phaser patches

`import 'tenfold-engine/render/graphics'` once, before creating the game. It patches Phaser's prototypes:

- **Arcs.** With WebGL and shapes drawn as triangles, Phaser gives every arc 100 points and triangulates them again on
  every frame; a UI full of rounded rectangles spent most of a battle's CPU there. Arcs become just enough points to
  stay within 0.08 px of the curve (`render/arcs`). This only happens where it helps: `arcsAsPoints(renderer)` is true
  with WebGL and `render: { sdfShapes: false }`. With SDF shapes Phaser draws each rounded rectangle as one quad, and
  Canvas 2D uses `context.arc`.
- **Text height** rounded up to whole pixels: Firefox measures with decimals and each text lost its bottom row.
- **Text shadow** turned off with a valid color: Phaser assigns `shadowColor = 0`, which Firefox logs as an error.
- **Whole pixels with zoom**: `vertexRoundMode: 'safeAuto'` (the default) rounds everything when the camera asks for it,
  not only what isn't scaled or rotated.
- **`image-rendering: pixelated`** alone, instead of seven vendor values.

For pixel art, create the game with `render: { sdfShapes: false }`. Since Phaser 4.3 shapes are drawn as signed
distance fields by default: with `pixelArt` their edge is hard, but an odd-width stroke on whole coordinates has its
edges exactly on pixel centers, which come out at 50 % (a 3 px border gains a faint row on each side). With triangles
it stays crisp.

```ts
new Phaser.Game({ type: Phaser.AUTO, pixelArt: true, render: { sdfShapes: false }, scene: [/* … */] });
```

## Fps, gamepad, desktop and CSS

- `installFrameLimiter(game, () => limit)` is called right after creating the `Phaser.Game`. `toggleFps(game)` shows
  or hides the counter.
- The gamepad turns the d-pad and the stick into arrows, A into Enter, and B and Start into Escape. Your game only
  listens to keys. `Pad.shown()` tells whether texts show gamepad buttons. Without window focus it does nothing.
- `tenfold-engine/platform/desktop`: `isDesktop()` tells whether the game runs inside the [desktop app](desktop.md),
  `canQuit()` whether it can close itself (for a "Quit" entry on the title) and `quitGame()` closes it. In a browser,
  the last two are `false` and do nothing. `onCloseRequest(cb)` and `confirmQuit(message, detail)` let the game ask before
  the window closes ([Closing the window](desktop.md#closing-the-window)).
- CSS your page needs (the colors are an example):

```css
html.sin-puntero, html.sin-puntero * { cursor: none; }
.fps { position: fixed; top: 4px; right: 4px; font: 12px monospace; }
.fps.bien { color: #5ee38a; } .fps.medio { color: #ffc94a; } .fps.bajo { color: #ff5a5a; }
```

The class names (`sin-puntero` hides the idle mouse pointer; `bien`, `medio` and `bajo` mean on target, close and far
from the screen's refresh rate) are the ones the engine sets.
