# Fps, gamepad, desktop and CSS

- `installFrameLimiter(game, () => limit)` is called right after creating the `Phaser.Game`. `toggleFps(game)` shows
  or hides the counter.
- The gamepad turns the d-pad and the stick into arrows, A into Enter, and B and Start into Escape. Your game only
  listens to keys. `Pad.shown()` tells whether texts show gamepad buttons.
- `tenfold-engine/platform/desktop`: `isDesktop()` tells whether the game runs inside the [desktop app](desktop.md),
  `canQuit()` whether it can close itself (for a "Quit" entry on the title) and `quitGame()` closes it. In a browser,
  the last two are `false` and do nothing.
- CSS your page needs (the colors are an example):

```css
html.sin-puntero, html.sin-puntero * { cursor: none; }
.fps { position: fixed; top: 4px; right: 4px; font: 12px monospace; }
.fps.bien { color: #5ee38a; } .fps.medio { color: #ffc94a; } .fps.bajo { color: #ff5a5a; }
```

The class names (`sin-puntero` hides the idle mouse pointer; `bien`, `medio` and `bajo` mean on target, close and far
from the screen's refresh rate) are the ones the engine sets.
