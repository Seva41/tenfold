// Inventario en pestañas: a la izquierda la lista de la pestaña (con ícono, una etiqueta y la cantidad), a la derecha
// el detalle de lo resaltado. Izquierda y derecha cambian de pestaña; aceptar hace lo que el juego diga con el objeto
// (`use`); cancelar vuelve. Las filas se arman una vez y después solo se mueven: cada flecha no rehace todos los textos.
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';
import { css } from './common';

export interface InventoryTab {
  name: string;
  /** Lo que muestra la pestaña, ya ordenado. */
  ids(): string[];
  /** Texto cuando está vacía. */
  empty: string;
  /** Qué hace aceptar (para la línea de ayuda: «usar», «ver»…). */
  ok: string;
}

export interface InventoryStore {
  tabs: InventoryTab[];
  count(id: string): number;
  name(id: string): string;
  /** Color del nombre (por tipo de objeto). */
  color(id: string): string;
  /** El nombre va apagado (no se puede usar desde aquí). */
  dim?(id: string): boolean;
  /** Etiqueta corta a la derecha del nombre («combate», «Arma»…). */
  tag?(id: string): string;
  /** Se muestra la cantidad (por ejemplo, no en un objeto clave único). */
  showCount?(id: string): boolean;
  /** Ícono centrado en (x, y), con esa escala. */
  icon?(id: string, x: number, y: number, scale: number): Phaser.GameObjects.GameObject | null;
  /** Detalle: qué tipo de objeto es y qué hace (texto con color y botones). */
  detail(id: string): { kind: string; text: string };
  /** Aceptar sobre un objeto. Al volver, todo se rehace (puede haber cambiado lo que hay). */
  use(id: string): Promise<void>;
}

export interface InventoryOptions {
  /** Pestaña con que abre; `onTab` avisa al cambiarla (para recordarla la próxima vez). */
  tab?: number;
  onTab?(tab: number): void;
  /** Color del nombre apagado. */
  dimColor?: string;
}

export async function inventoryMenu(kit: UiKit, store: InventoryStore, o: InventoryOptions = {}) {
  const { theme } = kit, c = theme.colors, f = theme.fill, scene = kit.scene;
  const TABS = store.tabs, W = kit.width, H = kit.height;
  const PW = W - 80, PH = H - 80, ROWS = 11, RH = 40, LY = 92, DX = 620, DW = PW - DX - 28;
  const shade = kit.shade();
  const root = kit.panel(40, 40, PW, PH);
  // Tres partes que se rehacen solo cuando cambian: las pestañas (al cambiar de pestaña o de cantidades), las filas
  // (cada una se arma una vez, resaltada o no, y después solo se mueve) y el detalle (al cambiar lo resaltado).
  const head = scene.add.container(40, 40), rowsBox = scene.add.container(40, 40), detail = scene.add.container(40, 40);
  const built = new Map<string, Phaser.GameObjects.Container>();
  const upMark = kit.label('▲', c.hint, 16).setPosition(DX - 52, LY - 18), downMark = kit.label('▼', c.hint, 16).setPosition(DX - 52, LY + ROWS * RH - 8);
  head.add([upMark, downMark]);
  let headKey = '', detailKey = '';
  const rowOf = (id: string, on: boolean) => {
    const key = `${id}:${on ? 1 : 0}`, had = built.get(key);
    if (had) return had;
    const row = scene.add.container(0, 0);
    if (on) row.add([scene.add.graphics().fillStyle(f.select, 0.9).fillRoundedRect(18, -4, DX - 56, RH - 4, 8), kit.label(theme.cursor, c.accent, 20).setPosition(26, 2)]);
    const ic = store.icon?.(id, 66, 14, 1.4) ?? null;
    if (ic) row.add(ic);
    row.add(kit.label(store.name(id), store.dim?.(id) ? o.dimColor ?? '#8a96ae' : store.color(id), 22).setPosition(ic ? 92 : 52, 0));
    row.add(kit.label(store.tag?.(id) ?? '', c.faint, 15).setPosition(DX - 150, 6).setOrigin(1, 0));
    if (store.showCount?.(id) ?? true) row.add(kit.label(uiText.count(store.count(id)), c.body, 21).setPosition(DX - 52, 1).setOrigin(1, 0));
    rowsBox.add(row);
    built.set(key, row);
    return row;
  };
  let tab = Math.min(o.tab ?? 0, TABS.length - 1), sel = 0, top = 0;
  try {
    for (;;) {
      // Las listas una sola vez por vuelta (las pestañas muestran cuántos hay en cada una).
      const lists = TABS.map(t => t.ids()), ids = lists[tab];
      sel = Math.max(0, Math.min(sel, ids.length - 1));
      if (sel < top) top = sel;
      if (sel >= top + ROWS) top = sel - ROWS + 1;
      const hk = `${tab}|${lists.map(l => l.length).join(',')}`;
      if (hk !== headKey) {
        headKey = hk;
        head.each((obj: Phaser.GameObjects.GameObject) => { if (obj !== upMark && obj !== downMark) obj.destroy(); });
        let tx = 24;
        TABS.forEach((t, i) => {
          const on = i === tab, lab = kit.label(`${t.name}  ${lists[i].length}`, on ? css(theme.panel.fill) : c.soft, 21);
          const g = scene.add.graphics();
          if (on) g.fillStyle(Number.parseInt(c.accent.slice(1), 16), 1).fillRoundedRect(tx, 18, lab.width + 32, 38, 10);
          else g.lineStyle(1.5, f.edge, 1).strokeRoundedRect(tx, 18, lab.width + 32, 38, 10);
          head.add([g, lab.setPosition(tx + 16, 24)]);
          tx += lab.width + 44;
        });
        head.add(kit.keyLabel(uiText.items.hint(TABS[tab].ok), c.hint, 16, PW - 24, 30, 'right'));
        head.add(scene.add.graphics().lineStyle(1.5, f.line, 1).lineBetween(20, 72, PW - 20, 72).lineBetween(DX - 20, 86, DX - 20, PH - 24));
        if (!ids.length) head.add(kit.para(TABS[tab].empty, 28, LY + 6, DX - 70, c.hint, 20));
      }
      rowsBox.each((row: Phaser.GameObjects.Container) => row.setVisible(false));
      ids.slice(top, top + ROWS).forEach((id, k) => rowOf(id, top + k === sel).setY(LY + k * RH).setVisible(true));
      upMark.setVisible(top > 0);
      downMark.setVisible(top + ROWS < ids.length);
      const dk = ids.length ? ids[sel] : '';
      if (dk !== detailKey) {
        detailKey = dk;
        detail.removeAll(true);
        if (ids.length) {
          const id = ids[sel], d = store.detail(id);
          const big = store.icon?.(id, PW - 64, LY + 22, 2.5) ?? null;
          if (big) detail.add(big);
          detail.add(kit.label(store.name(id), store.color(id), 24).setPosition(DX, LY - 4));
          detail.add(kit.label(d.kind, c.hint, 16).setPosition(DX, LY + 30));
          detail.add(kit.rich(d.text, DX, LY + 62, { width: DW, size: 19, lineH: 27, color: c.body, status: true, maxH: PH - 24 - (LY + 62) }).box);
        }
      }
      const k = await kit.key();
      if (k === 'left' || k === 'right') { tab = (tab + (k === 'left' ? TABS.length - 1 : 1)) % TABS.length; o.onTab?.(tab); sel = 0; top = 0; kit.sound('cursor'); continue; }
      if (k === 'up' && ids.length) { sel = (sel + ids.length - 1) % ids.length; kit.sound('cursor'); continue; }
      if (k === 'down' && ids.length) { sel = (sel + 1) % ids.length; kit.sound('cursor'); continue; }
      if (k === 'cancel') { kit.sound('cancel'); return; }
      if (k !== 'ok') continue;
      if (!ids.length) { kit.sound('error'); continue; }
      kit.sound('ok');
      await store.use(ids[sel]);
      // Puede haber cambiado cuántos quedan, quién lleva qué y qué se puede usar: todo se rehace.
      rowsBox.removeAll(true); built.clear(); headKey = detailKey = '';
    }
  } finally { head.destroy(); rowsBox.destroy(); detail.destroy(); root.destroy(); shade.destroy(); }
}
