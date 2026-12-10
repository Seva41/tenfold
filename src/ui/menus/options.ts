// Menú de opciones: una fila por ajuste, con su valor a la derecha (y una barra de bloques para los volúmenes) y una
// línea de ayuda abajo. Arriba y abajo eligen; izquierda y derecha cambian; aceptar alterna o hace lo de la fila;
// cancelar vuelve. Las filas se arman con `rangeRow`, `toggleRow`, `cycleRow` y `actionRow`, y el juego decide qué
// guarda cada una (por lo general, con `createSettings`: platform/settings.ts).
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
  /** Ancho del cuadro, alto de cada fila y margen de arriba. */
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

/** Muestra el menú hasta que el jugador vuelve. */
export async function optionsMenu(kit: UiKit, rows: OptionRow[], o: OptionsMenuOptions = {}) {
  const { theme } = kit, c = theme.colors;
  const W = kit.width, RW = o.width ?? 760, RH = o.rowH ?? 38, top = o.top ?? 24, blocks = o.blocks ?? 10;
  const valueColor = o.valueColor ?? '#bfe0ff', valueFill = Number.parseInt(valueColor.slice(1), 16);
  const shade = kit.shade();
  const box = kit.panel((W - RW) / 2, top, RW, 90 + rows.length * RH + 64);
  box.add(kit.label(o.title ?? uiText.options.title, c.accent).setPosition(28, 18));
  const names = rows.map((r, i) => kit.label(r.name, c.text, 24).setPosition(64, 70 + i * RH));
  const values = rows.map((_, i) => kit.label('', valueColor, 24).setPosition(RW - 40, 70 + i * RH).setOrigin(1, 0));
  const cursor = kit.label(theme.cursor, c.accent, 24);
  let help: Phaser.GameObjects.Container | undefined;
  const bars = kit.scene.add.graphics();
  box.add([...names, ...values, cursor, bars]);
  let sel = 0;
  try {
    for (;;) {
      bars.clear();
      rows.forEach((r, i) => {
        const v = r.value?.() ?? '';
        values[i].setText(i === sel && r.step ? `◀ ${v.padStart(2, ' ')} ▶` : v);
        if (r.bar) for (let b = 0; b < blocks; b++) bars.fillStyle(b < r.bar() ? valueFill : theme.fill.line, 1).fillRect(RW - 330 + b * 18, 70 + i * RH + 6, 14, 18);
      });
      cursor.setPosition(28, 70 + sel * RH);
      // Se parte en líneas a lo ancho del cuadro (con las teclas dibujadas puede no caber en una).
      help?.destroy();
      help = kit.rich(rows[sel].help, 28, 84 + rows.length * RH, { width: RW - 56, size: 19, lineH: 26, color: c.hint, maxH: 56 }).box;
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
