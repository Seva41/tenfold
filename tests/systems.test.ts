// Sistemas sobre el combate: bestiario, jugador automático y combates seguidos (con el catálogo de prueba).
import { describe, expect, it } from 'vitest';
import { autoAction } from '../src/battle/auto';
import { Battle, makeEnemy, runBattle, seeded, type BattleCatalog } from '../src/battle/battle';
import { createBestiary, type BestiaryState } from '../src/battle/bestiary';
import { runGauntlet } from '../src/battle/gauntlet';
import { CATALOG, hero } from './fixtures/catalog';

const foe = (id: string, i = 0, level = 3) => makeEnemy(id, level, i, '', 0, { catalog: CATALOG });
const fresh = (): BestiaryState => ({ foes: {}, bestiary: {} });

describe('bestiario', () => {
  const book = createBestiary({ catalog: () => CATALOG, troops: { a: { members: ['slime', 'golem'] }, b: { members: ['cargador'] } }, exclude: ['cargador'] });

  it('cuenta los del catálogo menos los excluidos, y sabe quién se pelea una sola vez', () => {
    expect(book.entries().map(e => e.id)).toEqual(['slime', 'golem', 'jefe']);
    expect([...book.onceOnly()]).toEqual(['jefe']);
    expect(book.summonsOf(CATALOG.enemies.jefe)).toEqual(['slime']);
    expect(book.elementsOf(CATALOG.enemies.golem)).toEqual({ weak: [], resist: ['fire'] });
  });

  it('anota lo visto y lo vencido, y el porcentaje sube con lo descubierto', () => {
    const s = fresh(), b = new Battle({ party: [hero()], enemies: [foe('slime'), foe('golem', 1)], rng: seeded(1), catalog: CATALOG });
    b.enemies[0].hp = 0;
    book.record(s, b, 5);
    expect(s.foes.slime).toMatchObject({ seen: 1, won: 1, maps: [5] });
    expect(s.foes.golem).toMatchObject({ seen: 1, won: 0 });
    expect(book.knowledge(s, CATALOG.enemies.slime)!.done).toBeCloseTo(0.7);
    s.bestiary.slime = ['fire'];
    expect(book.knowledge(s, CATALOG.enemies.slime)!.done).toBe(1);
    expect(book.knowledge(s, CATALOG.enemies.jefe)).toBeNull();
    expect(book.completion(s)).toMatchObject({ seen: 2, complete: 1, total: 3 });
  });

  it('un jefe vencido queda completo', () => {
    const s = fresh(), b = new Battle({ party: [hero()], enemies: [foe('jefe')], rng: seeded(1), catalog: CATALOG });
    b.enemies[0].hp = 0;
    book.record(s, b, 2, true);
    expect(book.knowledge(s, CATALOG.enemies.jefe)!.done).toBe(1);
  });

  it('sabe dónde aparece cada uno y lo completa entero', () => {
    const cat: BattleCatalog = CATALOG, b2 = createBestiary({ catalog: () => cat, troops: { j: { members: ['jefe'] }, a: { members: ['golem'] } } });
    const where = b2.whereFoesAppear([['j', 7], ['a', 3]]);
    expect([...where.get('slime')!]).toEqual([7]);
    const s = fresh();
    b2.complete(s, where, () => 2);
    expect(b2.completion(s).pct).toBe(100);
  });
});

describe('jugador automático', () => {
  it('revive con un objeto y cura al que está mal', () => {
    const a = hero(), down = hero({ key: 'p1', id: 'otro', hp: 0 });
    const b = new Battle({ party: [a, down], enemies: [foe('slime')], rng: seeded(1), items: { pluma: 1, pocion: 2 }, catalog: CATALOG });
    expect(autoAction(a, b, { revive: ['pluma'] })).toMatchObject({ kind: 'item', item: 'pluma', target: down });
    down.hp = 0; b.items.pluma = 0;
    a.hp = 20;
    expect(autoAction(a, b, { heal: ['pocion'] })).toMatchObject({ kind: 'item', item: 'pocion', target: a });
    expect(autoAction(a, b, { heal: ['pocion'], avoid: item => item === 'pocion' }).kind).toBe('skill');
  });

  it('busca la debilidad y gana un combate solo', async () => {
    const a = hero(), b = new Battle({ party: [a], enemies: [foe('slime')], rng: seeded(3), catalog: CATALOG });
    expect(autoAction(a, b)).toMatchObject({ kind: 'skill', skill: 'fuego' });
    const r = await runBattle(b, { choose: async (c, bb) => autoAction(c, bb), show: async () => {} });
    expect(r).toBe('win');
  });
});

describe('combates seguidos', () => {
  const run = (hp: number) => {
    const healed: number[] = [], notes: string[] = [];
    const roster = ['a', 'b', 'c'];
    const said: string[] = [];
    return runGauntlet([{ troop: 'x', boss: false }, { troop: 'y', boss: true }, { troop: 'z', boss: false }], roster, {
      build: (f, party, bench) => {
        const mk = (id: string, i: number) => hero({ key: `p${i}`, id, name: id, hp, stats: { hp: 100, mp: 30, atk: 20, def: 10, mag: 18, res: 8, agi: 12 } });
        return new Battle({ party: party.map(mk), bench: bench.map((id, i) => mk(id, i + 9)), enemies: [foe(f.troop === 'y' ? 'golem' : 'slime')], rng: seeded(2), catalog: CATALOG });
      },
      fight: (b, n) => { healed.push(n); return runBattle(b, { choose: async (c, bb) => autoAction(c, bb), show: async () => {} }); },
      sync: () => {},
      heal: () => { notes.push('cura'); },
      before: async f => { said.push(f.troop); return async () => { said.push(`gana ${f.troop}`); }; },
      rested: async f => { notes.push(`respiro ${f.troop}`); },
    }, { active: 2 }).then(r => ({ r, healed, notes, said, roster }));
  };

  it('pelea todos, cura tras el jefe y avisa', async () => {
    const { r, notes, said } = await run(100);
    expect(r).toEqual({ won: true, reached: 3, out: [] });
    expect(notes).toEqual(['cura', 'cura', 'respiro y', 'cura']);
    expect(said).toEqual(['x', 'gana x', 'y', 'gana y', 'z', 'gana z']);
  });
});
