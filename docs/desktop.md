# Desktop app

`tenfold-engine/desktop` is an Electron template for shipping your built game (Vite's `dist/`) as a desktop app, with
Electron's security practices already in place.

What `createDesktopApp` does:

- It serves the game from `app://game/` instead of `file://`, and nothing outside the game's folder. The page doesn't
  get `file://` privileges, and `'self'` in your content security policy means only the game.
- The window runs with `sandbox`, without Node and with `contextIsolation`. It doesn't navigate, open windows or embed
  pages.
- It denies every permission except fullscreen.
- Only one copy runs at a time: two would overwrite each other's saves in `localStorage`. Opening a second one brings
  the first to the front.
- The window opens maximized and, when restored, keeps the game's aspect ratio. F11, Alt+Enter and Ctrl+Cmd+F toggle
  fullscreen.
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
  ipc: (ipcMain, fromGame) => { /* your own messages; check fromGame(e) */ },
  beforeWindow: () => { /* e.g. migrate old data */ },
});
```

Other options: `width` and `height` (1152×648, the restored size), `maximize` (true), `icon` (by default `icon.ico` on
Windows and `icon.png` elsewhere, inside `dist`), `background` (`'#000000'`, while loading) and `preload` (by default
`preload.cjs` next to the main file).

**Copy, don't require from `node_modules`.** If Tenfold is in `devDependencies` (the usual case: Vite bundles the
rest), the installer doesn't include it. Copy `desktop/main.cjs` and `desktop/preload.cjs` into your Electron folder
(as `tenfold-main.cjs` and `preload.cjs` above). The preload must be a single file anyway: with `sandbox`, a preload
can't `require` other modules.

In the game, [`tenfold-engine/platform/desktop`](platform.md) tells whether it runs in the app (`isDesktop`, `canQuit`,
`quitGame`), and `tenfold-engine/platform/fullscreen` uses the window's fullscreen when the bridge is there.

## More hardening

The template covers the window and the protocol. Two more things belong to your build:

- **A content security policy** in `index.html`, for the production build only (Vite's dev server injects inline
  code): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:;
  connect-src 'self'`. Keep your page's CSS in a file, not inline.
- **Electron fuses** (with electron-builder, `build.electronFuses`): turn off `runAsNode`,
  `enableNodeOptionsEnvironmentVariable` and `enableNodeCliInspectArguments`; turn on
  `onlyLoadAppFromAsar`, `enableEmbeddedAsarIntegrityValidation` and `enableCookieEncryption`; and turn off
  `grantFileProtocolExtraPrivileges`.

Set `devTools` off in packaged builds; the template already does (`devTools: !app.isPackaged`).
