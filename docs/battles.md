# Battles

- `setBattleCatalog({ enemies, skills, item, enemyStats, enemyExp, enemyGold, statuses?, rules? })` sets the default
  catalog, once, before the first battle. `skills` must include `attack`, the basic attack. A battle can also carry its
  own catalog (`catalog`), for example in tests.
- `new Battle({ party, enemies, rng, items?, canEscape?, known?, bench?, sizeFactor?, zoneLevel?, catalog?, rules? })`
  builds a battle (it also accepts the older positional form). Your game builds party members as `Combatant`s;
  enemies come from `makeEnemy(id, zoneLevel, index, label?, minLevel?)`.
- `runBattle(battle, io)` plays it to the end. `io.choose` asks for a party member's action, `io.show` receives the
  events (`BEvent`) to draw them, and `io.round` and `io.turn` (optional) report each round and each turn.
- With a `bench` (a list of replacements), fallen members don't get back up on their own: they leave and the first one
  on the bench steps in.
- `known` is the bestiary. It is modified in place, so you can store it with the save.

**Rules.** Every balance number and every text the battle writes is in `DEFAULT_RULES` (`tenfold-engine/battle/rules`), for
example:

- enemy damage, criticals and weakness;
- magic recovered (`mpGuardDecay` makes guarding restore less each time in a battle; `battle.guardMp(c)` tells how
  much it would give now) and rounds until a fallen ally gets up;
- steal and escape chances;
- buff layers and shield by rank.

Change any of them in the catalog (`rules`, for every battle) or in one battle (`rules`, just that one); whatever you
don't change stays the same. `battle.rules` and `battleRules()` return the rules in effect. The damage formula
(`damageBase`) and the default shield (`shieldOf`) are rules too.

```ts
setBattleCatalog({ ...data, rules: { critChance: 0.1, enemyDamage: 0.8, text: { escapeFailed: 'Cannot escape!' } } });
```

**Your own elements and status effects.** The built-in elements are physical, fire, ice, bolt and dark. The built-in
statuses are poison, sleep, silence and stun. A game adds its own by extending the type registries. It describes each
new status with a `StatusDef`: skips the turn, blocks magic, damage per turn, cured by a hit, interrupts a charge, and
so on.

```ts
declare module 'tenfold-engine/battle/types' {
  interface ElementRegistry { water: true }
  interface StatusRegistry { burn: true }
}

setBattleCatalog({ ...data, statuses: { burn: { name: 'burn', dot: { pct: 0.08 } } } });
```

Use the name you import the engine by: with an npm alias (`"tenfold": "npm:tenfold-engine@…"`), it is
`declare module 'tenfold/battle/types'`.

`statusName(id)` returns a status's display name.

**Current catalog and languages.** `battleCatalog()` returns the catalog set by `setBattleCatalog`; the bestiary and
your tools use it, for example. The built-in messages and statuses are in Spanish. `EN_TEXT` and `EN_STATUSES`
(`tenfold-engine/battle/rules`) are the same in English (see [Localization](localization.md)).

To draw battles, see [Battle scene](battle-scene.md). To simulate them and keep track of enemies, see
[Game systems](systems.md).
