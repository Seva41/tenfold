// Intérprete de eventos: comandos del motor, condiciones, bucles y comandos propios de un juego.
import { describe, expect, it } from 'vitest';
import type { Cmd, Cond, MapEvent, SayCmd } from '../src/events/dsl';
import { activePage, checkCond, createInterpreter, run, selfKey, tutorialFlag, walkCmds, type EventState, type Host } from '../src/events/interp';

class State implements EventState {
  flags: Record<string, boolean> = {};
  vars: Record<string, number> = {};
  self: Record<string, boolean> = {};
  gold = 0;
  items: Record<string, number> = {};
  party: string[] = ['heroe'];
  check(c: Cond, map: number, event: number) { return checkCond(c, this, map, event); }
  addGold(n: number) { this.gold += n; }
  addItem(id: string, n: number) { this.items[id] = (this.items[id] ?? 0) + n; }
  join(a: string) { this.party.push(a); }
  leave(a: string) { this.party = this.party.filter(x => x !== a); }
}

/** Un host que anota lo que se le pide; `picks` son las opciones que elige el jugador, en orden. */
function host(picks: number[] = []) {
  const log: string[] = [];
  const said: SayCmd[] = [];
  const h: Host = {
    say: async c => { said.push(c); log.push(`say:${c.text}`); },
    choice: async () => picks.shift() ?? 0,
    transfer: async (m, x, y) => { log.push(`transfer:${m},${x},${y}`); },
    route: async () => {}, balloon: async () => {}, wait: async () => {}, effect: async c => { log.push(`effect:${c.t}`); },
    erase: () => { log.push('erase'); },
    battle: async () => 'win',
    shop: async goods => { log.push(`shop:${goods.map(g => g.id).join(',')}`); },
    nameInput: async () => {}, save: async () => {}, credits: async () => {},
    tutorial: async id => { log.push(`tutorial:${id}`); },
    hp: () => {}, healAll: () => {}, refresh: () => {},
  };
  return { h, log, said };
}

const ctx = (state = new State(), h = host()) => ({ state, host: h.h, map: 1, event: 2 });

describe('intérprete de eventos', () => {
  it('deja la pregunta a la vista antes de una elección y sigue la rama elegida', async () => {
    const s = new State(), h = host([1]);
    await run([
      { t: 'say', text: '¿Vienes?' },
      { t: 'choice', options: ['No', 'Sí'], branches: [[{ t: 'flag', name: 'no', v: true }], [{ t: 'flag', name: 'si', v: true }]] },
    ], ctx(s, h));
    expect(h.said[0].hold).toBe(true);
    expect(s.flags).toEqual({ si: true });
  });

  it('if, interruptores propios y exit', async () => {
    const s = new State(), h = host();
    const exited = await run([
      { t: 'self', key: 'A', v: true },
      { t: 'if', cond: { k: 'self', key: 'A', v: true }, then: [{ t: 'exit' }], else: [{ t: 'say', text: 'no' }] },
      { t: 'say', text: 'nunca' },
    ], ctx(s, h));
    expect(exited).toBe(true);
    expect(s.self[selfKey(1, 2, 'A')]).toBe(true);
    expect(h.log).toEqual([]);
  });

  it('operaciones de variables', async () => {
    const s = new State();
    const v = (op: 'set' | 'add' | 'sub' | 'mul' | 'div' | 'mod', n: number): Cmd => ({ t: 'var', name: 'x', op, v: n });
    await run([v('set', 10), v('add', 5), v('sub', 1), v('mul', 3), v('div', 4), v('mod', 7)], ctx(s));
    expect(s.vars.x).toBe(10 % 7);
    await run([{ t: 'var', name: 'r', op: 'rand', v: 3, max: 5 }], { ...ctx(s), rng: () => 0.999 });
    expect(s.vars.r).toBe(5);
    await run([{ t: 'var', name: 'r', op: 'rand', v: 3, max: 5 }], { ...ctx(s), rng: () => 0 });
    expect(s.vars.r).toBe(3);
  });

  it('loop hasta break, sin salir del evento', async () => {
    const s = new State(), h = host();
    const exited = await run([
      { t: 'loop', cmds: [
        { t: 'var', name: 'i', op: 'add', v: 1 },
        { t: 'if', cond: { k: 'var', name: 'i', op: '>=', v: 3 }, then: [{ t: 'break' }] },
      ] },
      { t: 'say', text: 'listo' },
    ], ctx(s, h));
    expect(exited).toBe(false);
    expect(s.vars.i).toBe(3);
    expect(h.log).toEqual(['say:listo']);
  });

  it('un loop sin break se corta en su tope; exit dentro de un loop sale del evento', async () => {
    const s = new State();
    await run([{ t: 'loop', max: 5, cmds: [{ t: 'var', name: 'n', op: 'add', v: 1 }] }], ctx(s));
    expect(s.vars.n).toBe(5);
    expect(await run([{ t: 'loop', cmds: [{ t: 'exit' }] }, { t: 'flag', name: 'no', v: true }], ctx(s))).toBe(true);
    expect(s.flags.no).toBeUndefined();
  });

  it('cada tutorial sale una sola vez', async () => {
    const s = new State(), h = host();
    await run([{ t: 'tutorial', id: 'mover' }, { t: 'tutorial', id: 'mover' }], ctx(s, h));
    expect(h.log).toEqual(['tutorial:mover']);
    expect(s.flags[tutorialFlag('mover')]).toBe(true);
  });

  it('la tienda solo ofrece lo que cumple su condición', async () => {
    const s = new State(), h = host();
    s.flags.capitulo2 = true;
    await run([{ t: 'shop', goods: [{ id: 'pocion' }, { id: 'espada', cond: { k: 'flag', name: 'capitulo2', v: true } }, { id: 'lanza', cond: { k: 'flag', name: 'capitulo3', v: true } }] }], ctx(s, h));
    expect(h.log).toEqual(['shop:pocion,espada']);
  });

  it('condiciones compuestas, oro, objetos y equipo', () => {
    const s = new State();
    s.gold = 50; s.items.llave = 1; s.vars.n = 4;
    const chk = (c: Cond) => checkCond(c, s, 1, 2);
    expect(chk({ k: 'gold', op: '>=', v: 50 })).toBe(true);
    expect(chk({ k: 'item', id: 'llave', v: true })).toBe(true);
    expect(chk({ k: 'active', id: 'heroe', v: true })).toBe(true);
    expect(chk({ k: 'actor', id: 'otra', v: false })).toBe(true);
    expect(chk({ k: 'all', of: [{ k: 'gold', op: '>', v: 10 }, { k: 'var', name: 'n', op: '==', v: 4 }] })).toBe(true);
    expect(chk({ k: 'any', of: [{ k: 'gold', op: '<', v: 10 }, { k: 'flag', name: 'x', v: true }] })).toBe(false);
    expect(chk({ k: 'not', c: { k: 'flag', name: 'x', v: true } })).toBe(true);
    // Una variable calculada.
    expect(checkCond({ k: 'var', name: 'calc', op: '==', v: 7 }, { ...s, varValue: n => (n === 'calc' ? 7 : 0) }, 1, 2)).toBe(true);
  });

  it('la página activa es la última que cumple', () => {
    const s = new State();
    const page = (conds: Cond[], text: string) => ({ conds, graphic: { kind: 'none' as const }, trigger: 'action' as const, priority: 'same' as const, through: false, move: 'fixed' as const, cmds: [{ t: 'say' as const, text }] });
    const ev: MapEvent = { id: 2, name: 'npc', x: 0, y: 0, pages: [page([], 'a'), page([{ k: 'flag', name: 'f', v: true }], 'b')] };
    expect(activePage(ev, s, 1)?.cmds[0]).toMatchObject({ text: 'a' });
    s.flags.f = true;
    expect(activePage(ev, s, 1)?.cmds[0]).toMatchObject({ text: 'b' });
  });

  it('comandos propios con createInterpreter', async () => {
    type Pesca = { t: 'pesca'; lugar: string } | { t: 'fin' };
    interface MiHost extends Host { pescar(lugar: string): Promise<number> }
    const s = new State(), base = host();
    const h: MiHost = { ...base.h, pescar: async l => (l === 'lago' ? 3 : 0) };
    const interp = createInterpreter<Pesca, State, MiHost>({
      pesca: async (c, { state, host }) => { state.addItem('pez', await host.pescar(c.lugar)); },
      fin: () => true,
    });
    const cmds: Cmd<Pesca>[] = [{ t: 'pesca', lugar: 'lago' }, { t: 'fin' }, { t: 'pesca', lugar: 'lago' }];
    expect(await interp.run(cmds, { state: s, host: h, map: 1, event: 2 })).toBe(true);
    expect(s.items.pez).toBe(3);
  });

  it('los nombres que todo objeto hereda no son interruptores, variables, objetos ni comandos', async () => {
    const s = new State();
    for (const name of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
      expect(checkCond({ k: 'flag', name, v: true }, s, 1, 2)).toBe(false);
      expect(checkCond({ k: 'var', name, op: '==', v: 0 }, s, 1, 2)).toBe(true);
      expect(checkCond({ k: 'item', id: name, v: true }, s, 1, 2)).toBe(false);
    }
    await run([{ t: 'var', name: 'valueOf', op: 'add', v: 2 }], ctx(s));
    expect(s.vars.valueOf).toBe(2);
    type Pesca = { t: 'pesca' };
    const interp = createInterpreter<Pesca>({ pesca: () => {} });
    for (const t of ['toString', 'constructor', '__proto__']) {
      await expect(interp.run([{ t } as unknown as Pesca], { state: new State(), host: host().h, map: 1, event: 2 })).rejects.toThrow('Comando desconocido');
    }
  });

  it('walkCmds recorre ramas, elecciones, bucles y resultados de combate', () => {
    const cmds: Cmd[] = [
      { t: 'if', cond: { k: 'flag', name: 'a', v: true }, then: [{ t: 'transfer', map: 1, x: 0, y: 0 }], else: [{ t: 'loop', cmds: [{ t: 'transfer', map: 2, x: 0, y: 0 }] }] },
      { t: 'choice', options: ['x'], branches: [[{ t: 'transfer', map: 3, x: 0, y: 0 }]] },
      { t: 'battle', troop: 'a', canEscape: false, canLose: true, win: [{ t: 'transfer', map: 4, x: 0, y: 0 }], lose: [{ t: 'transfer', map: 5, x: 0, y: 0 }] },
    ];
    const maps: number[] = [];
    walkCmds(cmds, c => { if (c.t === 'transfer') maps.push(c.map); });
    expect(maps).toEqual([1, 2, 3, 4, 5]);
    expect(walkCmds(cmds, c => c.t === 'transfer' && c.map === 2)).toBe(true);
  });
});
