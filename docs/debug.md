# Debug menu

`debugMenu(kit, entries, options)` (`tenfold-engine/ui/menus/debug`) is a list of entries your game builds (travel, jump to a
point in the story, give items, flip switches…), with an info box at the top right. The cursor returns to the last
entry used. It closes with cancel, with "Close" or with an entry that returns `'close'`.

```ts
import { debugMenu, toggleEntry, buttonsEntry, fpsEntry, pickFrom, flagsMenu } from 'tenfold-engine/ui/menus/debug';
import { arrivalOf, flagsUsed } from 'tenfold-engine/dev/debug';

await debugMenu(ui.kit, [
  { name: 'Teleport to a map', run: async () => {
      const i = await pickFrom(ui.kit, MAPS.map(m => `${m.id} ${m.name}`));
      if (i < 0) return;
      const [x, y] = arrivalOf(MAPS[i].id, meta(MAPS[i].id), EVENTS.values());
      travel(MAPS[i].id, x, y);
      return 'close';
    } },
  toggleEntry('Walk through walls', () => cheats.noclip, v => { cheats.noclip = v; }),
  { name: 'Switches', run: () => flagsMenu(ui.kit, flagsUsed(EVENTS.values()), n => save.flag(n), (n, v) => save.setFlag(n, v), refreshMap) },
  { name: () => `Gold: ${save.gold}`, run: () => { save.gold += 1000; } },
  buttonsEntry(),
  fpsEntry(game),
], { info: () => [`Map ${save.map} (${save.x}, ${save.y})`, `Gold ${save.gold}`] });
```

## Ready-made entries

| Function | What it does |
| --- | --- |
| `toggleEntry(name, get, set)` | An on/off switch shown as "name: ON" or "name: off". |
| `buttonsEntry()` | Which buttons texts show ({ok}, {menu}…): automatic, always the keyboard, or always an Xbox, PlayStation or Nintendo gamepad (`Pad.force`; lasts for the session). |
| `fpsEntry(game)` | Shows or hides the fps counter. |
| `pickFrom(kit, labels, { width?, initial? })` | A list to choose from; -1 if cancelled. |
| `flagsMenu(kit, names, get, set, changed?)` | Every switch with ■/□; accept flips it and `changed` is called (to refresh the map's event pages). |

## Helpers without Phaser

`tenfold-engine/dev/debug`:

- `flagsUsed(events)`: every switch name the events read or write, sorted.
- `arrivalOf(map, meta, events, start?)`: where to land when teleporting to a map: the arrival of a transfer into it
  (or the start), and otherwise the first walkable tile.
- `findScene(events, text)`: the command list containing a dialogue line with that text, looking inside conditions,
  choices, loops and battle branches. With it, a menu can replay a cutscene without changing the save.
- `walkObjects(value, fn)`: calls `fn` on every object inside a value (for your own searches over events).

## Leaving it out of the release

A debug menu shouldn't reach players. Import it from a module only your development build loads, for example:

```ts
export const DEBUG_MENU = import.meta.env.MODE !== 'dist';
if (DEBUG_MENU) { const { openDebug } = await import('./debug'); /* ... */ }
```

With a constant condition Vite leaves the module out of the bundle entirely.
