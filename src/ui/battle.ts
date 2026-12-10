// Interfaz de combate con menús, para empezar a jugar sin dibujar una escena de combate: un panel con el equipo y los
// enemigos, comandos (atacar, habilidades, objetos, defender, huir) y lo que pasa contado en cuadros de diálogo. Se usa
// con `runBattle(combate, menuBattleIO(kit))`. Un juego con su propia escena de combate implementa `BattleIO` a su modo.
import type Phaser from 'phaser';
import { statusName, type Action, type BattleIO, type BEvent, type BuffStat, type Battle, type Combatant } from '../battle/battle';
import type { TargetKind } from '../battle/types';
import type { UiKit } from './kit';

export interface MenuBattleText {
  attack: string; skills: string; items: string; guard: string; escape: string;
  life: string; magic: string;
  /** Una estadística mejorada o empeorada. */
  stat: Record<BuffStat, string>;
}

export const MENU_BATTLE_TEXT: Readonly<MenuBattleText> = {
  attack: 'Atacar', skills: 'Habilidades', items: 'Objetos', guard: 'Defender', escape: 'Huir',
  life: 'Vida', magic: 'Magia',
  stat: { atk: 'Ataque', def: 'Defensa', mag: 'Poder mágico', res: 'Resistencia', agi: 'Agilidad' },
};

/** Los textos del combate por menús en inglés (con `describe: describeEventEn`). */
export const MENU_BATTLE_TEXT_EN: Readonly<MenuBattleText> = {
  attack: 'Attack', skills: 'Skills', items: 'Items', guard: 'Guard', escape: 'Flee',
  life: 'HP', magic: 'MP',
  stat: { atk: 'Attack', def: 'Defense', mag: 'Magic', res: 'Resistance', agi: 'Agility' },
};

export interface MenuBattleOptions {
  text?: Partial<MenuBattleText>;
  /** Línea que cuenta un evento del combate (null: no se cuenta). Por defecto, `describeEvent`. */
  describe?: (e: BEvent, b: Battle, text: MenuBattleText) => string | null;
}

/** Cómo se cuenta cada evento por defecto (en español). */
export function describeEvent(e: BEvent, b: Battle, t: MenuBattleText = MENU_BATTLE_TEXT): string | null {
  switch (e.t) {
    case 'use': return `${e.who.name}: ${e.name}.`;
    case 'dmg': return `${e.target.name} recibe ${e.n} de daño.${e.crit ? ' ¡Crítico!' : ''}${e.weak ? ' ¡Es su debilidad!' : ''}`;
    case 'heal': return `${e.target.name} recupera ${e.n} de ${t.life}.`;
    case 'status': return e.on ? `${e.target.name}: ${statusName(e.id, b.catalog)}.` : `${e.target.name} se recupera de ${statusName(e.id, b.catalog)}.`;
    case 'buff': return `${t.stat[e.stat]} de ${e.target.name} ${e.up ? 'sube' : 'baja'}.`;
    case 'ko': return `${e.target.name} cae.`;
    case 'revive': return `${e.target.name} vuelve a levantarse.`;
    case 'guard': return `${e.who.name} se defiende.`;
    case 'break': return `¡${e.target.name} queda sin guardia!`;
    case 'charge': return `${e.who.name} prepara ${e.name}.`;
    case 'cancel': return `${e.who.name} pierde lo que preparaba.`;
    case 'phase': return e.text;
    case 'summon': return `${e.who.name} llama refuerzos.`;
    case 'swap': return `${e.in.name} entra en lugar de ${e.out.name}.`;
    case 'msg': return e.text;
    default: return null;
  }
}

/** Cómo se cuenta cada evento en inglés. */
export function describeEventEn(e: BEvent, b: Battle, t: MenuBattleText = MENU_BATTLE_TEXT_EN): string | null {
  switch (e.t) {
    case 'use': return `${e.who.name}: ${e.name}.`;
    case 'dmg': return `${e.target.name} takes ${e.n} damage.${e.crit ? ' Critical!' : ''}${e.weak ? ' A weak point!' : ''}`;
    case 'heal': return `${e.target.name} recovers ${e.n} ${t.life}.`;
    case 'status': return e.on ? `${e.target.name}: ${statusName(e.id, b.catalog)}.` : `${e.target.name} recovers from ${statusName(e.id, b.catalog)}.`;
    case 'buff': return `${e.target.name}'s ${t.stat[e.stat]} ${e.up ? 'rises' : 'falls'}.`;
    case 'ko': return `${e.target.name} falls.`;
    case 'revive': return `${e.target.name} gets back up.`;
    case 'guard': return `${e.who.name} guards.`;
    case 'break': return `${e.target.name} is off guard!`;
    case 'charge': return `${e.who.name} prepares ${e.name}.`;
    case 'cancel': return `${e.who.name} loses what it was preparing.`;
    case 'phase': return e.text;
    case 'summon': return `${e.who.name} calls for help.`;
    case 'swap': return `${e.in.name} takes ${e.out.name}'s place.`;
    case 'msg': return e.text;
    default: return null;
  }
}

/** Una interfaz de combate con menús sobre un `UiKit`. `close()` quita el panel al terminar. */
export function menuBattleIO(kit: UiKit, opts: MenuBattleOptions = {}): BattleIO & { close(): void } {
  const t: MenuBattleText = { ...MENU_BATTLE_TEXT, ...opts.text, stat: { ...MENU_BATTLE_TEXT.stat, ...opts.text?.stat } };
  const describe = opts.describe ?? describeEvent;
  const { width: W, height: H } = kit, L = kit.theme.lineH;
  const panelH = 4 * L + 32, panelY = H - 24 - panelH;
  let panel: Phaser.GameObjects.Container | null = null;
  let lastCommand = 0;

  const row = (c: Combatant) => `${c.name}  ${t.life} ${Math.max(0, c.hp)}/${c.stats.hp}` + (c.side === 'party' ? `  ${t.magic} ${c.mp}/${c.stats.mp}` : '');
  function drawStatus(b: Battle) {
    panel?.destroy();
    panel = kit.panel(40, panelY, W - 80, panelH);
    const half = (W - 80) / 2;
    b.party.slice(0, 4).forEach((c, i) => panel!.add(kit.label(row(c), c.hp > 0 ? kit.theme.colors.text : kit.theme.colors.dim, 20).setPosition(24, 16 + i * L)));
    b.enemies.filter(e => e.hp > 0).slice(0, 4).forEach((c, i) => panel!.add(kit.label(row(c), kit.theme.colors.accent, 20).setPosition(half + 24, 16 + i * L)));
  }

  /** Lista sobre el panel; -1 si se canceló. */
  const menu = (options: string[], dim: boolean[] = [], initial = 0, allowCancel = true) =>
    kit.list(options, { x: 40, bottom: panelY - 8, width: Math.max(260, ...options.map(o => kit.measure(o) + 96)), allowCancel, dim, initial });

  /** Elige un objetivo según el tipo; undefined si no hace falta elegir, null si se canceló. */
  async function target(actor: Combatant, b: Battle, kind: TargetKind): Promise<Combatant | undefined | null> {
    let options: Combatant[];
    if (kind === 'enemy') options = b.living('enemy');
    else if (kind === 'ally') options = b.living('party');
    else if (kind === 'fallen') options = b.party.filter(c => c.hp <= 0);
    else return undefined;
    if (!options.length) return null;
    const i = await menu(options.map(c => c.name));
    return i < 0 ? null : options[i];
  }

  return {
    async show(events, b) {
      drawStatus(b);
      const lines = events.map(e => describe(e, b, t)).filter((l): l is string => !!l);
      if (lines.length) await kit.say({ text: lines.join('<br>'), pos: 'top' });
      drawStatus(b);
    },
    async choose(actor, b): Promise<Action> {
      drawStatus(b);
      const skills = b.catalog.skills;
      for (;;) {
        const commands = [t.attack, t.skills, t.items, t.guard, ...(b.canEscape ? [t.escape] : [])];
        const c = await menu(commands.map((x, i) => (i === 0 ? `${actor.name}: ${x}` : x)), [], lastCommand, false);
        lastCommand = c;
        if (c === 0) {
          const tg = await target(actor, b, skills.attack.target);
          if (tg !== null) return { kind: 'skill', skill: 'attack', target: tg };
        } else if (c === 1) {
          const own = actor.skills.filter(id => id !== 'attack' && skills[id]);
          if (!own.length) continue;
          const i = await menu(own.map(id => `${skills[id].name}${skills[id].mp ? `  ${skills[id].mp} ${t.magic}` : ''}`), own.map(id => !b.canUse(actor, skills[id])));
          if (i < 0 || !b.canUse(actor, skills[own[i]])) continue;
          const tg = await target(actor, b, skills[own[i]].target);
          if (tg !== null) return { kind: 'skill', skill: own[i], target: tg };
        } else if (c === 2) {
          const bag = Object.entries(b.items).filter(([id, n]) => n > 0 && b.catalog.item(id)?.kind === 'item');
          if (!bag.length) continue;
          const i = await menu(bag.map(([id, n]) => `${b.catalog.item(id).name}  x${n}`));
          if (i < 0) continue;
          const def = b.catalog.item(bag[i][0]);
          const tg = await target(actor, b, def.target ?? 'ally');
          if (tg !== null) return { kind: 'item', item: def.id, target: tg };
        } else if (c === 3) return { kind: 'guard' };
        else return { kind: 'escape' };
      }
    },
    close() { panel?.destroy(); panel = null; },
  };
}
