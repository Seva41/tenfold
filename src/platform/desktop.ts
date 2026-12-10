// El puente de la app de escritorio (desktop/preload.cjs), si el juego corre dentro de ella: para ofrecer «Salir del
// juego» solo ahí (en el navegador no se puede cerrar la pestaña).
interface DesktopBridge { quit(): void; isFullscreen(): boolean; toggleFullscreen(): Promise<boolean> }

const bridge = (): DesktopBridge | undefined =>
  typeof window !== 'undefined' ? (window as unknown as { desktop?: DesktopBridge }).desktop : undefined;

/** El juego corre en la app de escritorio. */
export const isDesktop = () => !!bridge();
/** Se puede salir del juego desde el juego (solo en la app de escritorio). */
export const canQuit = () => typeof bridge()?.quit === 'function';
/** Cierra la app de escritorio (en el navegador no hace nada). */
export const quitGame = () => bridge()?.quit();
