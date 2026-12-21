// Lógica del mapa sin dibujo: colisión, páginas, disparadores, bloques, placas, hielo, paseo y combates al azar.
import { describe, expect, it } from 'vitest';
import type { Cmd, Cond, Dir, EventPage, MapEvent, MapMeta } from '../src/events/dsl';
import { checkCond } from '../src/events/interp';
import { dirToward, edgeBlocked } from '../src/map/grid';
import { EncounterCounter, isSolid, MapWorld, pickEncounter, type GridBody } from '../src/map/world';

const W = 6, H = 5;
/** Un mapa abierto de 6x5 con una pared entre (2,0) y (3,0), un mostrador en (2,2) y hielo en la fila 4. */
function meta(): MapMeta {
  const collision = Array(W * H).fill(0), counter = Array(W * H).fill(0), regions = Array(W * H).fill(0);
  collision[0 * W + 2] |= 4; // (2,0) no sale a la derecha
  counter[2 * W + 2] = 1;
  for (let x = 0; x < W; x++) regions[4 * W + x] = 9;
  return { id: 1, name: 'prueba', width: W, height: H, bgm: '', bgs: '', disableDash: false, encounterStep: 30, encounters: [], collision, counter, regions };
}

const body = (x: number, y: number, dir: Dir = 'down'): GridBody => ({ x, y, dir, through: false, moving: false });
function page(p: Partial<EventPage> = {}): EventPage {
  return { conds: [], graphic: { kind: 'none' }, trigger: 'action', priority: 'same', through: false, move: 'fixed', cmds: [{ t: 'say', text: 'hola' }], ...p };
}
let nextId = 1;
const event = (x: number, y: number, ...pages: EventPage[]): MapEvent => ({ id: nextId++, name: 'e', x, y, pages: pages.length ? pages : [page()] });
const state = { flags: {} as Record<string, boolean>, vars: {}, self: {}, check(c: Cond, m: number, e: number) { return checkCond(c, this, m, e); } };

function world(player = body(1, 1), ...evs: MapEvent[]) {
  const w = new MapWorld<never, GridBody>(meta(), player, { iceRegion: 9 });
  for (const ev of evs) w.add(ev, body(ev.x, ev.y));
  w.refresh(state, 1, true);
  return w;
}

describe('cuadrícula', () => {
  it('bordes y paredes por lado', () => {
    const m = meta();
    expect(edgeBlocked(m, 0, 0, 'left')).toBe(true);
    expect(edgeBlocked(m, 2, 0, 'right')).toBe(true);
    expect(edgeBlocked(m, 3, 0, 'left')).toBe(true); // entrar por el lado cerrado de la vecina
    expect(edgeBlocked(m, 3, 1, 'left')).toBe(false);
    expect(edgeBlocked(m, 1, 1, 'down')).toBe(false);
  });

  it('hacia dónde mirar', () => {
    expect(dirToward(0, 0, 3, 1)).toBe('right');
    expect(dirToward(0, 0, 1, -3)).toBe('up');
    expect(dirToward(2, 2, 2, 2)).toBeNull();
  });
});

describe('mapa', () => {
  it('los eventos sólidos y el jugador bloquean; los que se pisan no', () => {
    const npc = event(2, 1), mat = event(1, 2, page({ priority: 'below', trigger: 'touch' }));
    const w = world(body(1, 1), npc, mat);
    expect(w.passable(1, 1, 'right', w.player)).toBe(false);
    expect(w.passable(1, 1, 'down', w.player)).toBe(true);
    expect(w.passable(3, 1, 'left', w.events[0].body)).toBe(true); // el propio npc se mueve
    expect(w.passable(2, 1, 'left', w.events[0].body)).toBe(false); // el jugador bloquea a los demás
    expect(isSolid(page({ priority: 'below', push: true }))).toBe(true);
  });

  it('noclip deja pasar al jugador', () => {
    let on = false;
    const w = new MapWorld<never, GridBody>(meta(), body(2, 0), { noclip: () => on });
    expect(w.passable(2, 0, 'right', w.player)).toBe(false);
    on = true;
    expect(w.passable(2, 0, 'right', w.player)).toBe(true);
  });

  it('las páginas cambian con las condiciones y refresh dice cuáles', () => {
    const ev = event(4, 4, page(), page({ conds: [{ k: 'flag', name: 'abierto', v: true }], priority: 'below' }));
    const w = world(body(0, 0), ev);
    expect(w.refresh(state, 1)).toEqual([]);
    state.flags.abierto = true;
    const changed = w.refresh(state, 1);
    expect(changed).toHaveLength(1);
    expect(changed[0].body.through).toBe(true);
    delete state.flags.abierto;
    w.erase(ev.id);
    w.refresh(state, 1);
    expect(w.events[0].page).toBeNull();
  });

  it('hablar: enfrente, a través del mostrador y nunca con una página vacía', () => {
    const clerk = event(3, 2), empty = event(1, 3, page({ cmds: [] }));
    const w = world(body(1, 2, 'right'), clerk, empty);
    expect(w.actionTarget()).toMatchObject({ x: 3, y: 2, counter: true });
    w.player.dir = 'down';
    expect(w.actionTarget()).toBeNull();
  });

  it('contacto al chocar y al pisar', () => {
    const door = event(2, 1, page({ trigger: 'touch' })), trap = event(1, 2, page({ trigger: 'touch', priority: 'below' }));
    const w = world(body(1, 1), door, trap);
    expect(w.bumpTarget('right')?.ev).toBe(door);
    expect(w.touchAt(1, 2)?.ev).toBe(trap);
    expect(w.autoEvent()).toBeUndefined();
    const auto = world(body(1, 1), event(0, 0, page({ trigger: 'auto' })), event(5, 0, page({ trigger: 'auto' })));
    const first = auto.autoEvent()!;
    expect(auto.autoEvent(e => e === first)?.body.x).toBe(5);   // uno que falló no tapa al siguiente
  });

  it('bloques: se empujan si hay lugar y nunca junto a una salida; las placas se cumplen', () => {
    const transfer: Cmd = { t: 'transfer', map: 2, x: 0, y: 0 };
    const block = event(2, 1, page({ push: true, cmds: [] }));
    const plate = event(3, 1, page({ plate: 'puerta', priority: 'below', cmds: [] }));
    const exit = event(5, 3, page({ trigger: 'touch', priority: 'below', cmds: [transfer] }));
    const w = world(body(1, 1, 'right'), block, plate, exit);
    expect(w.hasBlocks()).toBe(true);
    expect(w.pushTarget('right')?.ev).toBe(block);
    expect(w.platesDone()).toEqual([]);
    w.events[0].body.x = 3;
    expect(w.platesDone()).toEqual(['puerta']);
    // Junto a la salida no se empuja.
    w.events[0].body.x = 4; w.events[0].body.y = 2; w.player.x = 4; w.player.y = 1; w.player.dir = 'down';
    expect(w.nearExit(4, 3)).toBe(true);
    expect(w.pushTarget('down')).toBeUndefined();
  });

  it('hielo: se sigue deslizando hasta chocar', () => {
    const w = world(body(1, 4, 'right'));
    expect(w.slides(1, 4, 'right')).toBe(true);
    expect(w.slides(5, 4, 'right')).toBe(false);
    expect(w.slides(1, 3, 'right')).toBe(false);
  });

  it('paseo al azar: espera entre pasos y no se mete en paredes', () => {
    const walker = event(4, 0, page({ move: 'random', cmds: [] }));
    const w = world(body(0, 4), walker);
    const out = w.wanderers(0, () => 0); // siempre 'down'
    expect(out.map(o => o.dir)).toEqual(['down']);
    expect(w.wanderers(500, () => 0)).toEqual([]);
  });

  it('combates al azar: cuenta regresiva y elección por peso y región', () => {
    const c = new EncounterCounter(() => 0.5);
    c.reset(30);
    expect(c.count).toBe(31);
    expect(c.step(30)).toBe(false);
    expect(c.step(1)).toBe(true);
    const list = [{ troop: 'a', weight: 1, regions: [] }, { troop: 'b', weight: 3, regions: [2] }];
    expect(pickEncounter(list, 0, () => 0.99)?.troop).toBe('a');
    expect(pickEncounter(list, 2, () => 0.99)?.troop).toBe('b');
    expect(pickEncounter([], 0)).toBeNull();
  });
});
