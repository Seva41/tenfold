// Tema y teclas de los componentes de interfaz (lo que no necesita Phaser).
import { describe, expect, it } from 'vitest';
import { MenuInput, MENU_KEYS } from '../src/ui/keys';
import { DEFAULT_THEME, pages, resolveTheme, scrollHint, scrollTop } from '../src/ui/theme';

/** Una escena falsa con lo que `MenuInput` usa del teclado. */
function fakeScene() {
  const listeners: ((e: KeyboardEvent) => void)[] = [];
  const scene = {
    input: { keyboard: { on: (_: string, f: (e: KeyboardEvent) => void) => listeners.push(f), off: () => {} } },
    events: { once: () => {} },
  };
  // Cada tecla llega en su propio turno, como en el navegador (quien espera vuelve a escuchar entre una y otra).
  const press = async (key: string, repeat = false) => {
    listeners.forEach(f => f({ key, repeat } as KeyboardEvent));
    await new Promise(r => setTimeout(r, 0));
  };
  return { scene: scene as never, press };
}

describe('tema', () => {
  it('cambia solo lo pedido y no toca el de fábrica', () => {
    const t = resolveTheme({ size: 20, colors: { accent: '#f00' }, panel: { radius: 4 } }, { list: { rows: 5 } });
    expect(t.size).toBe(20);
    expect(t.colors).toEqual({ ...DEFAULT_THEME.colors, accent: '#f00' });
    expect(t.panel.radius).toBe(4);
    expect(t.panel.fill).toBe(DEFAULT_THEME.panel.fill);
    expect(t.list).toEqual({ ...DEFAULT_THEME.list, rows: 5 });
    expect(DEFAULT_THEME.colors.accent).toBe('#ffe066');
    expect(DEFAULT_THEME.panel.radius).toBe(10);
  });

  it('desplaza la ventana de una lista lo justo', () => {
    expect(scrollTop(0, 0, 5)).toBe(0);
    expect(scrollTop(6, 0, 5)).toBe(2);
    expect(scrollTop(1, 2, 5)).toBe(1);
    expect(scrollTop(4, 2, 5)).toBe(2);
    expect(scrollHint(0, 5, 9)).toBe('▼');
    expect(scrollHint(4, 5, 9)).toBe('▲');
    expect(scrollHint(0, 5, 5)).toBe('');
  });

  it('parte en páginas (al menos una)', () => {
    expect(pages([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(pages([], 4)).toEqual([[]]);
  });
});

describe('teclas de los menús', () => {
  it('lee acciones y deja repetir solo las flechas', async () => {
    const { scene, press } = fakeScene();
    const input = new MenuInput(scene);
    const next = input.next();
    await press('q');                 // no es de los menús
    await press('Enter', true);       // aceptar repetido no cuenta
    await press('ArrowDown', true);   // una flecha repetida sí
    expect(await next).toBe('down');
    const ok = input.confirmOrCancel();
    await press('ArrowUp'); await press('x');
    expect(await ok).toBe('cancel');
  });

  it('entrega la tecla cruda a quien escribe', async () => {
    const { scene, press } = fakeScene();
    const input = new MenuInput(scene);
    const raw = input.raw();
    await press('ñ');
    expect((await raw).key).toBe('ñ');
  });

  it('acepta otras teclas', async () => {
    const { scene, press } = fakeScene();
    const input = new MenuInput(scene, { ...MENU_KEYS, k: 'ok' });
    const next = input.next();
    await press('k');
    expect(await next).toBe('ok');
  });
});
