// Un `Host` (lo que el intérprete de eventos le pide a la parte visible del juego) armado con las escenas base: los
// diálogos y elecciones van a la interfaz, y transferir, rutas, globos, efectos y borrar eventos van al mapa. Lo que
// solo el juego sabe hacer (combates, tiendas, guardar, créditos…) se le pasa; lo que falte no hace nada.
import type Phaser from 'phaser';
import type { CustomCmd } from '../events/dsl';
import { framesToMs, type BattleResult, type Host } from '../events/interp';
import type { GridMapScene } from './map';
import type { UiScene } from './ui';

export interface HostParts {
  /** La escena de mapa activa (null fuera del mapa). */
  map: () => GridMapScene<CustomCmd, string> | null;
  /** La escena de interfaz. */
  ui: () => UiScene;
  /** Dibuja la cara de quien habla (`face` de un diálogo) en el cuadro: el centro de su espacio es (x, y). */
  face?: (key: string, scene: Phaser.Scene, x: number, y: number) => Phaser.GameObjects.GameObject;
  /** Un combate de un evento. Sin esto, cada combate se gana solo (y avisa en la consola). */
  battle?: (troop: string, canEscape: boolean, canLose: boolean) => Promise<BattleResult>;
  shop?: Host['shop'];
  nameInput?: Host['nameInput'];
  save?: Host['save'];
  credits?: Host['credits'];
  tutorial?: Host['tutorial'];
  hp?: Host['hp'];
  healAll?: Host['healAll'];
}

/** Arma el `Host` con las escenas base y lo que el juego aporte. */
export function createHost(p: HostParts): Host {
  const map = () => p.map();
  return {
    say: cmd => {
      const ui = p.ui(), key = cmd.face;
      return ui.say({
        text: cmd.text, who: cmd.who, pos: cmd.pos, dim: cmd.dim, hold: cmd.hold,
        face: key && p.face ? (x, y) => p.face!(key, ui, x, y) : undefined,
      });
    },
    choice: (options, cancel) => p.ui().choice(options, cancel),
    transfer: async (m, x, y, dir) => { await map()?.transferTo(m, x, y, dir); },
    route: async (target, steps, wait, eventId) => { await map()?.route(target, steps, wait, eventId); },
    balloon: async (target, id, eventId) => { await map()?.balloon(target, id, eventId); },
    wait: frames => p.ui().wait(framesToMs(frames)),
    effect: async cmd => { await map()?.effect(cmd); },
    erase: eventId => map()?.eraseEvent(eventId),
    battle: async (troop, canEscape, canLose) => {
      if (p.battle) return p.battle(troop, canEscape, canLose);
      console.warn(`Combate «${troop}» sin escena de combate: se da por ganado.`);
      return 'win';
    },
    shop: async goods => { await p.shop?.(goods); },
    nameInput: async (actor, max) => { await p.nameInput?.(actor, max); },
    save: async () => { await p.save?.(); },
    credits: async () => { await p.credits?.(); },
    tutorial: async id => { await p.tutorial?.(id); },
    hp: (n, allowDeath) => p.hp?.(n, allowDeath),
    healAll: () => p.healAll?.(),
    refresh: () => map()?.refreshEvents(),
  };
}
