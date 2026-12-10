// Contador de cuadros por segundo (menú de depuración → «Contador de fps»). Muestra los cuadros del último segundo, la
// frecuencia de la pantalla, detectada sola, y el cuadro más lento. El color compara los fps con esa frecuencia o, si
// hay un límite más bajo (framerate.ts), con el límite: libre, el juego dibuja un cuadro por
// refresco, así que lo ideal es igualarla, sea de 30, 60, 120 o 144 Hz. La detección es continua: si la ventana pasa a otra pantalla, se ajusta (`holdRefresh`).
// Es un elemento de la página y no de Phaser: queda encima del mapa, el combate y los menús sin depender de qué escena
// esté al frente. Su estilo (clase `fps`, con `bien`, `medio` y `bajo`) lo pone el CSS del juego: la política de
// contenido no deja estilos en línea.
import type Phaser from 'phaser';
import { frameLimit, refreshListeners } from './framerate';

/** Phaser.Core.Events.POST_STEP, escrito acá para que las pruebas carguen este archivo sin cargar Phaser. */
const POST_STEP = 'poststep';

/** Frecuencias de pantalla comunes: la medida se ajusta a la más cercana si está a menos del 8 %. */
export const REFRESH_RATES = [30, 60, 75, 90, 120, 144, 165, 240];
/** Intervalos entre cuadros que se recuerdan para detectar la frecuencia (de 0,5 s a 4 s según la pantalla). */
const HISTORY = 120;
/** Cada cuánto se reescribe el texto (ms). */
const REDRAW_MS = 250;
/**
 * Cuánto se recuerda la frecuencia más alta vista (ms). Cuando el juego no alcanza a la pantalla, los cuadros llegan
 * cada dos o tres refrescos y la medida baja: sin esta memoria, a 144 Hz y 40 fps diría «40 fps · 40 Hz» en verde. Si
 * la frecuencia más baja se mantiene este rato (la ventana pasó a otra pantalla), se toma.
 */
const HOLD_MS = 60000;

/**
 * La frecuencia que se muestra: la más alta vista en los últimos `HOLD_MS`. `prev` es la anterior y cuándo se vio por
 * última vez; `now` el momento actual.
 */
export function holdRefresh(prev: { hz: number; at: number } | null, measured: number | null, now: number) {
  if (measured === null) return prev;
  if (!prev || measured >= prev.hz || now - prev.at > HOLD_MS) return { hz: measured, at: now };
  return prev;
}

/**
 * Frecuencia de la pantalla según los intervalos entre cuadros (ms), o null si todavía hay pocos. Usa el percentil 10
 * y no la mediana: un cuadro nunca llega antes del refresco, pero sí después cuando el juego pierde cuadros. Si el juego
 * pierde uno de cada dos de forma pareja, se ve como la mitad de la frecuencia: no hay forma de distinguirlo desde acá.
 */
export function detectRefresh(intervals: number[]): number | null {
  // Fuera: intervalos imposibles (más de 500 Hz) y pausas (pestaña escondida, carga de un mapa).
  const v = intervals.filter(d => d > 2 && d < 100).sort((a, b) => a - b);
  if (v.length < 20) return null;
  const hz = 1000 / v[Math.floor(v.length * 0.1)];
  const near = REFRESH_RATES.reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a));
  return Math.abs(near - hz) / near < 0.08 ? near : Math.round(hz);
}

/** Qué tan cerca van los fps de la frecuencia de la pantalla: 'bien' (95 % o más), 'medio' (75 % o más) o 'bajo'. */
export function fpsGrade(fps: number, hz: number): 'bien' | 'medio' | 'bajo' {
  const r = fps / hz;
  return r >= 0.95 ? 'bien' : r >= 0.75 ? 'medio' : 'bajo';
}

let stop: (() => void) | null = null;

/** El contador está a la vista. */
export const fpsShown = () => !!stop;

/** Muestra u oculta el contador. Dura la sesión, como las demás opciones de depuración. */
export function toggleFps(game: Phaser.Game) {
  if (stop) { stop(); stop = null; return; }
  const el = document.createElement('div');
  el.className = 'fps';
  document.body.appendChild(el);
  // La frecuencia sale de los refrescos de la pantalla (framerate.ts), se dibujen o no: con el límite de fps de
  // las opciones se dibujan menos y los intervalos entre cuadros ya no la muestran.
  const intervals: number[] = [];  // los últimos HISTORY intervalos entre refrescos
  let lastRefresh = 0;
  const onRefresh = (time: number) => {
    if (lastRefresh) { intervals.push(time - lastRefresh); if (intervals.length > HISTORY) intervals.shift(); }
    lastRefresh = time;
  };
  const times: number[] = [];      // momento de cada cuadro dibujado en el último segundo
  const gaps: number[] = [];       // intervalo antes de cada uno de esos cuadros
  let last = 0, nextDraw = 0;
  let screen: { hz: number; at: number } | null = null;
  const onStep = (time: number) => {
    times.push(time); gaps.push(last ? time - last : 0);
    last = time;
    while (times[0] <= time - 1000) { times.shift(); gaps.shift(); }
    if (time < nextDraw) return;
    nextDraw = time + REDRAW_MS;
    // Los primeros cuadros tras abrirlo no llenan un segundo: se cuentan los que hay, llevados a un segundo.
    const span = times.length > 1 ? times[times.length - 1] - times[0] : 0;
    const fps = span >= 900 ? times.length : span > 0 ? Math.round(((times.length - 1) * 1000) / span) : 0;
    const worst = Math.max(0, ...gaps);
    screen = holdRefresh(screen, detectRefresh(intervals), time);
    const hz = screen?.hz, limit = frameLimit();
    // Con un límite más bajo que la pantalla, lo ideal es el límite.
    const goal = hz && limit ? Math.min(hz, limit) : hz;
    el.textContent = `${fps} fps${hz ? ` · ${hz} Hz` : ''}${limit ? ` · límite ${limit}` : ''}\npeor cuadro ${worst.toFixed(1).replace('.', ',')} ms`;
    el.className = `fps ${goal ? fpsGrade(fps, goal) : ''}`;
  };
  refreshListeners.add(onRefresh);
  game.events.on(POST_STEP, onStep);
  stop = () => { refreshListeners.delete(onRefresh); game.events.off(POST_STEP, onStep); el.remove(); };
}
