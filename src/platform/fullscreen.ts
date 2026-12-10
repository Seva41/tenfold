// Pantalla completa, en el navegador y en la app de escritorio.

/** La app de escritorio expone la pantalla completa de su ventana (en Electron, desde el preload). */
const desktop = typeof window !== 'undefined' ? (window as unknown as { desktop?: { isFullscreen(): boolean; toggleFullscreen(): Promise<boolean> } }).desktop : undefined;

/**
 * En la app es la de la ventana: la del documento se cierra con Esc, y Esc suele abrir el menú del juego. En el
 * navegador es la del documento, con Esc reservado para el juego donde se puede (Chrome y Edge: `keyboard.lock`; ahí se
 * sale manteniendo Esc apretado).
 */
export const fullscreen = {
  get on() {
    if (desktop) return desktop.isFullscreen();
    return typeof document !== 'undefined' && (!!document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches);
  },
  async toggle() {
    try {
      if (desktop) {
        if (document.fullscreenElement) await document.exitFullscreen();
        await desktop.toggleFullscreen();
        return;
      }
      const kb = (navigator as unknown as { keyboard?: { lock?(keys: string[]): Promise<void>; unlock?(): void } }).keyboard;
      if (document.fullscreenElement) { kb?.unlock?.(); await document.exitFullscreen(); }
      else { await document.documentElement.requestFullscreen(); await kb?.lock?.(['Escape']).catch(() => undefined); }
    } catch { /* el navegador no lo permite */ }
  },
};
