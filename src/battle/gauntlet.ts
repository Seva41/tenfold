// Combates seguidos (una arena, un desafío): una lista de combates que se pelean uno tras otro con el mismo equipo.
// Pelean los primeros `active` del orden y el resto espera en la banca (`Battle.bench`): un caído que nadie revive sale
// y entra el siguiente. Los que quedan en el suelo al ganar empiezan el combate siguiente caídos. Solo se cura al
// empezar, tras cada jefe (salvo los de `noRest`) y al terminar. Si caen todos, se pierde.
import type { Battle } from './battle';

export interface GauntletFight { troop: string; boss: boolean }

export interface GauntletIO {
  /** Arma el combate con los que pelean y los de la banca (ids, en orden). */
  build(fight: GauntletFight, party: string[], bench: string[]): Battle;
  /** Pelea un combate ya armado (n desde 0, de `total`). */
  fight(b: Battle, n: number, total: number): Promise<'win' | 'lose' | 'escape'>;
  /** Pasa a la partida lo que quedó del combate (vida, magia, objetos). */
  sync(b: Battle): void;
  /** Cura a todo el equipo. */
  heal(): void;
  /**
   * Antes de cada combate (un diálogo, por ejemplo). Puede devolver algo que hacer si se gana, que ve el orden ya sin
   * los que salieron.
   */
  before?(fight: GauntletFight, n: number, roster: readonly string[]): Promise<(() => Promise<void>) | void>;
  /** Tras vencer a un jefe que da respiro, con el equipo ya curado. */
  rested?(fight: GauntletFight, n: number): Promise<void>;
}

export interface GauntletOptions {
  /** Cuántos pelean a la vez (4). */
  active?: number;
  /** Jefes tras los que no se cura. */
  noRest?: readonly string[];
}

export interface GauntletResult {
  won: boolean;
  /** Combates ganados. */
  reached: number;
  /** Los que salieron, en orden. */
  out: string[];
}

export async function runGauntlet(fights: readonly GauntletFight[], roster: string[], io: GauntletIO, o: GauntletOptions = {}): Promise<GauntletResult> {
  const active = o.active ?? 4, noRest = new Set(o.noRest ?? []), out: string[] = [];
  // Los que quedaron en el suelo al ganar: empiezan el siguiente caídos y, si nadie los revive en la primera ronda,
  // salen al empezar la segunda (como un caído cualquiera, Battle.leaveRound).
  const down = new Set<string>();
  io.heal();
  for (let n = 0; n < fights.length; n++) {
    const f = fights[n];
    const onWin = await io.before?.(f, n, roster);
    const b = io.build(f, roster.slice(0, active), roster.slice(active));
    for (const c of b.party) if (down.has(c.id)) { c.hp = 0; c.koRound = 0; }
    const r = await io.fight(b, n, fights.length);
    io.sync(b);
    down.clear();
    for (const c of b.party) if (c.hp <= 0) down.add(c.id);
    for (const c of b.out) { roster.splice(roster.indexOf(c.id), 1); out.push(c.id); }
    if (r !== 'win') { io.heal(); return { won: false, reached: n, out }; }
    if (onWin) await onWin();
    if (f.boss && n < fights.length - 1 && !noRest.has(f.troop)) {
      io.heal();
      down.clear();
      await io.rested?.(f, n);
    }
  }
  io.heal();
  return { won: true, reached: fights.length, out };
}
