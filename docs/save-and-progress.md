# Save, progression and slots

## Party state

`PartyState` (`tenfold-engine/rpg/state`) already implements `EventState`. It has:

- switches, variables, gold and items;
- the active party and the reserve (`maxActive`, 4 by default), with `join`, `leave` and `swap`;
- `check`, with every engine condition.

`partyJSON()` returns what gets saved, and `readParty(data, exists)` reads it back validated.

Switches, variables, self switches and items are read by own keys only: a switch called `constructor` that nobody set
is off, not what every object inherits (`checkCond`, `varValue` and `count` work that way).

## Progression

`RpgState` adds each party member's progression. Your class supplies three things:

- the curve (`progression`);
- a party member's data (`actorDef`);
- an item's data (`itemDef`).

In return you get `stats`, `combatants`, `syncFrom`, `applyVictory`, `healAll`, `canEquip`, `equippable`, `equip` and
`readActors`. `onJoin` is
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

When someone levels up, `applyVictory` returns it in `levelUps`: the level before and after (`from`, `level`), the new
stats (`stats`), what each one gained (`gains`) and the skills learned. Those skills stay marked as new in the save
until you show them: `isFresh(id, skill)` tells whether one is, and `seeSkills(id)` clears the member's marks. The
[member's sheet](menus.md) uses both.

## Save slots

`createSaveSlots({ prefix, slots, autoSlot? })` (`tenfold-engine/save/slots`) stores each slot in `localStorage` (or the
`storage` you pass) as `{ savedAt, data }`. It provides:

- `read`, `write`, `remove`, `latest` and `any`;
- `autosaveAtRisk`: the autosave has progress that isn't in any other slot.

What it reads stays cached until it changes.

`dirtyTracker(() => text)` tells whether the save changed since it was saved or loaded, for example before returning
to the title. Call `mark()` when saving and `clean()` to ask.

## Validating what you read

A save in `localStorage` can be damaged, from another version or edited by hand. Read every field as untrusted:

- `readParty(data, exists)` reads what `PartyState` saves.
- `readActors(data)` reads each party member's progress (`actors`): only members `actorDef` knows; a whole level from 1
  to `maxLevel`; finite experience, zero or more; in each equipment slot, an item that member can wear (`canEquip`);
  HP and MP from 0 to the maximum with that equipment (full when missing). Anything else is dropped. Read any extra
  field your game keeps per member yourself.
- `tenfold-engine/save/sanitize` provides the pieces for the rest: `isRecord`, `finite`, `count`, `int`, `str`,
  `oneOf`, `record`, `numList`, `own` (an own key's value, never an inherited one), `safeKey` and `UNSAFE_KEYS` (keys
  that are never copied: `__proto__`, `prototype` and everything a plain object inherits, such as `constructor`,
  `hasOwnProperty` or `toString`).

Never `Object.assign` a saved object onto yours: a `"__proto__"` key in the JSON would replace its prototype. Copy
field by field, as the example's `Save.fromJSON` does:

```ts
static fromJSON(d: unknown): Save {
  const p = new Save(), r = isRecord(d) ? d : {};
  p.readParty(r, id => !!own(ACTORS, id));
  p.readActors(r.actors);
  const map = typeof r.map === 'number' ? own(MAPS, String(r.map)) : undefined;
  if (map) Object.assign(p, { map: r.map, x: int(r.x, 0, map.meta.width - 1, 0), y: int(r.y, 0, map.meta.height - 1, 0) });
  p.foes = record(r.foes, isFoeLog, f => ({ ...f, maps: [...f.maps] }));
  return p;
}
```

A slot's `savedAt` that isn't a finite number reads as 0 (the oldest).

For the title menu and the "save before leaving?" question, see [Title, splash and surroundings](title-splash-ambient.md).
For the save and load menus, see [Menus](menus.md).
