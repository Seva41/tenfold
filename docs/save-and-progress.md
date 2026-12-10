# Save, progression and slots

## Party state

`PartyState` (`tenfold-engine/rpg/state`) already implements `EventState`. It has:

- switches, variables, gold and items;
- the active party and the reserve (`maxActive`, 4 by default), with `join`, `leave` and `swap`;
- `check`, with every engine condition.

`partyJSON()` returns what gets saved, and `readParty(data, exists)` reads it back validated.

## Progression

`RpgState` adds each party member's progression. Your class supplies three things:

- the curve (`progression`);
- a party member's data (`actorDef`);
- an item's data (`itemDef`).

In return you get `stats`, `combatants`, `syncFrom`, `applyVictory`, `healAll`, `equippable` and `equip`. `onJoin` is
called when someone new joins, for example to give them starting equipment.

`createProgression` (`tenfold-engine/rpg/progress`) builds the curve:

- required: `maxLevel`, `expToNext(level)` and `bonus(item)`;
- optional: `statsAt`, `learnLevel`, `combatLevel` and the equipment slots (`slots`).

```ts
import { RpgState } from 'tenfold-engine/rpg/state';
import { createProgression } from 'tenfold-engine/rpg/progress';

const curve = createProgression({ maxLevel: 50, expToNext: n => 20 * n * n, bonus: id => items[id]?.bonus });

class Save extends RpgState {
  get progression() { return curve; }
  actorDef(id: string) { return actors[id]; }
  itemDef(id: string) { return items[id]; }
}

const save = new Save();
save.join('hero');
const battle = new Battle({ party: save.combatants(id => actors[id].name), enemies, rng: seeded(7) });
if (await runBattle(battle, io) === 'win') save.applyVictory(battle); // HP, experience, gold and loot
```

## Save slots

`createSaveSlots({ prefix, slots, autoSlot? })` (`tenfold-engine/save/slots`) stores each slot in `localStorage` (or the
`storage` you pass) as `{ savedAt, data }`. It provides:

- `read`, `write`, `remove`, `latest` and `any`;
- `autosaveAtRisk`: the autosave has progress that isn't in any other slot.

What it reads stays cached until it changes.

`dirtyTracker(() => text)` tells whether the save changed since it was saved or loaded, for example before returning
to the title. Call `mark()` when saving and `clean()` to ask.

## Validating what you read

`tenfold-engine/save/sanitize` provides the pieces to validate what is read: `isRecord`, `finite`, `int`, `str`, `oneOf`,
`record`, `numList` and `UNSAFE_KEYS` (keys that are never copied, such as `__proto__`).

For the title menu and the "save before leaving?" question, see [Title, splash and surroundings](title-splash-ambient.md).
For the save and load menus, see [Menus](menus.md).
