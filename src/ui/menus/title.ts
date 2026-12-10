// Menú del título: continuar (si hay partida), partida nueva, opciones, créditos y, en una app de escritorio, salir.
// También la pregunta antes de volver al título con avance sin guardar. El juego dice qué hay guardado y cómo se carga
// con un store; el menú solo decide el orden y las preguntas.
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';

export interface TitleMenuStore {
  /** Hay alguna partida guardada (se ofrece Continuar). */
  hasSave(): boolean;
  /** Elige la ranura a cargar (por ejemplo, `loadMenu` de ui/menus/slots); -1 si se volvió. */
  pickSlot(): Promise<number>;
  /** Carga la ranura; false si no se pudo leer. */
  load(slot: number): boolean;
  /**
   * El autoguardado tiene avance que no está en ninguna ranura: empezar otra partida o cargar otra ranura lo
   * reemplazaría con el primer autoguardado. Antes se pregunta. Sin esto, no se pregunta.
   */
  autosaveAtRisk?(): boolean;
  /** Ranura del autoguardado (cargarla no lo pone en riesgo). */
  autosave?: number;
  options?(): Promise<void>;
  credits?(): Promise<void>;
  /** Se puede salir del juego (una app de escritorio) y cómo. */
  canQuit?(): boolean;
  quit?(): void;
}

export interface TitleMenuOptions {
  /** Ancho de la lista y dónde termina abajo (centrada a lo ancho). */
  width?: number;
  bottom?: number;
}

/**
 * El menú del título. Devuelve la ranura que quedó cargada, o -1 para empezar una partida nueva. Si una ranura no se
 * puede leer, lo avisa y vuelve al menú (no empieza otra partida en silencio).
 */
export async function titleMenu(kit: UiKit, store: TitleMenuStore, o: TitleMenuOptions = {}): Promise<number> {
  const t = uiText.title, width = o.width ?? 320;
  let sel = 0;
  const keepAutosave = async () => !!store.autosaveAtRisk?.() && !(await kit.confirm(t.autosaveAtRisk));
  for (;;) {
    const entries: [string, string][] = [
      ...(store.hasSave() ? [['continue', t.continue] as [string, string]] : []),
      ['new', t.newGame],
      ...(store.options ? [['options', t.options] as [string, string]] : []),
      ...(store.credits ? [['credits', t.credits] as [string, string]] : []),
      ...(store.canQuit?.() && store.quit ? [['quit', t.quit] as [string, string]] : []),
    ];
    const i = await kit.list(entries.map(e => e[1]), { x: (kit.width - width) / 2, bottom: o.bottom ?? kit.height - 44, width, initial: Math.min(sel, entries.length - 1) });
    sel = i;
    const what = entries[i][0];
    if (what === 'new') {
      if (await keepAutosave()) continue;
      return -1;
    }
    if (what === 'options') { await store.options!(); continue; }
    if (what === 'credits') { await store.credits!(); continue; }
    if (what === 'quit') { store.quit!(); await new Promise(() => {}); }
    const slot = await store.pickSlot();
    if (slot < 0 || (slot !== (store.autosave ?? 0) && await keepAutosave())) continue;
    if (store.load(slot)) return slot;
    kit.sound('error');
    await kit.toast(t.loadFailed(slot));
  }
}

export interface LeaveStore {
  /** La partida no cambió desde el último guardado (manual o automático) o desde que se cargó. */
  saved(): boolean;
  /** Abre el menú de guardar (por ejemplo, `saveMenu` de ui/menus/slots). */
  save(): Promise<void>;
}

/**
 * Antes de volver al título: si hay avance sin guardar, pregunta Guardar, Salir sin guardar o Cancelar. Devuelve si hay
 * que salir. Si en el menú de guardar se vuelve sin guardar, se pregunta de nuevo.
 */
export async function confirmLeave(kit: UiKit, store: LeaveStore): Promise<boolean> {
  const t = uiText.title;
  while (!store.saved()) {
    const i = await kit.ask(t.leaveAsk, [...t.leave], 2);
    if (i === 1) return true;
    if (i !== 0) return false;
    await store.save();
  }
  return true;
}
