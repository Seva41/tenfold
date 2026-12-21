// El puente de la app de escritorio (desktop/preload.cjs), si el juego corre dentro de ella: para ofrecer «Salir del
// juego» solo ahí (en el navegador no se puede cerrar la pestaña).
interface DesktopBridge {
  quit(): void;
  isFullscreen(): boolean;
  toggleFullscreen(): Promise<boolean>;
  onCloseRequest?(cb: () => void): void;
  confirmQuit?(message: string, detail: string): Promise<boolean>;
}

const bridge = (): DesktopBridge | undefined =>
  typeof window !== 'undefined' ? (window as unknown as { desktop?: DesktopBridge }).desktop : undefined;

/** El juego corre en la app de escritorio. */
export const isDesktop = () => !!bridge();
/** Se puede salir del juego desde el juego (solo en la app de escritorio). */
export const canQuit = () => typeof bridge()?.quit === 'function';
/** Cierra la app de escritorio (en el navegador no hace nada). */
export const quitGame = () => bridge()?.quit();
/**
 * Quién atiende el cierre de la ventana (la X, Cmd+Q, Alt+F4): la ventana no se cierra hasta que el juego llame a
 * `quitGame`, así puede preguntar si guardar. Sin nadie registrado, se cierra de una. En el navegador no hace nada.
 */
export const onCloseRequest = (cb: () => void) => bridge()?.onCloseRequest?.(cb);
/**
 * Aviso del sistema para salir sin guardar, para cuando el juego no puede preguntar con los suyos (un combate o una
 * escena a la mitad): true si el jugador eligió salir. En el navegador, true.
 */
export const confirmQuit = (message: string, detail = ''): Promise<boolean> => bridge()?.confirmQuit?.(message, detail) ?? Promise.resolve(true);
