// Control de videojuegos. Lee los mandos con la Gamepad API (navegador y app de escritorio) y convierte cada botón en
// la tecla que equivale: el resto del juego solo sabe de teclas, así que mapa, menús, diálogos y combate funcionan sin
// cambios. Los textos de ayuda muestran los botones del mando cuando lo último que se usó fue el mando, o siempre los
// de un mando o siempre las teclas si el menú de depuración lo fuerza (`Pad.force`); se dibujan como botones
// (render/glyphs.ts) y, donde no se puede, se escriben (`keyText`).
//
//   Cruceta o palanca izquierda → flechas      A (✕ en PlayStation, B en Nintendo: el de abajo) → Enter
//   B (○, A en Nintendo: el de la derecha) → Esc  Start / Options / + → Esc (abre el menú)
//   L3 (apretar la palanca izquierda) → alterna correr y caminar, como Shift
//
// Mantener una dirección repite como el teclado (`REPEAT_DELAY`, `REPEAT_MS`). Los eventos llevan `pad` con el botón,
// por si alguien necesita distinguirlos (por ejemplo, un teclado en pantalla para escribir un nombre).

import { uiText } from '../text/locale';

export type PadButton = 'a' | 'b' | 'start' | 'up' | 'down' | 'left' | 'right';
export type PadKeyboardEvent = KeyboardEvent & { pad?: PadButton };

/** Botón de la asignación estándar → tecla que lo reemplaza. */
const KEYS: Record<PadButton, { key: string; keyCode: number }> = {
  a: { key: 'Enter', keyCode: 13 }, b: { key: 'Escape', keyCode: 27 }, start: { key: 'Escape', keyCode: 27 },
  up: { key: 'ArrowUp', keyCode: 38 }, down: { key: 'ArrowDown', keyCode: 40 }, left: { key: 'ArrowLeft', keyCode: 37 }, right: { key: 'ArrowRight', keyCode: 39 },
};
const BUTTONS: [PadButton, number][] = [['a', 0], ['b', 1], ['start', 9], ['up', 12], ['down', 13], ['left', 14], ['right', 15]];
const L3 = 10;
const DIRS: PadButton[] = ['up', 'down', 'left', 'right'];
/** Cuánto hay que inclinar la palanca para que cuente como dirección. */
const DEADZONE = 0.5;
const REPEAT_DELAY = 320;
const REPEAT_MS = 85;

export type Style = 'xbox' | 'ps' | 'nintendo';

export const Pad = {
  /** Lo último que se usó fue el mando (los textos nombran sus botones). */
  active: false,
  /** Hay un mando conectado. */
  connected: false,
  style: 'xbox' as Style,
  /** L3 alterna correr: se suma a Shift en el mapa. */
  run: false,
  /** Avisos (correr o caminar): los pone el juego, que decide cómo mostrarlos. */
  notify: null as ((msg: string) => void) | null,
  /**
   * Qué botones nombran los textos: 'auto' según lo último que se usó; 'keys' siempre el teclado; un estilo de mando,
   * siempre ese mando aunque se juegue con teclado. Lo cambia el menú de depuración (dura la sesión).
   */
  force: 'auto' as 'auto' | 'keys' | Style,
  /** Mando cuyos botones se muestran en los textos, o null si se muestran las teclas. */
  shown(): Style | null {
    if (Pad.force === 'keys') return null;
    if (Pad.force !== 'auto') return Pad.force;
    return Pad.active ? Pad.style : null;
  },
};

const held = new Map<PadButton, number>();   // botón → cuándo toca la próxima repetición
let l3Held = false;

function styleOf(id: string): Style {
  if (/054c|sony|playstation|dualshock|dualsense/i.test(id)) return 'ps';
  if (/057e|nintendo|switch|pro controller|joy-con/i.test(id)) return 'nintendo';
  return 'xbox';
}

function send(type: 'keydown' | 'keyup', b: PadButton, repeat = false) {
  const { key, keyCode } = KEYS[b];
  const e = new KeyboardEvent(type, { key, code: key, repeat, bubbles: true, cancelable: true }) as PadKeyboardEvent;
  // Phaser lee keyCode, que el constructor no deja fijar.
  Object.defineProperty(e, 'keyCode', { get: () => keyCode });
  Object.defineProperty(e, 'which', { get: () => keyCode });
  e.pad = b;
  window.dispatchEvent(e);
}

function poll(now: number) {
  const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected);
  Pad.connected = pads.length > 0;
  const down = new Set<PadButton>();
  let l3 = false;
  // El navegador entrega el mando también a una ventana sin foco: sin esto, jugar a otra cosa movería al personaje. Lo
  // que estaba apretado se suelta (abajo, como si se soltara el botón).
  for (const p of document.hasFocus() ? pads : []) {
    for (const [b, i] of BUTTONS) if (p.buttons[i]?.pressed) down.add(b);
    if (p.buttons[L3]?.pressed) l3 = true;
    // Palanca izquierda: solo el eje que más se inclina (sin diagonales, como la cruceta en el mapa).
    const [x = 0, y = 0] = p.axes;
    if (Math.max(Math.abs(x), Math.abs(y)) > DEADZONE) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'));
  }
  if (down.size || l3) {
    if (!Pad.active) Pad.active = true;
    Pad.style = styleOf(pads.find(p => p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > DEADZONE))?.id ?? pads[0].id);
  }
  for (const [b, next] of held) {
    if (!down.has(b)) { held.delete(b); send('keyup', b); }
    else if (DIRS.includes(b) && now >= next) { held.set(b, now + REPEAT_MS); send('keydown', b, true); }
  }
  for (const b of down) if (!held.has(b)) { held.set(b, now + REPEAT_DELAY); send('keydown', b); }
  if (l3 && !l3Held) { Pad.run = !Pad.run; Pad.notify?.(Pad.run ? uiText.pad.run : uiText.pad.walk); }
  l3Held = l3;
  // Sin mandos no se sigue leyendo en cada cuadro: el navegador avisa cuando aparece uno (gamepadconnected, que en
  // Chromium llega con el primer botón que se aprieta).
  if (pads.length || held.size) requestAnimationFrame(poll);
  else polling = false;
}

let polling = false;
function startPolling() {
  if (polling) return;
  polling = true;
  requestAnimationFrame(poll);
}

if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
  // Una lectura al cargar (un mando ya conectado, o el simulado de tools/pad-test.ts) y después, con cada mando nuevo.
  startPolling();
  window.addEventListener('gamepadconnected', startPolling);
  // El teclado de verdad devuelve los textos a las teclas.
  window.addEventListener('keydown', e => { if (e.isTrusted) Pad.active = false; }, true);
  window.addEventListener('blur', () => { for (const b of held.keys()) send('keyup', b); held.clear(); });
}

// ---------- Textos ----------
const LABELS: Record<Style, { a: string; b: string; start: string; run?: string }> = {
  xbox: { a: 'A', b: 'B', start: 'Start', run: 'LS' },
  ps: { a: '✕', b: '○', start: 'Options', run: 'L3' },
  // Nintendo no le dice L3: es apretar la palanca izquierda (`uiText.pad.stick`).
  nintendo: { a: 'B', b: 'A', start: '+' },
};

/** Nombre de cada acción con el teclado y con el mando. */
function labels(): Record<string, string> {
  const style = Pad.shown(), t = uiText.pad;
  const dirs = { dirs: '◀ ▶ ▲ ▼', lr: '◀ ▶', ud: '▲ ▼', left: '◀', down: '▼' };
  if (!style) return { ok: 'Enter', oks: t.okKeys, cancel: 'Esc', menu: 'Esc', menus: t.or('Esc', 'X'), run: 'Shift', move: t.moveKeys, start: 'Enter', ...dirs };
  const l = LABELS[style];
  return { ok: l.a, oks: l.a, cancel: l.b, menu: l.start, menus: t.or(l.start, l.b), run: l.run ?? t.stick, move: t.movePad, start: l.start, ...dirs };
}

/**
 * Versión en texto plano de las marcas de teclas (donde no se pueden dibujar botones; en el resto, render/glyphs.ts):
 * la tecla o el botón según lo último que se usó (o lo forzado, `Pad.shown`). {ok} (aceptar), {oks} (todas las de
 * aceptar), {cancel} (volver), {menu} (abrir el menú), {menus} (todas las del menú), {run} (correr), {move}, {dirs},
 * {lr}, {ud}, {left}, {down}, {start} (terminar) y {key:F11} (una tecla con nombre).
 */
export function keyText(s: string): string {
  if (!s.includes('{')) return s;
  const l = labels();
  return s.replace(/\{(ok|oks|cancel|menu|menus|run|move|dirs|lr|ud|left|down|start)\}/g, (_, k: string) => l[k]).replace(/\{key:([^}]+)\}/g, '$1');
}
