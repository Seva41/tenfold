# Desktop app

`tenfold-engine/desktop` is an Electron template for shipping your built game (Vite's `dist/`) as a desktop app, with
Electron's security practices already in place.

What `createDesktopApp` does:

- It serves the game from `app://game/` instead of `file://`, and nothing outside the game's folder (a symbolic link
  inside it can't lead out either). The page doesn't get `file://` privileges, and `'self'` in your content security
  policy means only the game.
- Every response carries `X-Content-Type-Options: nosniff`, and HTML and SVG carry a content security policy
  (`DEFAULT_CSP`, or yours with `csp`), so the policy holds even if your `index.html` doesn't set one. Only `GET` and
  `HEAD` are answered.
- Every window runs with `sandbox` (`app.enableSandbox()`), without Node and with `contextIsolation`. It doesn't
  navigate, open windows or embed pages.
- It denies every permission except fullscreen.
- Only one copy runs at a time: two would overwrite each other's saves in `localStorage`. Opening a second one brings
  the first to the front.
- The window opens maximized and, when restored, keeps the game's aspect ratio. F11, Alt+Enter and Ctrl+Cmd+F toggle
  fullscreen.
- It has no Reload or page zoom: Electron's default menu isn't used (Ctrl/Cmd+R would drop unsaved progress). macOS gets
  a minimal menu; Windows and Linux, none. `menu` sets your own.
- Closing the window asks the game first (see [Closing the window](#closing-the-window)). If the game doesn't answer, a
  dialog lets the player wait or quit; if its page crashes, another offers to open it again.
- The bridge (`preload.cjs`) gives the game the window's fullscreen (which Escape doesn't close, so Escape can still
  open your menu) and a way to quit, and answers only the main page served from `app://`.

## Usage

```js
// electron/main.cjs
const path = require('node:path');
const { createDesktopApp } = require('./tenfold-main.cjs');

createDesktopApp({
  dist: path.join(__dirname, '..', 'dist'),
  title: 'My RPG',
  userDataEnv: 'MYGAME_USER_DATA',            // another data folder when unpackaged, for tests
  ipc: (ipcMain, fromGame, game) => {          // your own messages
    game.handle('save:export', (e, data) => { /* only the game's main page gets here */ });
  },
  beforeWindow: () => { /* e.g. migrate old data */ },
});
```

Other options: `width` and `height` (1152×648, the restored size), `maximize` (true), `icon` (by default `icon.ico` on
Windows and `icon.png` elsewhere, inside `dist`), `background` (`'#000000'`, while loading), `preload` (by default
`preload.cjs` next to the main file), `csp` (the policy sent with the HTML; `false` sends none), `menu` (an Electron menu
template, or `null` for none) and `text` (the texts of the system dialogs: `leave`, `cancel`, `crashed`,
`crashedDetail`, `reopen`, `quit`, `frozen`, `frozenDetail` and `wait`; in English by default,
`DEFAULT_TEXT`).

**Your own messages.** `game.on` and `game.handle` work like `ipcMain.on` and `ipcMain.handle`, but only the game's
main page (served from `app://game/`, not a frame inside it) reaches your listener: anything else gets `null` from a
`sendSync` and a rejected `invoke`. Prefer them over `ipcMain` plus `fromGame(e)`, which is easy to forget in one
handler. Treat every argument as untrusted all the same: check its type and size before using it.

**Testing the protocol.** `createServe(dist, { csp })` is the `app://` handler on its own, and the module only loads
Electron inside `createDesktopApp`, so you can test it in Node with `new Request('app://game/...')`.

**Copy, don't require from `node_modules`.** If Tenfold is in `devDependencies` (the usual case: Vite bundles the
rest), the installer doesn't include it. Copy `desktop/main.cjs` and `desktop/preload.cjs` into your Electron folder
(as `tenfold-main.cjs` and `preload.cjs` above). The preload must be a single file anyway: with `sandbox`, a preload
can't `require` other modules.

In the game, [`tenfold-engine/platform/desktop`](platform.md) tells whether it runs in the app (`isDesktop`, `canQuit`,
`quitGame`), and `tenfold-engine/platform/fullscreen` uses the window's fullscreen when the bridge is there.

## Closing the window

The close button, Cmd+Q and Alt+F4 don't close the window right away if the game registered with `onCloseRequest`: it
decides, and closes with `quitGame()`.

```ts
import { confirmQuit, onCloseRequest, quitGame } from 'tenfold-engine/platform/desktop';

onCloseRequest(async () => {
  if (saved() || await confirmQuit('You have unsaved progress.', 'It will be lost if you quit now.')) quitGame();
});
```

`confirmQuit` is a system dialog, useful in the middle of a battle or a scene. When the player is free on the map you
can ask with your own menus and offer to save. If nobody registered, the window closes.

If the page doesn't answer within two seconds (it is stuck, or the computer is slow), a system dialog says the game isn't
responding and offers to wait or to quit without saving. If the game answers while the dialog is open, the dialog goes
away and your `onCloseRequest` runs as usual.

Shutting the system down doesn't ask: for 20 seconds after the system announces it, the window closes right away. If the
shutdown is cancelled, closing asks again after that.

## More hardening

The template covers the window and the protocol. Two more things belong to your build:

- **A content security policy** in `index.html` too, for the production build only (Vite's dev server injects inline
  code), so the browser build is covered and the app is covered twice. The template's `DEFAULT_CSP` works with Phaser:
  `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:;
  connect-src 'self' data: blob:; font-src 'self' data:; worker-src 'none'; object-src 'none'; frame-src 'none';
  base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'`. Keep your page's CSS
  in a file, not inline. `base-uri` and `form-action` don't fall back to `default-src`, so they have to be there. The
  last two turn on Trusted Types with no policy: nothing can write HTML or code as a string (`innerHTML`, `DOMParser`,
  `eval`), so an HTML injection fails even if a string reaches a DOM sink. The engine never does that; Phaser only does
  in its DOM game objects (`add.dom`) and when it loads CSS, HTML or XML files. If your game uses those, drop the two
  directives or create a Trusted Types policy for them.
- **Electron fuses** (with electron-builder, `build.electronFuses`): turn off `runAsNode`,
  `enableNodeOptionsEnvironmentVariable` and `enableNodeCliInspectArguments`; turn on
  `onlyLoadAppFromAsar`, `enableEmbeddedAsarIntegrityValidation` and `enableCookieEncryption`; and turn off
  `grantFileProtocolExtraPrivileges`.

Set `devTools` off in packaged builds; the template already does (`devTools: !app.isPackaged`; unpackaged, F12 opens
them). Sign and notarize your
installers, and leave the debug menu out of the build you ship ([Debug](debug.md)).
