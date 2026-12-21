// Menús de ranuras de guardado: guardar (las ranuras manuales, aunque estén vacías; sobrescribir pide confirmación) y
// continuar (el autoguardado si hay, y las manuales; una con partida pregunta si cargarla o borrarla, y borrar pide
// confirmación). Las ranuras las da el juego (por lo general, `createSaveSlots`: save/slots.ts).
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';

export interface SlotMenuStore {
  /** Ranuras manuales, en orden. */
  manual: readonly number[];
  /** Ranura del autoguardado (se lista primero en «continuar» si tiene partida). Sin esto, no hay. */
  autosave?: number;
  /** Lo que se muestra de una ranura con partida (null si está vacía). */
  info(n: number): { label: string } | null;
  /** La ranura guardada más reciente (queda resaltada al abrir). */
  latest(): number;
  save?(n: number): boolean;
  remove?(n: number): boolean;
}

/** Nombre y contenido de una ranura, también si está vacía. */
export function slotLabel(store: SlotMenuStore, n: number) {
  const t = uiText.slots;
  return `${n === store.autosave ? t.autosave : t.slot(n)}:  ${store.info(n)?.label ?? t.empty}`;
}

/** Título sobre una lista de ranuras (y lo que dice la ranura elegida mientras se decide qué hacer con ella). */
function slotHeader(kit: UiKit, title: string, hint: string) {
  const W = kit.width, c = kit.theme.colors;
  const shade = kit.shade();
  const box = kit.panel((W - 860) / 2, 70, 860, 96);
  box.once('destroy', () => shade.destroy());
  const head = kit.label(title, c.accent).setPosition(28, 14);
  let sub = kit.keyLabel(hint, c.hint, 20, 28, 54);
  box.add([head, sub]);
  // La ranura elegida va como título: con un nombre largo no cabría a tamaño completo.
  return { box, set: (t: string, h: string) => { kit.fit(head.setText(t), 860 - 56); sub.destroy(); sub = kit.keyLabel(h, c.hint, 20, 28, 54); box.add(sub); } };
}

/** Elegir ranura para guardar. Devuelve la ranura donde se guardó, o -1 si se volvió sin guardar. */
export async function saveMenu(kit: UiKit, store: SlotMenuStore): Promise<number> {
  const t = uiText.slots, W = kit.width, L = kit.theme.lineH;
  let sel = Math.max(0, store.manual.indexOf(store.latest()));
  for (;;) {
    const header = slotHeader(kit, t.save, t.saveHint);
    const i = await kit.list(store.manual.map(n => slotLabel(store, n)), { x: (W - 860) / 2, bottom: 190 + store.manual.length * L + 32, width: 860, allowCancel: true, initial: sel });
    header.box.destroy();
    if (i < 0) return -1;
    sel = i;
    const n = store.manual[i];
    if (store.info(n) && !(await kit.confirm(t.overwrite(n)))) continue;
    kit.sound('done');
    const ok = !!store.save?.(n);
    await kit.toast(ok ? t.saved(n) : t.saveFailed);
    return ok ? n : -1;
  }
}

/** Continuar: devuelve la ranura a cargar, o -1 para volver (también si no hay ninguna partida). */
export async function loadMenu(kit: UiKit, store: SlotMenuStore): Promise<number> {
  const t = uiText.slots, W = kit.width, L = kit.theme.lineH;
  let sel = -1;
  for (;;) {
    const auto = store.autosave;
    const slots = [...(auto !== undefined && store.info(auto) ? [auto] : []), ...store.manual];
    if (!slots.some(n => store.info(n))) return -1;
    // Al abrir, la partida más reciente queda resaltada.
    if (sel < 0) sel = Math.max(0, slots.indexOf(store.latest()));
    const header = slotHeader(kit, t.load, t.loadHint);
    const i = await kit.list(slots.map(n => slotLabel(store, n)), {
      x: (W - 860) / 2, bottom: 190 + slots.length * L + 32, width: 860, allowCancel: true,
      dim: slots.map(n => !store.info(n)), initial: Math.min(sel, slots.length - 1),
    });
    if (i < 0) { header.box.destroy(); return -1; }
    sel = i;
    const n = slots[i];
    if (!store.info(n)) { header.box.destroy(); kit.sound('error'); await kit.toast(t.emptySlot); continue; }
    header.set(slotLabel(store, n), t.whatToDo);
    const k = await kit.list([...t.actions], { x: (W - 260) / 2, bottom: 190 + 3 * L + 32, width: 260, cancel: 2 });
    header.box.destroy();
    if (k === 0) return n;
    if (k === 1) {
      if (!(await kit.confirm(t.removeAsk(t.named(n)), t.removeYes))) continue;
      kit.sound('cancel');
      await kit.toast(store.remove?.(n) ? t.removed : t.removeFailed);
      // Si se borró el autoguardado, su fila desaparece: el cursor sigue en la misma ranura.
      if (n === auto) sel = 0;
    }
  }
}
