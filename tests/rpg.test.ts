// Progreso y estado de partida: experiencia, estadísticas con equipo, equipo activo y reserva, victoria y equipar.
import { describe, expect, it } from 'vitest';
import { Battle, makeEnemy, seeded } from '../src/battle/battle';
import type { ActorDef, ItemDef } from '../src/battle/types';
import { createProgression } from '../src/rpg/progress';
import { PartyState, RpgState } from '../src/rpg/state';
import { CATALOG } from './fixtures/catalog';

const ACTORS: Record<string, ActorDef> = Object.fromEntries(['ana', 'beto', 'caro', 'dani', 'eli'].map(id => [id, {
  id, name: id, role: '', attackElement: id === 'caro' ? 'fire' : undefined,
  base: { hp: 50, mp: 10, atk: 10, def: 8, mag: 6, res: 5, agi: 7 },
  growth: { hp: 10, mp: 2, atk: 2, def: 1, mag: 1, res: 1, agi: 1 },
  learn: [[1, 'attack'], [3, 'fuego']] as [number, string][],
}]));

const ITEMS: Record<string, ItemDef> = {
  espada: { id: 'espada', name: 'Espada', desc: '', price: 0, kind: 'weapon', bonus: { atk: 5 } },
  baston: { id: 'baston', name: 'Bastón', desc: '', price: 0, kind: 'weapon', bonus: { mag: 4 }, users: ['caro'] },
  manto: { id: 'manto', name: 'Manto', desc: '', price: 0, kind: 'armor', bonus: { hp: 20, def: 2 } },
};

const PROG = createProgression({ maxLevel: 10, expToNext: lv => lv * 10, bonus: id => ITEMS[id]?.bonus });

class Partida extends RpgState {
  joined: string[] = [];
  get progression() { return PROG; }
  actorDef(id: string) { return ACTORS[id]; }
  itemDef(id: string) { return ITEMS[id]; }
  protected override onJoin(id: string) { this.joined.push(id); }
}

describe('progreso', () => {
  it('estadísticas por nivel y con equipo', () => {
    expect(PROG.statsOf(ACTORS.ana, { level: 3 })).toMatchObject({ hp: 70, atk: 14 });
    expect(PROG.statsOf(ACTORS.ana, { level: 3, weapon: 'espada', armor: 'manto' } as never)).toMatchObject({ hp: 90, atk: 19, def: 12 });
  });

  it('sube de a un nivel, recupera lo ganado y aprende habilidades', () => {
    const st = PROG.newActor(ACTORS.ana, 1);
    st.hp = 20;
    const r = PROG.gainExp(ACTORS.ana, st, 10 + 20 + 5);
    expect(r).toEqual({ levels: 2, learned: ['fuego'] });
    expect(st).toMatchObject({ level: 3, exp: 5, hp: 40 });
    expect(PROG.knownSkills(ACTORS.ana, 3)).toEqual(['attack', 'fuego']);
    PROG.gainExp(ACTORS.ana, st, 10_000);
    expect(st).toMatchObject({ level: 10, exp: 0 });
  });
});

describe('estado de partida', () => {
  it('el dinero no baja de cero ni se rompe con una cantidad que no es un número', () => {
    const s = new Partida();
    s.addGold(50); s.addGold(NaN); s.addGold(Infinity);
    expect(s.gold).toBe(50);
    s.addGold(-80);
    expect(s.gold).toBe(0);
  });

  it('equipo activo hasta el tope y el resto a la reserva', () => {
    const s = new PartyState();
    for (const id of ['a', 'b', 'c', 'd', 'e']) s.join(id);
    expect(s.party).toEqual(['a', 'b', 'c', 'd']);
    expect(s.reserve).toEqual(['e']);
    expect(s.swap('b', 'e')).toBe(true);
    expect(s.party).toEqual(['a', 'e', 'c', 'd']);
    s.leave('a');
    expect(s.hasActor('a')).toBe(false);
    expect(s.check({ k: 'active', id: 'e', v: true }, 0, 0)).toBe(true);
  });

  it('lee una partida guardada sin dejar pasar lo que no corresponde', () => {
    const s = new PartyState();
    s.readParty(JSON.parse('{"party":["ana","ana","x",3],"reserve":["ana","beto"],"gold":-5,"items":{"pocion":2,"__proto__":{"a":1}},"flags":{"f":1}}'), id => id in ACTORS);
    expect(s.party).toEqual(['ana']);
    expect(s.reserve).toEqual(['beto']);
    expect(s.gold).toBe(0);
    expect(s.items).toEqual({ pocion: 2 });
    expect(s.flags).toEqual({ f: true });
    const copy = new PartyState();
    copy.readParty(s.partyJSON());
    expect(copy.partyJSON()).toEqual(s.partyJSON());
  });

  it('quien se une llega al nivel promedio; onJoin, cada vez que entra alguien que no estaba', () => {
    const s = new Partida();
    s.join('ana');
    s.actor('ana').level = 5;
    s.join('beto');
    s.leave('beto');
    s.join('beto');
    expect(s.actor('beto').level).toBe(5);
    expect(s.joined).toEqual(['ana', 'beto', 'beto']);
  });

  it('combatientes, victoria compartida con la reserva y equipo', () => {
    const s = new Partida();
    for (const id of ['ana', 'beto', 'caro', 'dani', 'eli']) s.join(id);
    const party = s.combatants(id => id.toUpperCase());
    expect(party.map(c => c.name)).toEqual(['ANA', 'BETO', 'CARO', 'DANI']);
    expect(party[2].attackElement).toBe('fire');
    const foe = makeEnemy('slime', 3, 0, '', 0, { catalog: CATALOG });
    const b = new Battle({ party, enemies: [foe], rng: seeded(1), catalog: CATALOG });
    foe.hp = 0; party[0].hp = 0;
    const v = s.applyVictory(b, { expScale: () => 0 });
    expect(v.exp).toBe(CATALOG.enemyExp(foe.enemy!, foe.level));
    expect(v.levelUps).toEqual([]);
    expect(s.actor('ana').hp).toBe(1);
    expect(s.gold).toBe(v.gold);
    // Sin ajuste, la reserva también gana experiencia.
    const again = s.applyVictory(new Battle({ party: s.combatants(id => id), enemies: [foe], rng: seeded(2), catalog: CATALOG }));
    expect(s.actor('eli').exp + (s.actor('eli').level - 1) * 10).toBe(again.exp);

    s.addItem('espada', 1); s.addItem('baston', 1);
    expect(s.equippable('ana', 'weapon')).toEqual(['espada']);
    expect(s.equippable('caro', 'weapon').sort()).toEqual(['baston', 'espada']);
    expect(s.equip('ana', 'weapon', 'baston')).toBe(false);
    expect(s.equip('ana', 'weapon', 'espada')).toBe(true);
    expect(s.count('espada')).toBe(0);
    expect(s.stats('ana').atk).toBe(PROG.statsOf(ACTORS.ana, { level: s.actor('ana').level }).atk + 5);
    expect(s.equip('ana', 'weapon', null)).toBe(true);
    expect(s.count('espada')).toBe(1);
    s.healAll();
    expect(s.actor('ana').hp).toBe(s.stats('ana').hp);
  });
});

describe('subir de nivel', () => {
  const ganar = (s: Partida) => {
    const foe = makeEnemy('slime', 3, 0, '', 0, { catalog: CATALOG });
    foe.hp = 0;
    return s.applyVictory(new Battle({ party: s.combatants(id => id), enemies: [foe], rng: seeded(2), catalog: CATALOG }), { expScale: () => 50 });
  };

  it('la victoria dice de qué nivel viene cada uno y cuánto subió cada estadística', () => {
    const s = new Partida();
    s.join('ana');
    const before = s.stats('ana'), from = s.actor('ana').level;
    const [up] = ganar(s).levelUps;
    expect(up).toMatchObject({ id: 'ana', from, level: s.actor('ana').level, stats: s.stats('ana') });
    expect(up.level).toBeGreaterThan(from);
    expect(up.gains!.hp).toBe(s.stats('ana').hp - before.hp);
    expect(Object.values(up.gains!)).not.toContain(0);
  });

  it('lo aprendido queda como nuevo hasta que se ve, también al guardar y cargar', () => {
    const s = new Partida();
    s.join('ana');
    const learned = Object.values(ganar(s).levelUps).flatMap(l => l.learned);
    expect(learned.length).toBeGreaterThan(0);
    expect(s.isFresh('ana', learned[0])).toBe(true);
    const copy = new Partida();
    copy.readParty({ party: ['ana'] });
    copy.readActors(JSON.parse(JSON.stringify(s.actors)));
    expect(copy.actors).toEqual(s.actors);
    copy.seeSkills('ana');
    expect(copy.isFresh('ana', learned[0])).toBe(false);
    expect('fresh' in copy.actor('ana')).toBe(false);
    // Algo que no sabe, o que no es una lista, no entra.
    copy.readActors({ ana: { level: 1, exp: 0, fresh: ['inventada', 3] } });
    expect('fresh' in copy.actor('ana')).toBe(false);
  });
});

describe('progreso guardado de los integrantes', () => {
  const leer = (actors: unknown, party = ['ana']) => {
    const s = new Partida();
    s.readParty({ party });
    s.readActors(actors);
    return s;
  };

  it('lee lo que guarda y lo vuelve a leer igual', () => {
    const s = new Partida();
    s.join('ana'); s.join('caro');
    s.addItem('espada', 1); s.addItem('baston', 1);
    s.equip('ana', 'weapon', 'espada'); s.equip('caro', 'weapon', 'baston');
    s.actor('ana').exp = 7; s.actor('caro').hp = 3;
    const copia = leer(JSON.parse(JSON.stringify(s.actors)), ['ana', 'caro']);
    expect(copia.actors).toEqual(s.actors);
  });

  it('descarta integrantes que no existen, claves peligrosas y valores de otro tipo', () => {
    const s = leer(JSON.parse(`{
      "ana": {"__proto__": {"hp": 9999, "inyectado": true}, "level": "alto", "exp": -3, "hp": "x", "mp": 1e9, "weapon": "no_existe", "armor": "espada"},
      "nadie": {"level": 3}, "constructor": {"level": 2}, "toString": {"level": 2}, "beto": "roto"
    }`));
    expect(Object.keys(s.actors)).toEqual(['ana']);
    const ana = s.actors.ana as Record<string, unknown>;
    expect(Object.getPrototypeOf(ana)).toBe(Object.prototype);
    expect(ana.inyectado).toBeUndefined();
    const max = s.stats('ana');
    expect(ana).toEqual({ level: 1, exp: 0, hp: max.hp, mp: max.mp });
  });

  it('nivel, experiencia, vida y magia dentro de lo posible; equipo solo si se lo puede poner', () => {
    const s = leer({
      ana: { level: 99.6, exp: 50, hp: -4, mp: 3.7, weapon: 'baston', armor: 'manto' },
      caro: { level: 2.4, exp: 4.9, hp: 1e9, mp: 0, weapon: 'baston' },
    }, ['ana', 'caro']);
    expect(s.actors.ana).toEqual({ level: 10, exp: 0, hp: 0, mp: 4, armor: 'manto' });
    expect(s.actors.caro).toMatchObject({ level: 2, exp: 4, hp: s.stats('caro').hp, mp: 0, weapon: 'baston' });
  });

  it('un objeto que el juego no conoce no rompe la lectura', () => {
    class Estricta extends Partida { override itemDef(id: string) { const d = ITEMS[id]; if (!d) throw new Error(id); return d; } }
    const s = new Estricta();
    s.readActors({ ana: { level: 2, exp: 0, hp: 5, mp: 5, weapon: 'no_existe' } });
    expect(s.actors.ana).toEqual({ level: 2, exp: 0, hp: 5, mp: 5 });
    s.addItem('no_existe', 1); s.addItem('espada', 1);
    expect(s.equippable('ana', 'weapon')).toEqual(['espada']);
  });

  it('un integrante llamado como algo heredado no existe', () => {
    const s = new Partida();
    s.readParty({ party: ['constructor', 'toString', 'ana'] }, () => true);
    expect(s.party).toEqual(['ana']);
    expect(() => s.actor('constructor')).toThrow('Integrante desconocido');
  });
});
