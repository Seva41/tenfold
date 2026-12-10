// Menú de depuración: una lista de entradas que el juego arma (viajar, saltar a un punto de la historia, dar objetos,
// cambiar interruptores...) con un recuadro de información arriba a la derecha. Trae entradas hechas para lo que no
// depende del juego: interruptores de sí o no, qué botones nombran los textos y el contador de fps. Un juego lo deja
// fuera del build que distribuye (por ejemplo, con `import.meta.env.MODE`).
import type Phaser from 'phaser';
import { Pad } from '../../input/gamepad';
import { fpsShown, toggleFps } from '../../render/fps';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';

export interface DebugEntry {
  /** Nombre; una función si cambia con el estado («Atravesar paredes: SÍ»). */
  name: string | (() => string);
  /** Qué hace al elegirla. Si devuelve 'close', el menú se cierra (por ejemplo, tras un viaje). */
  run(): void | 'close' | Promise<void | 'close'>;
}

export interface DebugMenuOptions {
  /** Líneas del recuadro de información (la primera resaltada): dónde está el jugador, su oro... */
  info?(): string[];
  /** Ancho de la lista. */
  width?: number;
}

/** Última entrada elegida: el cursor vuelve ahí al reabrir o tras usar una. */
let lastPick = 0;

/** Abre el menú. Vuelve cuando se cierra (con cancelar, con «Cerrar» o con una entrada que devuelve 'close'). */
export async function debugMenu(kit: UiKit, entries: DebugEntry[], o: DebugMenuOptions = {}) {
  const t = uiText.debug, c = kit.theme.colors;
  for (;;) {
    let info: Phaser.GameObjects.Container | null = null;
    const lines = o.info?.() ?? [];
    if (lines.length) {
      info = kit.panel(kit.width - 420, 40, 380, 24 + lines.length * 36);
      lines.forEach((l, i) => info!.add(kit.label(l, i === 0 ? c.accent : c.body, 22).setPosition(20, 14 + i * 36)));
    }
    const names = [...entries.map(e => (typeof e.name === 'function' ? e.name() : e.name)), t.close];
    const pick = await kit.list(names, { x: 40, bottom: kit.height - 40, width: o.width ?? 620, cancel: names.length - 1, initial: lastPick });
    info?.destroy();
    if (pick >= entries.length) return;
    lastPick = pick;
    if ((await entries[pick].run()) === 'close') return;
  }
}

/** Una entrada que prende y apaga algo: «nombre: SÍ» o «nombre: no». */
export function toggleEntry(name: string, get: () => boolean, set: (v: boolean) => void): DebugEntry {
  return { name: () => `${name}: ${get() ? uiText.debug.on : uiText.debug.off}`, run: () => set(!get()) };
}

const BUTTONS: (typeof Pad.force)[] = ['auto', 'keys', 'xbox', 'ps', 'nintendo'];

/** Qué botones nombran los textos ({ok}, {menu}...): automático, siempre el teclado o siempre un mando (dura la sesión). */
export function buttonsEntry(): DebugEntry {
  return {
    name: () => `${uiText.debug.buttons}: ${uiText.debug.buttonNames[Pad.force as keyof typeof uiText.debug.buttonNames]}`,
    run: () => { Pad.force = BUTTONS[(BUTTONS.indexOf(Pad.force) + 1) % BUTTONS.length]; },
  };
}

/** Muestra u oculta el contador de fps (render/fps.ts). */
export function fpsEntry(game: Phaser.Game): DebugEntry {
  return { name: () => `${uiText.debug.fps}: ${fpsShown() ? uiText.debug.on : uiText.debug.off}`, run: () => toggleFps(game) };
}

/** Lista para elegir (viajes, puntos de la historia...): devuelve el índice, o -1 si se canceló. */
export function pickFrom(kit: UiKit, labels: string[], o: { width?: number; initial?: number } = {}): Promise<number> {
  return kit.list(labels, { x: 40, bottom: kit.height - 40, width: o.width ?? 560, allowCancel: true, initial: o.initial });
}

/** Interruptores: ■ prendido, □ apagado; aceptar cambia uno. `changed` avisa (para refrescar los eventos del mapa). */
export async function flagsMenu(kit: UiKit, names: string[], get: (n: string) => boolean, set: (n: string, v: boolean) => void, changed?: () => void) {
  let at = 0;
  for (;;) {
    const i = await pickFrom(kit, names.map(n => `${get(n) ? '■' : '□'} ${n}`), { width: 620, initial: at });
    if (i < 0) return;
    at = i;
    set(names[i], !get(names[i]));
    changed?.();
  }
}
