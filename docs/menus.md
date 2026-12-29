# Menus

`tenfold-engine/ui/menus/*` has the menus almost every RPG needs, built with the `UiKit` and its theme. Each one is a function
that takes the kit and a **store**: an object with what the menu reads from your game and what it does in it. The menu
doesn't know how you keep your save; your store tells it. They all return a promise that resolves when the player
closes the menu, and leave the scene as it was.

| Path | Function | What it does |
| --- | --- | --- |
| `ui/menus/items` | `inventoryMenu(kit, store, { tab?, onTab? })` | Items in tabs, with icon, count, tag and details on the right. |
| `ui/menus/equip` | `equipMenu(kit, store, wanted?)` | Equipment: the party's faces on top and a carousel of cards per slot, showing the stat difference as you move over each one. |
| `ui/menus/formation` | `formationMenu(kit, store)` | Formation: cards for the active party and the reserve; pick one and then another to swap them. |
| `ui/menus/member` | `memberSheet(kit, store, at?)` | A member's sheet: HP, MP, experience, stats, equipment and skills, with a tag on the new ones. |
| `ui/menus/shop` | `shopMenu(kit, products, store)` | Shop: a list with price and how many you own, the details and the gold; each accept buys one. |
| `ui/menus/slots` | `saveMenu(kit, store)`, `loadMenu(kit, store)` | Save slots (confirming before overwriting a used one) and load slots (load or delete). |
| `ui/menus/options` | `optionsMenu(kit, rows, { title? })` | Settings in rows: sliders, toggles, cycling values and actions. |
| `ui/menus/name` | `nameInput(kit, { initial?, max? })` | The hero's name: typed with a keyboard; with a gamepad, on an on-screen keyboard. |
| `ui/menus/bestiary` | `bestiaryView(kit, store, { at? })` | Bestiary: a list with progress, a portrait and a card with what is known. |
| `ui/menus/travel` | `travelMap(kit, options)` | The world map with fog over what hasn't been explored, the places visited and where the party is. |
| `ui/menus/credits` | `rollCredits(kit, lines, { style })` | Credits that scroll by themselves; accept speeds them up and cancel stops them. |
| `ui/menus/title` | `titleMenu(kit, store, options?)`, `confirmLeave(kit, store)` | The title menu, and the question before returning to the title with unsaved progress. See [Title](title-splash-ambient.md#title). |
| `ui/menus/debug` | `debugMenu(kit, entries, options?)` and ready-made entries | A debug menu. See [Debug menu](debug.md). |

## Items

```ts
import { inventoryMenu } from 'tenfold-engine/ui/menus/items';

await inventoryMenu(ui.kit, {
  tabs: [
    { name: 'Items', ids: () => consumables(), empty: 'You have no items.', ok: 'use' },
    { name: 'Key', ids: () => keyItems(), empty: 'Nothing for now.', ok: 'view' },
  ],
  count: id => save.items[id] ?? 0,
  name: id => ITEMS[id].name,
  color: id => (ITEMS[id].key ? '#ffd25e' : '#ffffff'),
  detail: id => ({ kind: 'Consumable', text: ITEMS[id].desc }),
  use: async id => { /* pick a target and apply it */ },
});
```

Optional: `dim` (greyed out), `tag` (a short tag on the right), `showCount` and `icon(id, x, y, scale)`. When `use`
returns, the menu is rebuilt, because what you have may have changed.

## Equipment and formation

`equipMenu` needs to know:

- who equips (`members`), the slots (`slots`) and which stats are shown (`stats`);
- what fits each slot (`options`, with `null` for "Nothing") and what is worn (`worn`);
- how the stats look with another item (`statsOf(who, { slot, item })`);
- how much an item is worth for the ▲/▼ arrow (`score`) and how to put it on (`equip`).

Texts, faces, icons and colors are passed separately. The third argument opens with an item already highlighted, to go
to equipment from the inventory.

The menu adapts to the screen: from 1152×648 up it shows five cards per slot, three slots or more and the stats on the right.
On a smaller one it shows fewer and scrolls, and on a narrow portrait screen the stats go below the slots. It's meant for
640×480 and up. `equipLayout` returns the measurements, without Phaser.

`formationMenu` changes the store's `party` and `reserve` lists in place. `fixed` says who doesn't move (the hero) and
`hidden`, who isn't listed. `formationSwap` is the swap rule without Phaser, in case you want to test it.

With `sheet` in the store, picking a card asks whether to swap it or view the member's sheet, usually with `memberSheet`:

```ts
import { memberSheet } from 'tenfold-engine/ui/menus/member';

await memberSheet(ui.kit, {
  members: [...save.party, ...save.reserve],
  name: id => ACTORS[id].name, level: id => save.actor(id).level,
  life: id => [save.actor(id).hp, save.stats(id).hp], magic: id => [save.actor(id).mp, save.stats(id).mp],
  stats: id => [{ label: 'Attack', value: save.stats(id).atk }],
  skills: id => save.progression.knownSkills(ACTORS[id], save.actor(id).level)
    .map(s => ({ name: SKILLS[s].name, desc: SKILLS[s].desc, cost: `${SKILLS[s].mp} MP`, fresh: save.isFresh(id, s) })),
  seen: id => save.seeSkills(id),   // on moving to another member or closing
}, 'ana');
```

Optional: `subtitle`, `inReserve`, `exp`, `worn`, `face` and `icon`. `fresh` in the formation store marks the cards of
members with skills the player hasn't seen yet.

## Shop and slots

```ts
await shopMenu(ui.kit, [{ id: 'potion', price: 30 }, { id: 'sword', price: 120 }], {
  gold: () => save.gold, name: id => ITEMS[id].name, owned: id => save.items[id] ?? 0,
  detail: id => ITEMS[id].desc, buy: (id, price) => { save.gold -= price; save.gainItem(id, 1); },
});

const n = await saveMenu(ui.kit, {
  manual: [1, 2, 3], autosave: 0,
  info: n => slots.info(n),       // { label }, or null if empty
  latest: () => slots.latest(),
  save: n => slots.save(n, save.toJSON()),
});
```

`loadMenu` uses the same store with `remove` to delete; it returns the chosen slot or -1.

## Options

Rows are built with helpers and the menu only walks through them:

```ts
import { optionsMenu, rangeRow, toggleRow, cycleRow, resetRow, backRow } from 'tenfold-engine/ui/menus/options';

await optionsMenu(ui.kit, [
  rangeRow(ui.kit, 'Music', 'Music volume.', () => settings.data.music, v => settings.set('music', v)),
  toggleRow(ui.kit, 'Always run', '{run} makes you walk.', () => settings.data.run, v => settings.set('run', v)),
  cycleRow(ui.kit, 'Fps limit', '', [0, 30, 60], () => settings.data.fps, v => settings.set('fps', v), v => (v ? String(v) : 'Off')),
  resetRow(ui.kit, () => settings.reset()),
  backRow(),
]);
```

`actionRow(name, help, ok, value?)` is a row that does something on accept; if `ok` returns `true`, the menu closes.

If the rows don't fit the screen, they get closer together (down to 30 px) and then scroll. `width`, `rowH` and `top` are what
you'd like; `optionsLayout` says what fits.

## Name, bestiary, travel map and credits

- `nameInput` returns the typed name. `typing(on)` is called when typing starts and ends, so your shortcuts (muting
  with M, for example) don't fire while typing. `NAME_ROWS` are the rows of the on-screen keyboard.
- `bestiaryView` reads a `BestiaryStore`: how many entries there are, each row (`entry`), the progress (`progress`)
  and the highlighted one's card (`detail`: lines next to the portrait and full-width rows).
  [`createBestiary`](systems.md#bestiary) keeps the count; the store only turns it into text.
- `travelMap` draws a world map texture (`mapTexture` builds it from a Tiled map) with fog over what isn't in `seen`.
  `nearestWalkable` and `revealed` also uncover the tiles you can't walk on (water, mountains) next to the ones you
  can. `under` and `over` draw your game's own things (a star on a place, an islet).
- `rollCredits` takes `[style, text]` lines or `'gap'`, and `style(style)` gives each style's size and color. A style
  with `image` (a loaded texture key, at `scale`) draws that image instead of the text, for a logo; if the texture
  isn't loaded, the text is drawn.
