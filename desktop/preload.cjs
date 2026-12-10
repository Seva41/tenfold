// Puente entre la ventana de escritorio y el juego (main.cjs). Con sandbox, un preload no puede cargar otros módulos:
// todo va en este archivo. El juego lo ve como `window.desktop` (platform/fullscreen.ts usa su pantalla completa, que
// Esc no cierra, en vez de la del documento).
const { contextBridge, ipcRenderer } = require('electron');

let full = ipcRenderer.sendSync('fullscreen:get');
ipcRenderer.on('fullscreen:changed', (_e, on) => { full = on; });

contextBridge.exposeInMainWorld('desktop', {
  /** Cierra el juego (un «Salir del juego» en el título). */
  quit: () => ipcRenderer.send('app:quit'),
  isFullscreen: () => full,
  /** Espera a que la ventana avise que terminó (en macOS la transición dura casi un segundo), con un tope. */
  toggleFullscreen: () => new Promise(resolve => {
    const want = !full, t0 = Date.now();
    ipcRenderer.invoke('fullscreen:toggle');
    const check = () => (full === want || Date.now() - t0 > 1500 ? resolve(full) : setTimeout(check, 50));
    check();
  }),
});
