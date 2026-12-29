// Menú de opciones: una fila por ajuste, con su valor a la derecha (y una barra de bloques para los volúmenes) y una
// línea de ayuda abajo. Arriba y abajo eligen; izquierda y derecha cambian; aceptar alterna o hace lo de la fila;
// cancelar vuelve. Las filas se arman con `rangeRow`, `toggleRow`, `cycleRow` y `actionRow`, y el juego decide qué
// guarda cada una (por lo general, con `createSettings`: platform/settings.ts). Si no caben en la pantalla, las filas se
// juntan un poco y después se desplazan (`optionsLayout`).
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';

export interface OptionRow {
  name: string;
  /** Ayuda de la fila (con marcas de botones: `{key:M}`, `{run}`…). */
  help: string;
  /** Valor que se muestra a la derecha. */
  value?: () => string;
  /** Bloques llenos de la barra (de `blocks`). */
  bar?: () => number;
  /** Cambia el valor con izquierda (-1) y derecha (+1). */
  step?: (d: number) => void;
  /** Aceptar también cambia el valor (`step(1)`). */
  toggle?: boolean;
  /** Lo que hace aceptar; si devuelve true, el menú se cierra. */
  ok?: () => Promise<boolean | void>;
}

export interface OptionsMenuOptions {
  title?: string;
  /** Ancho del cuadro, alto de cada fila y margen de arriba. En una pantalla donde no caben, se achican. */
  width?: number;
  rowH?: number;
  top?: number;
  /** Color de los valores y de los bloques llenos. */
  valueColor?: string;
  /** Bloques de las barras. */
  blocks?: number;
}

/** Un número entre `min` y `max` con su barra (volúmenes). `quiet`: sin sonido de cursor al cambiarlo (la música ya se oye). */
export function rangeRow(kit: UiKit, name: string, help: string, get: () => number, set: (v: number) => void, o: { min?: number; max?: number; quiet?: boolean } = {}): OptionRow {
  const min = o.min ?? 0, max = o.max ?? 10;
  return {
    name, help, value: () => String(get()), bar: () => get() - min,
    step: d => { set(Math.max(min, Math.min(max, get() + d))); if (!o.quiet) kit.sound('cursor'); },
  };
}

/** Sí o no (o los textos de `on` y `off`). */
export function toggleRow(kit: UiKit, name: string, help: string, get: () => boolean, set: (v: boolean) => void, on = uiText.yes, off = uiText.no): OptionRow {
  return { name, help, toggle: true, value: () => (get() ? on : off), step: () => { set(!get()); kit.sound('cursor'); } };
}

/** Uno de varios valores, en ronda (`label` dice cómo se ve cada uno). */
export function cycleRow<T>(kit: UiKit, name: string, help: string, values: readonly T[], get: () => T, set: (v: T) => void, label: (v: T) => string = String): OptionRow {
  return {
    name, help, toggle: true, value: () => label(get()),
    step: d => { const i = values.indexOf(get()); set(values[(i + d + values.length) % values.length]); kit.sound('cursor'); },
  };
}

/** Una fila que hace algo al aceptar (pantalla completa, restablecer, volver). */
export function actionRow(name: string, help: string, ok: () => Promise<boolean | void>, value?: () => string): OptionRow {
  return { name, help, ok, value };
}

/** «Restablecer»: pregunta y vuelve todo a como venía (`reset`). */
export function resetRow(kit: UiKit, reset: () => void): OptionRow {
  const t = uiText.options;
  return actionRow(t.reset, t.resetHelp, async () => { if (await kit.confirm(t.resetAsk)) { reset(); kit.sound('ok'); } });
}

/** «Volver»: cierra el menú. */
export const backRow = (): OptionRow => actionRow(uiText.options.back, '', async () => true);

/** Alto del cuadro sin las filas: el título arriba y la ayuda abajo. */
const HEAD = 70, FOOT = 84;

/** Medidas del menú de opciones con `n` filas en una pantalla de `W`×`H`; `show`, cuántas filas se ven a la vez. */
export function optionsLayout(W: number, H: number, n: number, o: Pick<OptionsMenuOptions, 'width' | 'rowH' | 'top'> = {}) {
  const wish = o.rowH ?? 38, width = Math.min(o.width ?? 760, W - 24);
  let top = o.top ?? 24, rowH = wish;
  if (top + HEAD + n * rowH + FOOT > H - 8) {
    top = Math.min(top, 12);
    rowH = Math.max(Math.min(wish, 30), Math.min(wish, Math.floor((H - top * 2 - HEAD - FOOT) / n)));
  }
  const show = Math.max(1, Math.min(n, Math.floor((H - 8 - top - HEAD - FOOT) / rowH)));
  return { width, top, rowH, show, height: HEAD + show * rowH + FOOT };
}

/** Muestra el menú hasta que el jugador vuelve. */
export async function optionsMenu(kit: UiKit, rows: OptionRow[], o: OptionsMenuOptions = {}) {
  const { theme } = kit, c = theme.colors;
  const { width: RW, rowH: RH, top, show, height } = optionsLayout(kit.width, kit.height, rows.length, o), blocks = o.blocks ?? 10;
  const valueColor = o.valueColor ?? '#bfe0ff', valueFill = Number.parseInt(valueColor.slice(1), 16);
  const shade = kit.shade();
  const box = kit.panel((kit.width - RW) / 2, top, RW, height);
  box.add(kit.label(o.title ?? uiText.options.title, c.accent).setPosition(28, 18));
  const names = rows.map(r => kit.label(r.name, c.text, 24));
  // Un nombre largo no llega a la barra de bloques.
  rows.forEach((r, i) => { if (r.bar) kit.fit(names[i], RW - 330 - 64 - 10, 24); });
  const values = rows.map(() => kit.label('', valueColor, 24).setOrigin(1, 0));
  const up = kit.label('▲', c.hint, 14).setPosition(RW - 12, HEAD + 6).setOrigin(1, 0), down = kit.label('▼', c.hint, 14).setPosition(RW - 12, HEAD + show * RH - 8).setOrigin(1, 1);
  const cursor = kit.label(theme.cursor, c.accent, 24);
  let help: Phaser.GameObjects.Container | undefined;
  const bars = kit.scene.add.graphics();
  box.add([...names, ...values, cursor, bars, up, down]);
  let sel = 0, first = 0;
  try {
    for (;;) {
      bars.clear();
      first = Math.max(sel - show + 1, Math.min(sel, first));
      up.setVisible(first > 0);
      down.setVisible(first + show < rows.length);
      rows.forEach((r, i) => {
        const y = HEAD + (i - first) * RH, seen = i >= first && i < first + show;
        names[i].setY(y).setX(64).setVisible(seen);
        values[i].setPosition(RW - 40, y).setVisible(seen);
        if (!seen) return;
        const v = r.value?.() ?? '';
        values[i].setText(i === sel && r.step ? `◀ ${v.padStart(2, ' ')} ▶` : v);
        if (r.bar) for (let b = 0; b < blocks; b++) bars.fillStyle(b < r.bar() ? valueFill : theme.fill.line, 1).fillRect(RW - 330 + b * 18, y + 6, 14, 18);
      });
      cursor.setPosition(28, HEAD + (sel - first) * RH);
      // Se parte en líneas a lo ancho del cuadro (con las teclas dibujadas puede no caber en una).
      help?.destroy();
      help = kit.rich(rows[sel].help, 28, HEAD + show * RH + 14, { width: RW - 56, size: 19, lineH: 26, color: c.hint, maxH: 56 }).box;
      box.add(help);
      const k = await kit.key();
      const r = rows[sel];
      if (k === 'up') { sel = (sel + rows.length - 1) % rows.length; kit.sound('cursor'); }
      else if (k === 'down') { sel = (sel + 1) % rows.length; kit.sound('cursor'); }
      else if ((k === 'left' || k === 'right') && r.step) r.step(k === 'left' ? -1 : 1);
      else if (k === 'cancel') { kit.sound('cancel'); return; }
      else if (k === 'ok') {
        if (r.ok) { kit.sound('ok'); if (await r.ok()) return; }
        else if (r.toggle) r.step!(1);
      }
    }
  } finally { box.destroy(); shade.destroy(); }
}
