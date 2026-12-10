// Escribir un nombre: con teclado, se escribe directo; con mando, en un teclado en pantalla (letras, números y las
// acciones de mayúsculas, espacio, borrar y listo). Si se empieza con teclado y se toca un botón del mando, aparece el
// teclado en pantalla. Con mayúsculas, la primera letra va en mayúscula y las siguientes en minúscula.
import type Phaser from 'phaser';
import { Pad, type PadKeyboardEvent } from '../../input/gamepad';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';

export interface NameInputOptions {
  /** Nombre con que empieza el campo. */
  initial?: string;
  /** Largo máximo. */
  max?: number;
  /** Filas del teclado en pantalla (10 caracteres cada una). */
  rows?: string[];
  /** Avisa cuando se empieza y se termina de escribir (por ejemplo, para que la tecla de silencio no cuente). */
  typing?(on: boolean): void;
  /** Caracteres que se aceptan desde el teclado. */
  allowed?: RegExp;
}

export const NAME_ROWS = ['ABCDEFGHIJ', 'KLMNÑOPQRS', 'TUVWXYZ.-_', '0123456789'];

/** Columna al pasar entre la fila de letras (`cols` columnas) y la de acciones (`n`), la que queda más cerca. */
export function nameGridMove(row: number, col: number, key: 'up' | 'down' | 'left' | 'right', rows: number, cols: number, actions: number): [number, number] {
  if (key === 'left' || key === 'right') {
    const n = row === rows ? actions : cols;
    return [row, (col + (key === 'left' ? n - 1 : 1)) % n];
  }
  const to = (row + (key === 'down' ? 1 : rows)) % (rows + 1);
  if (row < rows && to === rows) col = Math.min(actions - 1, Math.floor(col * actions / cols));
  else if (row === rows && to < rows) col = Math.min(cols - 1, Math.round(col * cols / actions + 1));
  return [to, col];
}

export async function nameInput(kit: UiKit, o: NameInputOptions = {}): Promise<string> {
  const t = uiText.name, W = kit.width, H = kit.height, c = kit.theme.colors;
  const ROWS = o.rows ?? NAME_ROWS, ACTIONS = t.actions, limit = o.max ?? 12;
  const allowed = o.allowed ?? /[\p{L}\p{N} .\-_]/u;
  let name = o.initial ?? '';
  let upper = !name, row = 0, col = 0, grid: Phaser.GameObjects.Container | null = null;
  let box: Phaser.GameObjects.Container | undefined, field!: Phaser.GameObjects.Text, hint: Phaser.GameObjects.Container | undefined, hintY = 0;
  const build = (withGrid: boolean) => {
    box?.destroy();
    const w = withGrid ? 640 : 560, h = withGrid ? 440 : 170;
    box = kit.panel((W - w) / 2, (H - h) / 2, w, h);
    box.add(kit.label(t.ask, c.accent).setPosition(30, 20));
    field = kit.label('').setPosition(30, 70);
    hint = undefined; hintY = h - 48;
    box.add(field);
    grid = withGrid ? kit.scene.add.container(30, 120) : null;
    if (grid) box.add(grid);
  };
  const draw = () => {
    field.setText(name + '_');
    hint?.destroy();
    hint = kit.keyLabel(grid ? t.padHint : t.typeHint, c.hint, 20, 30, hintY);
    box!.add(hint);
    if (!grid) return;
    grid.removeAll(true);
    ROWS.forEach((r, y) => [...r].forEach((ch, x) => {
      const on = y === row && x === col, l = kit.label(upper ? ch : ch.toLowerCase(), on ? '#0b1222' : c.body, 24);
      if (on) grid!.add(kit.scene.add.rectangle(x * 58 - 6, y * 46 - 4, 46, 40, 0xffd25e).setOrigin(0));
      grid!.add(l.setPosition(x * 58 + 17 - l.width / 2, y * 46));
    }));
    ACTIONS.forEach((a, i) => {
      const on = row === ROWS.length && col === i, l = kit.label(i === 0 ? (upper ? 'abc' : 'ABC') : a, on ? '#0b1222' : '#9fd0ff', 22);
      if (on) grid!.add(kit.scene.add.rectangle(i * 145 - 6, ROWS.length * 46 + 6, 132, 38, 0xffd25e).setOrigin(0));
      grid!.add(l.setPosition(i * 145 + 60 - l.width / 2, ROWS.length * 46 + 12));
    });
  };
  const add = (ch: string) => { if (name.length < limit) { name += upper ? ch : ch.toLowerCase(); if (upper && /\p{L}/u.test(ch)) upper = false; } };
  const erase = () => { name = name.slice(0, -1); if (!name) upper = true; };
  build(Pad.active || Pad.connected);
  o.typing?.(true);
  try {
    for (;;) {
      draw();
      const e = await kit.input.raw() as PadKeyboardEvent;
      if (e.pad && !grid) { build(true); continue; }
      if (e.pad === 'start') { if (name.trim()) break; continue; }
      if (e.pad === 'b') { erase(); continue; }
      if (grid && e.pad === 'a') {
        if (row < ROWS.length) add(ROWS[row][col]);
        else if (col === 0) upper = !upper;
        else if (col === 1) add(' ');
        else if (col === 2) erase();
        else if (name.trim()) break;
        continue;
      }
      if (grid && e.key.startsWith('Arrow')) {
        const dir = e.key.slice(5).toLowerCase() as 'up' | 'down' | 'left' | 'right';
        [row, col] = nameGridMove(row, col, dir, ROWS.length, 10, ACTIONS.length);
        kit.sound('cursor');
        continue;
      }
      if (e.key === 'Enter' && name.trim()) break;
      if (e.key === 'Backspace') erase();
      else if (e.key.length === 1 && name.length < limit && allowed.test(e.key)) name += e.key;
    }
  } finally {
    o.typing?.(false);
    box!.destroy();
  }
  return name.trim();
}
