// Jugador automático: elige la acción de un integrante del equipo como lo haría alguien que ya conoce el juego. Revive
// a los caídos, cura cuando hace falta, se defiende de un ataque cargado si está débil, se mejora al empezar contra un
// jefe y, si no, usa la habilidad de daño que más rinde contra el objetivo (quien carga, el roto o el más débil), con
// las debilidades a la vista. Sirve para simular el balance, para el combate automático y para las pruebas.
import type { Action, Battle, Combatant } from './battle';
import type { SkillDef } from './types';

export interface AutoOptions {
  /** Objetos que reviven, en orden de preferencia. */
  revive?: readonly string[];
  /** Objetos que curan a uno, del más fuerte al más débil. */
  heal?: readonly string[];
  /** Un objeto que no conviene usar sobre alguien (por ejemplo, uno que no le hace efecto). */
  avoid?: (item: string, target: Combatant) => boolean;
  /** Bajo qué fracción de vida se cura a uno (0,4) y a cuántos bajo `groupAt` (0,55) se cura en grupo (2). */
  healAt?: number;
  groupAt?: number;
  groupCount?: number;
}

export function autoAction(actor: Combatant, b: Battle, o: AutoOptions = {}): Action {
  const skills = b.catalog.skills;
  const usable = actor.skills.map(s => skills[s]).filter(s => s && b.canUse(actor, s) && !s.itemCost);
  const allies = b.living('party'), foes = b.living('enemy');
  const hurt = [...allies].sort((x, y) => x.hp / x.stats.hp - y.hp / y.stats.hp)[0];
  const fallen = b.party.find(c => c.hp <= 0);
  const has = (pred: (fx: SkillDef['effects'][number]) => boolean, target?: string) =>
    usable.filter(s => (!target || s.target === target) && s.effects.some(pred));

  if (fallen) {
    const rev = has(fx => fx.e === 'revive')[0];
    if (rev) return { kind: 'skill', skill: rev.id, target: fallen };
    const item = (o.revive ?? []).find(id => b.items[id] > 0);
    if (item) return { kind: 'item', item, target: fallen };
  }
  const lowCount = allies.filter(c => c.hp / c.stats.hp < (o.groupAt ?? 0.55)).length;
  if (lowCount >= (o.groupCount ?? 2)) {
    const group = has(fx => fx.e === 'heal', 'allies')[0];
    if (group) return { kind: 'skill', skill: group.id };
  }
  if (hurt.hp / hurt.stats.hp < (o.healAt ?? 0.4)) {
    const single = has(fx => fx.e === 'heal', 'ally')[0] ?? (hurt === actor ? has(fx => fx.e === 'heal', 'self')[0] : undefined);
    if (single) return { kind: 'skill', skill: single.id, target: hurt };
    for (const item of o.heal ?? []) if (b.items[item] > 0 && !o.avoid?.(item, hurt)) return { kind: 'item', item, target: hurt };
  }
  const boss = foes.some(f => f.enemy?.boss);
  const charger = foes.find(f => f.charging);
  // Un ataque cargado viene: quien está débil se defiende.
  if (charger && actor.hp / actor.stats.hp < 0.6) return { kind: 'guard' };
  // Contra jefes, mejoras al principio; después, la habilidad de daño más fuerte que se pueda pagar.
  if (boss && b.round <= 1) {
    const buff = usable.find(s => (s.target === 'allies' || s.target === 'self') && s.effects.some(fx => fx.e === 'buff' && fx.mult > 1));
    if (buff) return { kind: 'skill', skill: buff.id };
  }
  // Objetivo: quien carga un ataque, después el roto (recibe más daño), después el más débil.
  const focus = charger ?? foes.find(f => b.isBroken(f)) ?? [...foes].sort((x, y) => x.hp - y.hp)[0];
  const elOf = (s: SkillDef) => {
    const d = s.effects.find(fx => fx.e === 'dmg');
    return d && d.e === 'dmg' ? d.element ?? (d.stat === 'atk' ? actor.attackElement : undefined) ?? 'phys' : undefined;
  };
  const score = (s: SkillDef) => {
    let total = 0;
    for (const fx of s.effects) if (fx.e === 'dmg') total += fx.power * (fx.hits ?? 1) * (s.target === 'enemies' && !fx.random ? foes.length : 1);
    const el = elOf(s);
    if (el && focus.weak?.includes(el)) total *= 1.6;
    if (el && focus.resist?.includes(el)) total *= 0.4;
    if (s.breaks && !b.isBroken(focus)) total *= 1.2;
    return total;
  };
  const dmg = usable.filter(s => score(s) > 0 && s.id !== 'attack').sort((x, y) => score(y) - score(x));
  // No gasta magia en enemigos comunes casi muertos.
  const worthIt = boss || foes.length > 1 || focus.hp > focus.stats.hp * 0.35;
  const best = dmg.find(s => boss || s.mp <= actor.mp * 0.5 || actor.mp >= actor.stats.mp * 0.5);
  const attackScore = score(skills.attack);
  if (best && worthIt && score(best) > attackScore * 1.05) return { kind: 'skill', skill: best.id, target: focus };
  // Sin magia que valga la pena, un arrojadizo a la debilidad de un jefe.
  if (boss && !b.isBroken(focus)) {
    const throwable = Object.keys(b.items).find(id => {
      const d = b.catalog.item(id).effects?.find(fx => fx.e === 'dmg');
      return d && d.e === 'dmg' && d.element && focus.weak?.includes(d.element);
    });
    if (throwable) return { kind: 'item', item: throwable, target: focus };
  }
  return { kind: 'skill', skill: 'attack', target: focus };
}
