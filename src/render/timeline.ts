// El reloj de una cinemática: cuenta los segundos, avisa en cada momento (un sonido, un temblor, alguien que salta) y
// despierta a quien la espera cuando termina o cuando la escena se cierra a la mitad. Con él, `FrameCap`, que limita
// cuántas veces por segundo se dibuja. Sin Phaser: `scene.events` se le pasa y solo se le pide avisar del cierre.

/** Algo que pasa en el segundo `at`. */
export interface Cue { at: number; run: () => void }

/** Lo que se usa de `scene.events`. */
export interface ShutdownEvents {
  once(event: string, fn: () => void): unknown;
  off(event: string, fn: () => void): unknown;
}

/** Un cuadro muy largo (la ventana estuvo sin foco) avanza a lo más esto, para no saltarse la escena. */
const MAX_STEP_MS = 100;

export class Timeline {
  private clock: number | null = null;
  private end = 0;
  private cues: Cue[] = [];
  private finish: ((completed: boolean) => void) | null = null;
  private readonly cut = () => this.stop();

  /** Con los eventos de la escena (`scene.events`), se corta sola si la escena se cierra. */
  constructor(private readonly events?: ShutdownEvents) {}

  /** Segundo en que va, o null si no se está viendo. */
  get time(): number | null { return this.clock; }

  /**
   * Empieza (y corta la que hubiera). La promesa da true si llegó a su fin y false si se cortó antes: en ese caso la
   * escena puede estar cerrada y no hay que tocarla. Con `end` en `Infinity` sigue hasta `stop`.
   */
  play(cues: readonly Cue[], end: number): Promise<boolean> {
    this.stop();
    this.cues = [...cues].sort((a, b) => a.at - b.at);
    this.end = end;
    this.clock = 0;
    this.events?.once('shutdown', this.cut);
    return new Promise(res => { this.finish = res; });
  }

  /** Avanza `delta` milisegundos y corre lo que tocaba. Devuelve true en el cuadro en que termina. */
  update(delta: number): boolean {
    if (this.clock === null) return false;
    this.clock += Math.min(delta, MAX_STEP_MS) / 1000;
    // Un aviso puede cortarla o empezar otra: se vuelve a mirar el reloj en cada vuelta.
    while (this.clock !== null && this.cues.length && this.cues[0].at <= this.clock) this.cues.shift()!.run();
    if (this.clock === null || this.clock < this.end) return false;
    this.close(true);
    return true;
  }

  /** La corta: lo que faltaba no corre. */
  stop() { if (this.clock !== null) this.close(false); }

  private close(completed: boolean) {
    this.clock = null;
    this.cues = [];
    this.events?.off('shutdown', this.cut);
    const finish = this.finish;
    this.finish = null;
    finish?.(completed);
  }
}

/** Deja dibujar a lo más `fps` veces por segundo: un dibujo en pixel art no necesita más y cuesta menos. */
export class FrameCap {
  private next = 0;
  /** `time`, el reloj de la escena (ms). True si toca dibujar. */
  ready(time: number, fps: number): boolean {
    if (time < this.next) return false;
    this.next = time + 1000 / fps - 2; // el margen evita saltarse un refresco que llega un poco antes
    return true;
  }
  /** El próximo cuadro se dibuja siempre. */
  reset() { this.next = 0; }
}
