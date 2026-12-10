# Game systems

Pieces without Phaser built on top of battles: they run in the game, in tests and in simulators.

## Bestiary

`createBestiary` (`tenfold-engine/battle/bestiary`) keeps track of enemies: how many times each one was seen and defeated,
on which maps, the highest level and HP it appeared with, and which weaknesses and resistances were discovered.

```ts
import { createBestiary } from 'tenfold-engine/battle/bestiary';

const book = createBestiary({ exclude: ['test_dummy'], troops: TROOPS });

// After each battle (won or not):
book.record(save, battle, save.map, result === 'win');

const { seen, complete, total, pct } = book.completion(save);
const known = book.knowledge(save, ENEMIES.slime);   // null if it was never seen
```

- The save keeps two fields (`BestiaryState`): `foes` (the record of each one) and `bestiary` (the discovered
  elements, which is the battle's `known`: pass it when building each `Battle`).
- An enemy's progress weighs 40 % seeing it, 30 % defeating it and 30 % discovering its elements (`weights` changes
  that).
- Bosses and enemies that are in no troop of `troops` are fought only once (`onceOnly`). Defeating them completes
  them, including their reinforcements that never got to appear: otherwise the bestiary couldn't be completed.
- `whereFoesAppear(battles)` says on which maps each one appears, and `complete(save, where, zoneLevel)` fills it all
  in (for a debug menu). `shownLevel` converts the level to the scale the player sees.
- To show it, `bestiaryView` (see [Menus](menus.md)).

## Automatic player

`autoAction(member, battle, options)` (`tenfold-engine/battle/auto`) picks a reasonable action:

- revives a fallen ally;
- heals the group if several are hurt, or one member who is low;
- guards against a charged attack if weak;
- buffs at the start of a boss fight;
- otherwise hits with the most damaging skill (counting weaknesses, resistances and shield) whoever is charging an
  attack, whoever is broken, or the weakest.

It serves to simulate thousands of battles and measure balance, for an "auto" button, and for members the computer
controls.

```ts
const io: BattleIO = { choose: async (actor, b) => autoAction(actor, b, { revive: ['feather'], heal: ['max_potion', 'potion'] }), show: async () => {} };
```

`heal` and `revive` are the items it may spend, in order of preference; `avoid(item, target)` rules out one that
shouldn't be used on someone. `healAt`, `groupAt` and `groupCount` change when it heals.

## Back-to-back battles

`runGauntlet(battles, order, io, options)` (`tenfold-engine/battle/gauntlet`) plays a series of battles with the same party,
like a colosseum or a tower: four fight and the rest wait on the bench. A fallen member nobody revives leaves and the
next one on the bench comes in; you lose when nobody is left.

```ts
const r = await runGauntlet(SERIES, [...save.party, ...save.reserve], {
  build: (f, active, bench) => new Battle({ party: build(active), enemies: troop(f.troop), bench: build(bench), rng }),
  fight: (b, n, total) => fight(b, `${n + 1}/${total}`),
  sync: b => save.syncFrom(b),
  heal: () => save.healAll(),
  before: async (f, n) => { if (f.boss) await say('The champion arrives!'); },
}, { noRest: ['champion'] });
// r: { won, reached, out }
```

- The party only heals at the start and after each boss (`boss: true`), except those in `noRest`. `rested` is called
  after that heal.
- Whoever ends a battle on the ground starts the next one fallen: if nobody revives them, they leave like any fallen
  member.
- `before` may return something to do if the battle is won (a farewell dialogue, for example), which already sees the
  order without those who left.
