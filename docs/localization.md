# Localization

The engine ships its texts in Spanish and English. There are three groups, because they live in different layers:

| What | Where | In English |
| --- | --- | --- |
| Interface: menus, slots, options, shop, cards, the title and debug menus, the splash seal, the battle scene, element names, key names in texts | `uiText` (`tenfold-engine/text/locale`) | `setLocale('en')` |
| Battle messages (fleeing, stealing, getting up…) and status effects | `rules.text` and the catalog's `statuses` (`tenfold-engine/battle/rules`) | `EN_TEXT`, `EN_STATUSES` |
| Menu-driven battles | `menuBattleIO(kit, { text, describe })` (`tenfold-engine/ui/battle`) | `MENU_BATTLE_TEXT_EN`, `describeEventEn` |

Battle texts aren't in `uiText` because battles don't depend on the interface: they run in Node, in simulators and
bots.

```ts
import { setLocale } from 'tenfold-engine/text/locale';
import { EN_STATUSES, EN_TEXT } from 'tenfold-engine/battle/rules';

setLocale('en');
setBattleCatalog({ ...catalog, rules: { text: EN_TEXT }, statuses: EN_STATUSES });
```

## Changing some texts

`setLocale(base, changes)` starts from a table (`'es'`, `'en'` or a full one of your own, of type `UiText`) and applies
the changes on top. Groups (`options`, `slots`, `battle`…) are merged key by key, so only what changes is needed:

```ts
setLocale('en', {
  gold: 'Coins',
  goldAmount: n => `Coins: ${n}`,
  battle: { missing: n => `${n} left to discover.` },
  elements: { dark: 'Shadow', water: 'Water' },   // the rest stay as they were
});
```

Call it once at startup, before creating the scenes. `uiText` is a single object the menus read each time they open,
so switching language with the game running affects what opens next.

Your game's own texts (dialogue, item names) don't go through here: they are your data.
