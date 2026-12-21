// El mando convertido en teclas (input/gamepad.ts): sin foco no llega nada, y los textos siguen el idioma. Con una
// página mínima simulada: corre en Node.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/text/locale';

const pressed = new Set<number>();
let focused = true, frame: ((t: number) => void) | null = null, now = 0;
const sent: string[] = [];
let gamepad: typeof import('../src/input/gamepad');

class FakeKey { constructor(public type: string, init: object) { Object.assign(this, init); } }

beforeAll(async () => {
  vi.stubGlobal('window', { addEventListener: () => {}, dispatchEvent: (e: { type: string; key: string }) => sent.push(`${e.type} ${e.key}`) });
  vi.stubGlobal('document', { hasFocus: () => focused });
  vi.stubGlobal('KeyboardEvent', FakeKey);
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { frame = f; return 1; });
  vi.stubGlobal('navigator', {
    getGamepads: () => [{ id: 'Xbox', connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.has(i) })) }],
  });
  gamepad = await import('../src/input/gamepad');
});
afterAll(() => { vi.unstubAllGlobals(); setLocale('es'); });
beforeEach(() => { pressed.clear(); focused = true; tick(); sent.length = 0; });

const tick = () => { now += 16; frame?.(now); };

describe('mando', () => {
  it('un botón es una tecla que se aprieta y se suelta', () => {
    pressed.add(0); tick();
    pressed.clear(); tick();
    expect(sent).toEqual(['keydown Enter', 'keyup Enter']);
  });

  it('sin foco no llega nada, y lo que estaba apretado se suelta', () => {
    pressed.add(13); tick();
    focused = false; tick(); tick();
    expect(sent).toEqual(['keydown ArrowDown', 'keyup ArrowDown']);
    pressed.add(0); tick();
    const run = gamepad.Pad.run;
    pressed.add(10); tick();
    expect(sent).toHaveLength(2);
    expect(gamepad.Pad.run).toBe(run);
  });

  it('los textos de las teclas y del mando siguen el idioma', () => {
    const { Pad, keyText } = gamepad;
    const all = () => (['keys', 'nintendo'] as const).map(f => { Pad.force = f; return keyText('{oks} / {menus} / {move} / {run}'); });
    setLocale('es');
    expect(all()).toEqual(['Enter, Z o Espacio / Esc o X / Flechas o WASD / Shift', 'B / + o A / Cruceta o palanca izquierda / Palanca L']);
    setLocale('en');
    expect(all()).toEqual(['Enter, Z or Space / Esc or X / Arrows or WASD / Shift', 'B / + or A / D-pad or left stick / L stick']);
    Pad.force = 'auto';
  });
});
