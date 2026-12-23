// Combate: determinismo, escudo y ruptura, cargas, caídos, banca, fases, estados y reglas propias de un juego.
import { describe, expect, it } from 'vitest';
import {
  Battle, battleRules, DEFAULT_RULES, makeEnemy, runBattle, seeded, setBattleCatalog, stackMult, statusName,
  type Action, type BattleCatalog, type BattleIO, type BEvent,
} from '../src/battle/battle';
import { CATALOG, hero } from './fixtures/catalog';

// Un estado propio, sumado al tipo con el registro (como lo haría un juego).
declare module '../src/battle/types' {
  interface StatusRegistry { quemadura: true }
}

const foe = (id: string, level = 3, i = 0, catalog: BattleCatalog = CATALOG) => makeEnemy(id, level, i, '', 0, { catalog });

/** Un jugador automático: ataca con fuego mientras tenga magia, si no, el ataque básico. */
const auto = (log: string[]): BattleIO => ({
  choose: async (actor, b): Promise<Action> => {
    const target = b.living('enemy')[0];
    return actor.mp >= 4 ? { kind: 'skill', skill: 'fuego', target } : { kind: 'skill', skill: 'attack', target };
  },
  show: async events => { log.push(...events.map(line)); },
});

function line(e: BEvent): string {
  switch (e.t) {
    case 'use': return `${e.who.name} usa ${e.name}`;
    case 'dmg': return `${e.target.name} -${e.n}${e.crit ? '!' : ''}${e.weak ? ' débil' : ''}`;
    case 'msg': return e.text;
    default: return e.t;
  }
}

async function play(seed: number) {
  const log: string[] = [];
  const b = new Battle({ party: [hero(), hero({ key: 'p1', id: 'amiga', name: 'Amiga' })], enemies: [foe('slime', 3, 0), foe('golem', 3, 1)], rng: seeded(seed), catalog: CATALOG });
  const result = await runBattle(b, auto(log));
  return { result, log };
}

describe('combate', () => {
  it('es determinista con la misma semilla', async () => {
    const a = await play(7), b = await play(7), c = await play(8);
    expect(a).toEqual(b);
    expect(a.log).not.toEqual(c.log);
    expect(a.log).toMatchSnapshot();
  });

  it('acepta la forma de antes del constructor y el catálogo por defecto', () => {
    setBattleCatalog(CATALOG);
    const b = new Battle([hero()], [makeEnemy('slime', 3, 0)], seeded(1));
    expect(b.catalog).toBe(CATALOG);
    expect(b.canEscape).toBe(true);
    expect(battleRules()).toEqual(b.rules);
  });

  it('rompe el escudo con debilidades y lo recupera al pasar la ruptura', () => {
    const e = foe('slime');
    const b = new Battle({ party: [hero({ mp: 99 })], enemies: [e], rng: seeded(2), catalog: CATALOG });
    b.round = 1;
    const shield = e.shield!;
    const events: BEvent[] = [];
    for (let i = 0; i < shield && !b.isBroken(e); i++) { e.hp = e.stats.hp; events.push(...b.perform(b.party[0], { kind: 'skill', skill: 'fuego', target: e })); }
    expect(events.some(x => x.t === 'break')).toBe(true);
    expect(b.isBroken(e)).toBe(true);
    b.round = 3;
    expect(b.recoverGuards().map(x => x.t)).toEqual(['recover']);
    expect(e.shield).toBe(e.shieldMax);
  });

  it('`breaks` quita escudo extra en el primer golpe', () => {
    const e = foe('golem');
    const b = new Battle({ party: [hero()], enemies: [e], rng: seeded(3), catalog: CATALOG, rules: { critChance: 0 } });
    const ev = b.perform(b.party[0], { kind: 'skill', skill: 'golpe_fuerte', target: e });
    expect(ev.find(x => x.t === 'shield')).toMatchObject({ n: 2 });
  });

  it('defender rinde siempre lo mismo, salvo con `mpGuardDecay`', () => {
    const rests = (rules?: Partial<typeof DEFAULT_RULES>) => {
      const h = hero({ mp: 0, stats: { ...hero().stats, mp: 100 } });
      const b = new Battle({ party: [h], enemies: [foe('slime')], rng: seeded(6), catalog: CATALOG, rules });
      return [1, 2, 3, 4].map(() => { const n = b.guardMp(h), mp = h.mp; b.perform(h, { kind: 'guard' }); expect(h.mp - mp).toBe(n); return n; });
    };
    expect(rests()).toEqual([20, 20, 20, 20]);
    expect(rests({ mpGuardDecay: 0.5 })).toEqual([20, 10, 5, 3]);
  });

  it('defender con la magia llena no gasta el desgaste, y cada integrante lleva el suyo', () => {
    const a = hero(), z = hero({ key: 'p1', mp: 0 });
    const b = new Battle({ party: [a, z], enemies: [foe('slime')], rng: seeded(6), catalog: CATALOG, rules: { mpGuardDecay: 0.5 } });
    expect(b.guardMp(a)).toBe(0);
    expect(b.perform(a, { kind: 'guard' }).map(e => e.t)).toEqual(['guard']);
    b.perform(z, { kind: 'guard' });
    a.mp = z.mp = 0;
    expect([b.guardMp(a), b.guardMp(z)]).toEqual([6, 3]);
  });

  it('un ataque cargado se anuncia y aturdir lo interrumpe', async () => {
    const e = foe('cargador');
    const b = new Battle({ party: [hero()], enemies: [e], rng: seeded(4), catalog: CATALOG });
    const seen: BEvent[] = [];
    let turns = 0;
    await runBattle(b, {
      choose: async () => { turns++; return turns === 1 ? { kind: 'guard' } : turns === 2 ? { kind: 'skill', skill: 'aturdir', target: e } : { kind: 'escape' }; },
      show: async ev => { seen.push(...ev); },
      round: async () => { if (b.round > 3) e.hp = 0; },
    });
    expect(seen.some(x => x.t === 'charge')).toBe(true);
    expect(seen.some(x => x.t === 'cancel')).toBe(true);
  });

  it('un caído se levanta solo tras las rondas de las reglas', () => {
    const h = hero(), b = new Battle({ party: [h], enemies: [foe('slime')], rng: seeded(5), catalog: CATALOG, rules: { reviveRounds: 2, revivePct: 0.5 } });
    b.round = 1; h.hp = 0; h.koRound = 1;
    expect(b.reviveRound(h)).toBe(4);
    b.round = 3; expect(b.autoRevive()).toEqual([]);
    b.round = 4;
    expect(b.autoRevive().map(x => x.t)).toEqual(['msg', 'revive']);
    expect(h.hp).toBe(50);
  });

  it('con banca, el caído sale y entra el siguiente', () => {
    const h = hero(), r = hero({ key: 'b0', id: 'reserva', name: 'Reserva' });
    const b = new Battle({ party: [h], enemies: [foe('slime')], rng: seeded(6), catalog: CATALOG, bench: [r] });
    b.round = 1; h.hp = 0; h.koRound = 1;
    expect(b.reviveRound(h)).toBe(0);
    b.round = 3;
    const ev = b.autoRevive();
    expect(ev.at(-1)).toMatchObject({ t: 'swap', out: h, in: r });
    expect(b.party[0]).toBe(r);
    expect(b.out).toEqual([h]);
    expect(r.key).toBe('p0');
  });

  it('las fases de un jefe cambian su comportamiento y llaman refuerzos', () => {
    const boss = foe('jefe');
    const b = new Battle({ party: [hero()], enemies: [boss], rng: seeded(7), catalog: CATALOG, zoneLevel: 3 });
    boss.hp = Math.floor(boss.stats.hp * 0.4);
    const ev = b.endTurn(boss);
    expect(ev.find(x => x.t === 'phase')).toMatchObject({ text: '¡Se enoja!' });
    expect(ev.find(x => x.t === 'summon')).toBeTruthy();
    expect(b.enemies).toHaveLength(2);
    expect(b.enemies[1].summoned).toBe(true);
    expect(boss.buffs[0].turns).toBe(DEFAULT_RULES.lastingTurns);
  });

  it('los refuerzos llevan una letra libre entre los que siguen en pie, por larga que sea la pelea', () => {
    const boss = foe('jefe', 10);
    const b = new Battle({ party: [hero()], enemies: [boss], rng: seeded(7), catalog: CATALOG, zoneLevel: 3 });
    b.summon(boss, ['slime', 'slime'], []);
    expect(b.enemies.slice(1).map(e => e.name)).toEqual(['slime', 'slime B']);
    for (let i = 0; i < 12; i++) {
      b.enemies.slice(1).forEach((e, k) => { if (k % 2 === i % 2) e.hp = 0; });
      b.summon(boss, ['slime', 'slime', 'slime', 'slime'], []);
      const alive = b.living('enemy').map(e => e.name);
      expect(new Set(alive).size).toBe(alive.length);
      for (const n of alive) expect(n).toMatch(/^(jefe|slime( [A-E])?)$/);
    }
  });

  it('el sueño se quita con un golpe pero no con el veneno', () => {
    const e = foe('golem');
    const b = new Battle({ party: [hero()], enemies: [e], rng: seeded(8), catalog: CATALOG });
    b.perform(b.party[0], { kind: 'skill', skill: 'dormir', target: e });
    b.perform(b.party[0], { kind: 'skill', skill: 'envenenar', target: e });
    expect(b.startTurn(e).canAct).toBe(false);
    b.endTurn(e);
    expect(b.has(e, 'sleep')).toBe(true);
    b.perform(b.party[0], { kind: 'skill', skill: 'attack', target: e });
    expect(b.has(e, 'sleep')).toBe(false);
  });

  it('cambiar las reglas cambia el combate', () => {
    const e = foe('golem');
    const b = new Battle({ party: [hero()], enemies: [e], rng: seeded(9), catalog: CATALOG, rules: { critChance: 1, critMult: 3 } });
    const crit = b.perform(b.party[0], { kind: 'skill', skill: 'attack', target: e }).find(x => x.t === 'dmg');
    const e2 = foe('golem');
    const plain = new Battle({ party: [hero()], enemies: [e2], rng: seeded(9), catalog: CATALOG, rules: { critChance: 0 } })
      .perform(hero(), { kind: 'skill', skill: 'attack', target: e2 }).find(x => x.t === 'dmg');
    expect(crit).toMatchObject({ crit: true });
    expect(plain).toMatchObject({ crit: false });
    expect((crit as { n: number }).n).toBeGreaterThan((plain as { n: number }).n * 2.5);
  });

  it('los textos se pueden cambiar a medias', async () => {
    const b = new Battle({ party: [hero()], enemies: [foe('jefe')], rng: seeded(10), catalog: CATALOG, canEscape: false, rules: { text: { escapeFailed: 'Cannot escape!' } } });
    const log: string[] = [];
    await runBattle(b, { choose: async () => ({ kind: 'escape' }), show: async ev => { log.push(...ev.map(line)); }, round: async () => { if (b.round > 1) b.enemies[0].hp = 0; } });
    expect(log).toContain('Cannot escape!');
    expect(b.rules.text.rises('X')).toBe('X se levanta.');
  });

  it('un juego suma estados propios', () => {
    const catalog: BattleCatalog = {
      ...CATALOG,
      skills: { ...CATALOG.skills, quemar: { id: 'quemar', name: 'Quemar', desc: '', mp: 0, target: 'enemy', effects: [{ e: 'status', id: 'quemadura', chance: 1, turns: 2 }] } },
      statuses: { quemadura: { name: 'quemadura', dot: { pct: 0.1 } }, mute: { name: 'silencio', blocksMagic: true } },
    };
    const e = foe('golem', 3, 0, catalog);
    const b = new Battle({ party: [hero()], enemies: [e], rng: seeded(11), catalog });
    b.perform(b.party[0], { kind: 'skill', skill: 'quemar', target: e });
    const before = e.hp;
    const ev = b.endTurn(e);
    expect(ev.find(x => x.t === 'dmg')).toMatchObject({ n: Math.round(e.stats.hp * 0.1) });
    expect(e.hp).toBeLessThan(before);
    expect(statusName('mute', catalog)).toBe('silencio');
    expect(statusName('sleep', catalog)).toBe('sueño');
  });

  it('robar usa la probabilidad de las reglas', () => {
    const always = new Battle({ party: [hero()], enemies: [foe('slime')], rng: seeded(12), catalog: CATALOG, rules: { stealChance: 1 } });
    always.perform(always.party[0], { kind: 'skill', skill: 'robar', target: always.enemies[0] });
    expect(always.loot).toEqual(['pocion']);
    const never = new Battle({ party: [hero()], enemies: [foe('slime')], rng: seeded(12), catalog: CATALOG, rules: { stealChance: 0 } });
    never.perform(never.party[0], { kind: 'skill', skill: 'robar', target: never.enemies[0] });
    expect(never.loot).toEqual([]);
  });

  it('las capas de mejoras pesan cada vez menos', () => {
    const b = [1, 2, 3, 4].map(() => ({ stat: 'atk' as const, mult: 1.3 }));
    expect(stackMult(b.slice(0, 1), 'atk')).toBeCloseTo(1.3);
    expect(stackMult(b, 'atk')).toBeCloseTo(1.525);
    expect(stackMult([{ stat: 'def', mult: 0.1 }], 'def')).toBe(DEFAULT_RULES.buffFloor);
    expect(stackMult(b, 'atk', { ...DEFAULT_RULES, stackWeight: [1, 1, 1] })).toBeCloseTo(1.9);
  });

  it('las recompensas no cuentan a los refuerzos', () => {
    const a = foe('slime', 3, 0), c = foe('slime', 3, 1);
    const b = new Battle({ party: [hero()], enemies: [a, c], rng: seeded(13), catalog: CATALOG });
    c.summoned = true; a.hp = 0; c.hp = 0;
    expect(b.rewards()).toMatchObject({ exp: CATALOG.enemyExp(a.enemy!, a.level), gold: CATALOG.enemyGold(a.enemy!, a.level) });
  });
});
