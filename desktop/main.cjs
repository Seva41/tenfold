// Proceso principal de una app de escritorio con Electron para un juego ya compilado (la carpeta de Vite, `dist/`).
// Lo que hace, con la seguridad de Electron al día:
// - sirve el juego desde app://game/ y no desde file:// (la página no tiene los privilegios de file:// y 'self' en la
//   política de contenido es solo el juego), y nada fuera de la carpeta del juego;
// - la ventana corre con sandbox, sin Node y con contextIsolation; no navega, no abre ventanas ni incrusta páginas;
// - niega todo permiso salvo la pantalla completa;
// - una sola copia abierta a la vez (dos pisarían las partidas guardadas en localStorage);
// - abre maximizada y, restaurada, guarda la proporción; F11, Alt+Enter y Ctrl+Cmd+F alternan la pantalla completa;
// - el puente (preload.cjs) da al juego la pantalla completa de la ventana (Esc no la cierra) y salir del juego, y solo
//   atiende a la página principal servida por app://.
//
// Uso, en el `main` de tu app (por ejemplo `electron/main.cjs`):
//   require('tenfold-engine/desktop/main.cjs').createDesktopApp({ dist: path.join(__dirname, '..', 'dist'), title: 'Mi juego' });
// Si tenfold está en devDependencies, copia este archivo y preload.cjs a tu carpeta de Electron: el instalador solo
// lleva las dependencias de producción, y un preload con sandbox no puede cargar otros módulos.
const { app, BrowserWindow, ipcMain, protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

/**
 * @param {object} cfg
 * @param {string} cfg.dist Carpeta del juego compilado (con index.html).
 * @param {string} cfg.title Título de la ventana.
 * @param {number} [cfg.width] Tamaño de la ventana al restaurarla (1152×648).
 * @param {number} [cfg.height]
 * @param {boolean} [cfg.maximize] Abre maximizada (true).
 * @param {string} [cfg.icon] Ícono de la ventana (por defecto icon.ico en Windows e icon.png en los demás, dentro de dist).
 * @param {string} [cfg.background] Color de fondo mientras carga ('#000000').
 * @param {string} [cfg.userDataEnv] Variable de entorno con otra carpeta de datos, solo sin empaquetar (para pruebas que no toquen las partidas de verdad).
 * @param {string} [cfg.preload] El puente (por defecto, preload.cjs junto a este archivo).
 * @param {(ipc: Electron.IpcMain, fromGame: (e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => boolean) => void} [cfg.ipc]
 *   Mensajes propios del juego; `fromGame` dice si vienen de su página principal.
 * @param {() => void} [cfg.beforeWindow] Algo que hacer antes de abrir la ventana (por ejemplo, migrar datos).
 */
function createDesktopApp(cfg) {
  const DIST = path.resolve(cfg.dist);
  const ORIGIN = 'app://game';
  const ICON = cfg.icon ?? path.join(DIST, process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  const W = cfg.width ?? 1152, H = cfg.height ?? 648;
  protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
  if (!app.isPackaged && cfg.userDataEnv && process.env[cfg.userDataEnv]) app.setPath('userData', process.env[cfg.userDataEnv]);
  const primary = app.requestSingleInstanceLock();
  if (!primary) { app.quit(); return; }

  let mainWindow = null;
  const fromGame = e => !!mainWindow && !mainWindow.isDestroyed() && e.sender === mainWindow.webContents && !!e.senderFrame
    && !e.senderFrame.parent && e.senderFrame.url.startsWith(`${ORIGIN}/`);

  async function serve(request) {
    const url = new URL(request.url);
    if (url.host !== 'game') return new Response('', { status: 404 });
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { return new Response('', { status: 400 }); }
    const file = path.resolve(DIST, `.${rel}`);
    if (!file.startsWith(DIST + path.sep)) return new Response('', { status: 404 });
    try {
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' } });
    } catch { return new Response('', { status: 404 }); }
  }

  function createWindow() {
    const win = new BrowserWindow({
      width: W, height: H, useContentSize: true, minWidth: Math.round(W / 2), minHeight: Math.round(H / 2), show: false,
      backgroundColor: cfg.background ?? '#000000', autoHideMenuBar: true, title: cfg.title, icon: ICON,
      webPreferences: {
        contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, spellcheck: false,
        devTools: !app.isPackaged,
        preload: cfg.preload ?? path.join(__dirname, 'preload.cjs'),
        // Sin esperar un gesto para el audio: un botón del mando no cuenta como gesto.
        autoplayPolicy: 'no-user-gesture-required',
      },
    });
    mainWindow = win;
    // Maximizada llena el escritorio (el juego pone franjas); restaurada guarda la proporción del juego.
    const aspect = () => win.setAspectRatio(win.isMaximized() ? 0 : W / H);
    win.on('maximize', aspect);
    win.on('unmaximize', aspect);
    win.once('ready-to-show', () => { if (cfg.maximize ?? true) win.maximize(); win.show(); aspect(); });
    void win.loadURL(`${ORIGIN}/index.html`);
    win.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if (input.key === 'F11' || (input.key === 'Enter' && input.alt) || (input.meta && input.control && input.key.toLowerCase() === 'f')) { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    });
    const changed = () => { if (!win.isDestroyed()) win.webContents.send('fullscreen:changed', win.isFullScreen()); };
    win.on('enter-full-screen', changed);
    win.on('leave-full-screen', changed);
    win.on('closed', () => { if (mainWindow === win) mainWindow = null; });
  }

  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-navigate', e => e.preventDefault());
    contents.on('will-redirect', e => e.preventDefault());
    contents.on('will-attach-webview', e => e.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  ipcMain.on('app:quit', e => { if (fromGame(e)) app.quit(); });
  ipcMain.on('fullscreen:get', e => { e.returnValue = fromGame(e) ? (BrowserWindow.fromWebContents(e.sender)?.isFullScreen() ?? false) : false; });
  ipcMain.handle('fullscreen:toggle', e => {
    const win = fromGame(e) && BrowserWindow.fromWebContents(e.sender);
    if (!win) return false;
    win.setFullScreen(!win.isFullScreen());
    return true;
  });
  cfg.ipc?.(ipcMain, fromGame);

  void app.whenReady().then(() => {
    protocol.handle('app', serve);
    const allowed = new Set(['fullscreen']);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.has(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
    if (!app.isPackaged && process.platform === 'darwin' && fs.existsSync(ICON)) app.dock?.setIcon(ICON);
    cfg.beforeWindow?.();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}

module.exports = { createDesktopApp };
