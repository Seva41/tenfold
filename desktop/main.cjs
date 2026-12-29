// Proceso principal de una app de escritorio con Electron para un juego ya compilado (la carpeta de Vite, `dist/`).
// Lo que hace, con la seguridad de Electron al día:
// - sirve el juego desde app://game/ y no desde file:// (la página no tiene los privilegios de file:// y 'self' en la
//   política de contenido es solo el juego), y nada fuera de la carpeta del juego (tampoco por un enlace simbólico);
// - cada respuesta lleva `X-Content-Type-Options: nosniff` y el HTML y los SVG, la política de contenido (`DEFAULT_CSP`,
//   o la tuya con `cfg.csp`): rige aunque el juego no la ponga en su index.html;
// - toda ventana corre con sandbox (`app.enableSandbox`), sin Node y con contextIsolation; no navega, no abre ventanas ni
//   incrusta páginas;
// - niega todo permiso salvo la pantalla completa;
// - no lleva el menú de fábrica de Electron, que trae Recargar (Ctrl/Cmd+R: borraba el avance sin guardar) y zoom;
// - cerrar la ventana le pregunta antes al juego (platform/desktop.ts: `onCloseRequest`); si la página no responde, un
//   aviso del sistema deja elegir entre esperar y salir, y si se cae, ofrece abrirla de nuevo;
// - una sola copia abierta a la vez (dos pisarían las partidas guardadas en localStorage);
// - abre maximizada y, restaurada, guarda la proporción; F11, Alt+Enter y Ctrl+Cmd+F alternan la pantalla completa;
// - el puente (preload.cjs) da al juego la pantalla completa de la ventana (Esc no la cierra) y salir del juego, y solo
//   atiende a la página principal servida por app:// (los mensajes propios del juego, también: `cfg.ipc` recibe `game`).
//
// Uso, en el `main` de tu app (por ejemplo `electron/main.cjs`):
//   require('tenfold-engine/desktop/main.cjs').createDesktopApp({ dist: path.join(__dirname, '..', 'dist'), title: 'Mi juego' });
// Si tenfold está en devDependencies, copia este archivo y preload.cjs a tu carpeta de Electron: el instalador solo
// lleva las dependencias de producción, y un preload con sandbox no puede cargar otros módulos.
// `electron` se carga dentro de createDesktopApp: así `createServe` se puede probar en Node, sin Electron.
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

/**
 * Política de contenido de fábrica: solo el propio juego; nada de código, estilos, páginas incrustadas ni formularios
 * de afuera. Phaser arma sus texturas base con imágenes `data:` y `blob:`. Con estilos en un archivo, no en línea.
 * Trusted Types sin políticas: nada puede escribir HTML ni código como texto (`innerHTML`, `DOMParser`, `eval`). El
 * motor no lo hace; Phaser, solo en sus objetos DOM (`add.dom`) y al cargar CSS, HTML o XML: un juego que los use
 * necesita otra política (`cfg.csp`).
 */
const DEFAULT_CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:", "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:", "font-src 'self' data:", "worker-src 'none'", "object-src 'none'", "frame-src 'none'",
  "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'",
].join('; ');

/**
 * El manejador del protocolo app:// para la carpeta `dist`: sirve solo archivos de adentro, con su tipo y sin dejar
 * que el navegador lo adivine, y el HTML y los SVG con la política de contenido (`csp`; false para no mandarla).
 * @param {string} dist
 * @param {{ csp?: string | false }} [opts]
 * @returns {(request: Request) => Promise<Response>}
 */
function createServe(dist, opts = {}) {
  const DIST = path.resolve(dist);
  const csp = opts.csp === undefined ? DEFAULT_CSP : opts.csp;
  const inside = (root, file) => file.startsWith(root + path.sep);
  /** La carpeta real (sin enlaces simbólicos), o null si no se puede saber (dentro de un asar, por ejemplo). */
  let realDist = null;
  const empty = status => new Response('', { status, headers: { 'x-content-type-options': 'nosniff' } });
  return async function serve(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return empty(405);
    const url = new URL(request.url);
    if (url.host !== 'game') return empty(404);
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { return empty(400); }
    const file = path.resolve(DIST, `.${rel}`);
    if (!inside(DIST, file)) return empty(404);
    try {
      // Un enlace simbólico dentro de dist no puede llevar a un archivo de afuera.
      realDist ??= fs.promises.realpath(DIST).catch(() => null);
      const root = await realDist;
      if (root) {
        const real = await fs.promises.realpath(file).catch(() => null);
        if (real && !inside(root, real)) return empty(404);
      }
      const data = await fs.promises.readFile(file);
      const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      const headers = { 'content-type': type, 'x-content-type-options': 'nosniff' };
      // También a un SVG: abierto como documento, puede correr código.
      if (csp && (type.startsWith('text/html') || type === 'image/svg+xml')) headers['content-security-policy'] = csp;
      return new Response(request.method === 'HEAD' ? null : data, { headers });
    } catch { return empty(404); }
  };
}

/** Textos de fábrica de los avisos del sistema (`cfg.text`). */
const DEFAULT_TEXT = {
  leave: 'Quit without saving', cancel: 'Cancel',
  crashed: 'The game closed unexpectedly', crashedDetail: 'Your saved games are safe. Progress since the last save was lost.',
  reopen: 'Open again', quit: 'Quit',
  frozen: 'The game is not responding', frozenDetail: 'If you quit now, progress since the last save will be lost.', wait: 'Wait',
};

/** Cuánto se espera a que la página responda a un pedido de cierre antes de preguntarle al jugador. */
const CLOSE_WAIT_MS = 2000;
/** Cuánto dura el permiso de cerrar sin preguntar después de que el sistema avisa que se apaga. */
const SESSION_END_MS = 20_000;

/**
 * El pedido de cierre a la página del juego. Si no contesta a tiempo (colgada, o una máquina lenta), decide el jugador:
 * cerrar sin preguntar perdía el avance. Si contesta con el aviso abierto, el aviso se retira y sigue el juego.
 * @param {object} o
 * @param {() => void} o.send Le manda el pedido a la página.
 * @param {(signal: AbortSignal) => Promise<boolean>} o.ask El aviso: true para salir. Con `signal` abortada tiene que cerrarse.
 * @param {() => void} o.quit
 * @param {number} [o.wait]
 */
function createCloseRequest({ send, ask, quit, wait = CLOSE_WAIT_MS }) {
  let timer = null, asking = null, sent = false;
  const settle = () => { clearTimeout(timer); timer = null; asking?.abort(); asking = null; sent = false; };
  const late = async () => {
    timer = null;
    const mine = asking = new AbortController();
    const leave = await ask(mine.signal);
    // Retirado mientras tanto: la respuesta ya no vale.
    if (asking !== mine) return;
    asking = null;
    if (leave) quit();
  };
  return {
    /** El jugador quiere cerrar. Un pedido que la página aún no leyó no se repite: le llegarían todos juntos. */
    request() {
      if (!sent) { sent = true; send(); }
      if (!asking) timer ??= setTimeout(late, wait);
    },
    /** La página recibió el pedido, se cayó o se cargó de nuevo: no hay nada que esperar. */
    settle,
  };
}

/**
 * El menú de la app. En macOS, lo mínimo (sin él no hay Cmd+Q ni Cmd+H); en los demás, ninguno.
 * @returns {Electron.MenuItemConstructorOptions[] | null}
 */
function menuTemplate(platform = process.platform) {
  if (platform !== 'darwin') return null;
  return [{ role: 'appMenu' }, { role: 'window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'close' }] }];
}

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
 * @param {string | false} [cfg.csp] Política de contenido del HTML (por defecto `DEFAULT_CSP`; false para no mandarla).
 * @param {Electron.MenuItemConstructorOptions[] | null} [cfg.menu] El menú de la app (por defecto `menuTemplate()`). Sin
 *   Recargar: perdería el avance sin guardar.
 * @param {Partial<typeof DEFAULT_TEXT>} [cfg.text] Textos de los avisos del sistema (en inglés de fábrica).
 * @param {(ipc: Electron.IpcMain, fromGame: (e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => boolean, game: GameIpc) => void} [cfg.ipc]
 *   Mensajes propios del juego. Con `game.on` y `game.handle` solo llegan los de su página principal; con `ipc`
 *   directamente, `fromGame` dice si vienen de ahí.
 * @param {() => void} [cfg.beforeWindow] Algo que hacer antes de abrir la ventana (por ejemplo, migrar datos).
 */
function createDesktopApp(cfg) {
  const { app, BrowserWindow, dialog, ipcMain, Menu, powerMonitor, protocol, session } = require('electron');
  const text = { ...DEFAULT_TEXT, ...cfg.text };
  const DIST = path.resolve(cfg.dist);
  const ORIGIN = 'app://game';
  const ICON = cfg.icon ?? path.join(DIST, process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  const W = cfg.width ?? 1152, H = cfg.height ?? 648;
  app.enableSandbox();
  protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
  if (!app.isPackaged && cfg.userDataEnv && process.env[cfg.userDataEnv]) app.setPath('userData', process.env[cfg.userDataEnv]);
  const primary = app.requestSingleInstanceLock();
  if (!primary) { app.quit(); return; }

  let mainWindow = null;
  // Cerrar la ventana no la cierra de una: decide el juego y, si la página no responde en CLOSE_WAIT_MS, el jugador
  // (`createCloseRequest`). Al apagar o cerrar la sesión del sistema no se pregunta.
  let allowClose = false;
  const forceQuit = () => { allowClose = true; app.quit(); };
  // El sistema avisó que se apaga o que se cierra la sesión: por un rato no se pregunta. Vence solo porque un apagado se
  // puede cancelar: antes quedaba para siempre y, al seguir jugando, cerrar la ventana perdía el avance sin preguntar.
  let sessionEndUntil = 0;
  const sessionEnding = () => { sessionEndUntil = Date.now() + SESSION_END_MS; };
  const mayClose = () => allowClose || Date.now() < sessionEndUntil;
  const closing = createCloseRequest({
    send: () => mainWindow?.webContents.send('app:close-request'),
    quit: forceQuit,
    ask: async signal => {
      if (mayClose() || !mainWindow) return true;
      const { response } = await dialog.showMessageBox(mainWindow, { type: 'warning', buttons: [text.leave, text.wait], defaultId: 1, cancelId: 1,
        noLink: true, title: cfg.title, message: text.frozen, detail: text.frozenDetail, signal });
      return response === 0;
    },
  });
  const fromGame = e => !!mainWindow && !mainWindow.isDestroyed() && e.sender === mainWindow.webContents && !!e.senderFrame
    && !e.senderFrame.parent && e.senderFrame.url.startsWith(`${ORIGIN}/`);

  /**
   * @typedef {object} GameIpc
   * @property {(channel: string, listener: (e: Electron.IpcMainEvent, ...args: any[]) => void) => void} on
   *   Como `ipcMain.on`, solo con mensajes de la página principal del juego (los demás no llegan; un `sendSync` recibe null).
   * @property {(channel: string, handler: (e: Electron.IpcMainInvokeEvent, ...args: any[]) => unknown) => void} handle
   *   Como `ipcMain.handle`, solo para la página principal del juego (a las demás, el `invoke` les falla).
   */
  /** @type {GameIpc} */
  const game = {
    on: (channel, listener) => ipcMain.on(channel, (e, ...args) => {
      if (fromGame(e)) listener(e, ...args); else e.returnValue = null;
    }),
    handle: (channel, handler) => ipcMain.handle(channel, (e, ...args) => {
      if (!fromGame(e)) throw new Error('Mensaje de una página que no es el juego');
      return handler(e, ...args);
    }),
  };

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
      if (input.key === 'F12' && !app.isPackaged) { win.webContents.toggleDevTools(); event.preventDefault(); return; }
      if (input.key === 'F11' || (input.key === 'Enter' && input.alt) || (input.meta && input.control && input.key.toLowerCase() === 'f')) {
        // Mantener la tecla la repite: solo cuenta la primera (si no, entraba y salía sin parar).
        if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen());
        event.preventDefault();
      }
    });
    const changed = () => { if (!win.isDestroyed()) win.webContents.send('fullscreen:changed', win.isFullScreen()); };
    win.on('enter-full-screen', changed);
    win.on('leave-full-screen', changed);
    // El zoom de una versión con el menú de fábrica queda guardado, y sin menú no habría cómo quitarlo.
    win.webContents.on('did-finish-load', () => { win.webContents.setZoomLevel(0); closing.settle(); });
    win.on('close', e => {
      if (mayClose() || win.webContents.isCrashed()) return;
      e.preventDefault();
      closing.request();
    });
    win.on('query-session-end', sessionEnding);
    win.on('session-end', sessionEnding);
    win.webContents.on('render-process-gone', async (_e, details) => {
      closing.settle();
      if (mayClose() || details.reason === 'clean-exit') return;
      console.error('La página del juego se cayó:', details.reason, details.exitCode);
      const { response } = await dialog.showMessageBox(win, { type: 'error', buttons: [text.reopen, text.quit], defaultId: 0, cancelId: 1,
        noLink: true, title: cfg.title, message: text.crashed, detail: text.crashedDetail });
      if (win.isDestroyed()) return;
      if (response === 0) win.webContents.reload(); else forceQuit();
    });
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
  game.on('app:quit', forceQuit);
  // El juego recibió el pedido de cierre: desde ahí espera al jugador, sin plazo.
  game.on('app:close-ack', closing.settle);
  game.handle('app:confirm-quit', async (_e, message, detail) => {
    const { response } = await dialog.showMessageBox(mainWindow, { type: 'warning', buttons: [text.leave, text.cancel], defaultId: 1, cancelId: 1,
      noLink: true, title: cfg.title, message: String(message ?? ''), detail: String(detail ?? '') });
    return response === 0;
  });
  game.on('fullscreen:get', e => { e.returnValue = BrowserWindow.fromWebContents(e.sender)?.isFullScreen() ?? false; });
  game.handle('fullscreen:toggle', e => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win) return false;
    win.setFullScreen(!win.isFullScreen());
    return true;
  });
  cfg.ipc?.(ipcMain, fromGame, game);

  void app.whenReady().then(() => {
    protocol.handle('app', createServe(DIST, { csp: cfg.csp }));
    const allowed = new Set(['fullscreen']);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.has(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
    if (!app.isPackaged && process.platform === 'darwin' && fs.existsSync(ICON)) app.dock?.setIcon(ICON);
    const menu = cfg.menu === undefined ? menuTemplate() : cfg.menu;
    Menu.setApplicationMenu(menu && Menu.buildFromTemplate(menu));
    // macOS y Linux: al apagar o cerrar la sesión no se pregunta (impediría apagar).
    powerMonitor.on('shutdown', sessionEnding);
    cfg.beforeWindow?.();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}

module.exports = { createDesktopApp, createServe, createCloseRequest, menuTemplate, DEFAULT_CSP, DEFAULT_TEXT };
