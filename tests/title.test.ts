// El menú del título, la salida al título y las ayudas de la depuración, con un kit de mentira que responde lo que se le
// pide: qué opciones se ofrecen, qué se pregunta y qué se carga.
import { describe, expect, it } from 'vitest';
import type { UiKit } from '../src/ui/kit';
import { confirmLeave, titleMenu, type TitleMenuStore } from '../src/ui/menus/title';
import { arrivalOf, findScene, flagsUsed } from '../src/dev/debug';
import type { MapEvent } from '../src/events/dsl';

/** Un kit que elige de una lista de respuestas y anota lo que mostró. */
function fakeKit(answers: (string | boolean)[]) {
  const shown: string[][] = [], toasts: string[] = [], sounds: string[] = [];
  const next = () => answers.shift();
  const kit = {
    width: 960, height: 540,
    list: async (options: string[]) => { shown.push(options); const a = next(); return typeof a === 'string' ? options.indexOf(a) : -1; },
    confirm: async () => next() === true,
    ask: async (_q: string, options: string[]) => { shown.push(options); const a = next(); return typeof a === 'string' ? options.indexOf(a) : -1; },
    toast: async (t: string) => { toasts.push(t); },
    sound: (id: string) => { sounds.push(id); },
  } as unknown as UiKit;
  return { kit, shown, toasts, sounds };
}

const store = (o: Partial<TitleMenuStore> = {}): TitleMenuStore => ({ hasSave: () => false, pickSlot: async () => 1, load: () => true, ...o });

describe('menú del título', () => {
  it('sin partida, empieza una nueva; Continuar y Salir solo cuando corresponde', async () => {
    const a = fakeKit(['Nueva partida']);
    expect(await titleMenu(a.kit, store())).toBe(-1);
    expect(a.shown[0]).toEqual(['Nueva partida']);
    const b = fakeKit(['Continuar']);
    expect(await titleMenu(b.kit, store({ hasSave: () => true, options: async () => {}, credits: async () => {}, canQuit: () => true, quit: () => {} }))).toBe(1);
    expect(b.shown[0]).toEqual(['Continuar', 'Nueva partida', 'Opciones', 'Créditos', 'Salir del juego']);
  });

  it('pregunta antes de pisar el autoguardado y avisa si una ranura no se lee', async () => {
    // Continuar con una ranura que no se lee (avisa y vuelve al menú) y después con una que sí.
    const k = fakeKit(['Continuar', 'Continuar']);
    let tries = 0;
    const slot = await titleMenu(k.kit, store({ hasSave: () => true, autosaveAtRisk: () => false, pickSlot: async () => 0, load: () => ++tries > 1 }));
    expect(slot).toBe(0);
    expect(k.toasts).toEqual(['No se pudo cargar el autoguardado']);
    expect(k.sounds).toEqual(['error']);
    // Con avance en riesgo, «no» vuelve al menú y «sí» empieza la partida nueva.
    const r = fakeKit(['Nueva partida', false, 'Nueva partida', true]);
    expect(await titleMenu(r.kit, store({ autosaveAtRisk: () => true }))).toBe(-1);
    expect(r.shown.length).toBe(2);
  });

  it('antes de volver al título, guarda o sale según lo elegido', async () => {
    let saved = false;
    const k = fakeKit(['Guardar', 'Cancelar']);
    expect(await confirmLeave(k.kit, { saved: () => saved, save: async () => {} })).toBe(false);
    const s = fakeKit(['Guardar']);
    expect(await confirmLeave(s.kit, { saved: () => saved, save: async () => { saved = true; } })).toBe(true);
    expect(await confirmLeave(fakeKit([]).kit, { saved: () => true, save: async () => {} })).toBe(true);
  });
});

describe('ayudas de la depuración', () => {
  const events: MapEvent[][] = [[
    { id: 1, name: 'puerta', x: 2, y: 2, pages: [{ conds: [{ k: 'flag', name: 'Llave', v: true }], cmds: [{ t: 'transfer', map: 2, x: 5, y: 6 }] }] },
    { id: 2, name: 'escena', x: 3, y: 3, pages: [{ conds: [], cmds: [
      { t: 'if', cond: { k: 'flag', name: 'Puente', v: true }, then: [{ t: 'say', text: 'Hola' }, { t: 'say', text: 'Esta es la escena.' }], else: [] },
      { t: 'flag', name: 'Visto', v: true },
    ] }] },
  ] as unknown as MapEvent[]];

  it('junta los interruptores y encuentra escenas y llegadas', () => {
    expect(flagsUsed(events)).toEqual(['Llave', 'Puente', 'Visto']);
    expect(findScene(events, 'la escena')?.length).toBe(2);
    expect(findScene(events, 'no está')).toBeNull();
    expect(arrivalOf(2, { width: 3, height: 3, collision: new Array(9).fill(0) }, events)).toEqual([5, 6]);
    expect(arrivalOf(3, { width: 3, height: 3, collision: [1, 1, 1, 1, 0, 1, 1, 1, 1] }, events)).toEqual([1, 1]);
    expect(arrivalOf(3, { width: 3, height: 3, collision: new Array(9).fill(0) }, events, { map: 3, x: 0, y: 2 })).toEqual([0, 2]);
  });
});
