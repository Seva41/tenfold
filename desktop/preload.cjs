// Puente entre la ventana de escritorio y el juego (main.cjs). Con sandbox, un preload no puede cargar otros módulos:
// todo va en este archivo. El juego lo ve como `window.desktop` (platform/fullscreen.ts usa su pantalla completa, que
// Esc no cierra, en vez de la del documento).
const { contextBridge, ipcRenderer } = require('electron');

let full = ipcRenderer.sendSync('fullscreen:get');
ipcRenderer.on('fullscreen:changed', (_e, on) => { full = on; });

// Cerrar la ventana (main.cjs): se avisa que el pedido llegó y decide el juego (platform/desktop.ts: `onCloseRequest`). Si
// nadie lo atiende, se sale de una.
let onClose = null;
ipcRenderer.on('app:close-request', () => {
  ipcRenderer.send('app:close-ack');
  if (onClose) onClose(); else ipcRenderer.send('app:quit');
});

contextBridge.exposeInMainWorld('desktop', {
  /** Cierra el juego (un «Salir del juego» en el título, o tras atender el cierre de la ventana). */
  quit: () => ipcRenderer.send('app:quit'),
  onCloseRequest: cb => { onClose = typeof cb === 'function' ? cb : null; },
  /** Aviso del sistema para salir sin guardar: true si el jugador eligió salir. */
  confirmQuit: (message, detail) => ipcRenderer.invoke('app:confirm-quit', String(message), String(detail ?? '')),
  isFullscreen: () => full,
  /** Espera a que la ventana avise que terminó (en macOS la transición dura casi un segundo), con un tope. */
  toggleFullscreen: () => new Promise(resolve => {
    const want = !full, t0 = Date.now();
    ipcRenderer.invoke('fullscreen:toggle');
    const check = () => (full === want || Date.now() - t0 > 1500 ? resolve(full) : setTimeout(check, 50));
    check();
  }),
});
