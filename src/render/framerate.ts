// Tope de cuadros por segundo (el que el jugador elige en las opciones). Libre, el juego dibuja un cuadro por refresco de la
// pantalla (30, 60, 120, 144, 165 Hz…); con un tope dibuja menos y gasta menos batería y calor. Como todo avanza por
// tiempo, el juego va a la misma velocidad con cualquier tope.
//
// No se usa el tope de Phaser (`fps.limit`): solo se fija al crear el juego, descarta lo que sobra de cada cuadro (en una
// pantalla de 165 Hz, 60 daba 55) y no tiene tolerancia (en una de 60 Hz, 60 saltaba los refrescos que llegaban una
// fracción de milisegundo antes). Aquí cada refresco se dibuja si cae más cerca del momento previsto que el siguiente,
// y el momento previsto avanza de a un período exacto: el promedio es el tope aunque no divida la frecuencia.
import type Phaser from 'phaser';

/** El tope vigente (fps; 0 es libre): lo da quien instala el limitador y se lee en cada refresco. */
let limitOf: () => number = () => 0;
export const frameLimit = () => limitOf();

/** Avisos de cada refresco de la pantalla, se dibuje o no (el contador de fps detecta la frecuencia con ellos). */
export const refreshListeners = new Set<(time: number) => void>();

/** Decide qué refrescos se dibujan. Sin Phaser, para probarlo solo. */
export class FrameGate {
  /** Intervalo entre refrescos de la pantalla (ms), promediado; 0 hasta medir el primero. */
  interval = 0;
  private last = 0;
  /** Cuándo toca el próximo cuadro. */
  private next = 0;

  /** Si el refresco que llega en `time` (ms) se dibuja con un tope de `limit` fps (0: libre). */
  pass(time: number, limit: number): boolean {
    if (this.last) {
      const d = Math.min(Math.max(time - this.last, 1), 100);
      // El primero se toma tal cual: partir de un valor supuesto hacía disparejos los primeros cuadros.
      this.interval = this.interval ? this.interval + (d - this.interval) * 0.1 : d;
    }
    this.last = time;
    if (!limit) return true;
    if (time + this.interval / 2 < this.next) return false;
    const period = 1000 / limit;
    this.next += period;
    // Al poner el tope, tras una pausa (pestaña escondida, un tirón) o con un tope más alto que la pantalla: de nuevo.
    if (this.next <= time) this.next = time + period;
    return true;
  }
}

/**
 * Pone el tope en el ciclo de Phaser: cada refresco pasa por `FrameGate` antes de dar un paso. Se llama justo después
 * de crear el juego, antes de que arranque el ciclo (Phaser lo arranca cuando terminan de cargar sus texturas base):
 * `TimeStep.start` y `wake` toman `this.step`, que desde aquí es el de este archivo. `limit` se lee en cada refresco,
 * así que cambiar el tope (en las opciones del juego) vale al instante.
 */
export function installFrameLimiter(game: Phaser.Game, limit: () => number) {
  limitOf = limit;
  const loop = game.loop, step = loop.step, gate = new FrameGate();
  loop.step = (time: number) => {
    refreshListeners.forEach(f => f(time));
    if (gate.pass(time, limit())) step.call(loop, time);
  };
  // Si el ciclo ya hubiera arrancado, seguiría llamando al paso de antes: se reinicia con el nuevo.
  if (loop.started && loop.running) {
    const l = loop as unknown as { raf: Phaser.DOM.RequestAnimationFrame; forceSetTimeOut: boolean; _target: number };
    l.raf.stop();
    l.raf.start(loop.step, l.forceSetTimeOut, l._target);
  }
}
