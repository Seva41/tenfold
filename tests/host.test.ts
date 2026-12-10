// El Host armado con las escenas base y la interfaz de combate por menús (lo que no necesita Phaser).
import { describe, expect, it, vi } from 'vitest';
import { Battle, makeEnemy, seeded } from '../src/battle/battle';
import { run } from '../src/events/interp';
import { createHost } from '../src/scenes/host';
import { describeEvent, MENU_BATTLE_TEXT } from '../src/ui/battle';
import { CATALOG, hero } from './fixtures/catalog';

/** Una interfaz y un mapa falsos que anotan lo que se les pide. */
function parts(withMap = true) {
  const log: string[] = [];
  const ui = {
    say: async (o: { text: string; who?: string; face?: unknown }) => { log.push(`say:${o.who ?? ''}:${o.text}:${o.face ? 'cara' : ''}`); },
    choice: async (o: string[]) => { log.push(`choice:${o.join('|')}`); return 1; },
    wait: async (ms: number) => { log.push(`wait:${ms}`); },
  };
  const map = {
    transferTo: async (m: number, x: number, y: number) => { log.push(`transfer:${m},${x},${y}`); },
    eraseEvent: (id: number) => { log.push(`erase:${id}`); },
    refreshEvents: () => { log.push('refresh'); },
  };
  return { log, ui: () => ui as never, map: () => (withMap ? map : null) as never };
}

describe('createHost', () => {
  it('lleva diálogos y elecciones a la interfaz, y transferir y borrar al mapa', async () => {
    const p = parts();
    const h = createHost({ ...p, face: () => ({}) as never });
    await h.say({ t: 'say', text: 'hola', who: 'Ana', face: 'ana' });
    expect(await h.choice(['sí', 'no'], 1)).toBe(1);
    await h.transfer(2, 3, 4, 'up');
    h.erase(7);
    await h.wait(60);
    h.refresh();
    expect(p.log).toEqual(['say:Ana:hola:cara', 'choice:sí|no', 'transfer:2,3,4', 'erase:7', 'wait:1000', 'refresh']);
  });

  it('sin mapa no falla, y lo que el juego no da no hace nada', async () => {
    const p = parts(false);
    const h = createHost(p);
    await h.transfer(1, 0, 0);
    await h.shop([]);
    await h.save();
    h.healAll();
    h.refresh();
    expect(p.log).toEqual([]);
  });

  it('sin combate propio, cada combate se gana (y avisa)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await createHost(parts()).battle('slimes', true, false)).toBe('win');
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
    expect(await createHost({ ...parts(), battle: async () => 'escape' }).battle('x', true, false)).toBe('escape');
  });

  it('el comando de combate sigue la rama de su resultado', async () => {
    for (const result of ['win', 'lose', 'escape'] as const) {
      const p = parts();
      const h = createHost({ ...p, battle: async () => result });
      const state = { flags: {} as Record<string, boolean>, vars: {}, self: {}, gold: 0, items: {}, check: () => true, addGold() {}, addItem() {}, join() {}, leave() {} };
      await run([
        { t: 'battle', troop: 'jefe', canEscape: true, canLose: true,
          win: [{ t: 'say', text: 'ganaste' }], lose: [{ t: 'say', text: 'perdiste' }], escape: [{ t: 'say', text: 'huiste' }] },
        { t: 'say', text: 'después' },
      ], { state, host: h, map: 1, event: 1 });
      expect(p.log.map(l => l.split(':')[2])).toEqual([{ win: 'ganaste', lose: 'perdiste', escape: 'huiste' }[result], 'después']);
    }
  });
});

describe('describeEvent', () => {
  const b = new Battle({ party: [hero()], enemies: [makeEnemy('slime', 3, 0, '', 0, { catalog: CATALOG })], rng: seeded(1), catalog: CATALOG });
  const [ana] = b.party, [slime] = b.enemies;
  it('cuenta lo que pasa en una línea', () => {
    expect(describeEvent({ t: 'dmg', target: slime, n: 12, crit: true, weak: true } as never, b)).toBe('slime recibe 12 de daño. ¡Crítico! ¡Es su debilidad!');
    expect(describeEvent({ t: 'heal', target: ana, n: 30 } as never, b)).toBe('Héroe recupera 30 de Vida.');
    expect(describeEvent({ t: 'buff', target: slime, stat: 'def', up: false } as never, b)).toBe(`${MENU_BATTLE_TEXT.stat.def} de slime baja.`);
    expect(describeEvent({ t: 'status', target: ana, id: 'poison', on: true } as never, b)).toMatch(/^Héroe: .+\.$/);
  });
  it('los textos se cambian por otros', () => {
    expect(describeEvent({ t: 'heal', target: ana, n: 5 } as never, b, { ...MENU_BATTLE_TEXT, life: 'HP' })).toBe('Héroe recupera 5 de HP.');
  });
});
