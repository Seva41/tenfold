# Interface: dialogue, lists and choices

`UiKit` (`tenfold-engine/ui/kit`) draws interface components in a Phaser scene. Each one returns a promise that resolves when
the player is done, and leaves the scene as it was.

```ts
import { UiKit } from 'tenfold-engine/ui/kit';

class Ui extends Phaser.Scene {
  kit!: UiKit;
  create() {
    this.kit = new UiKit(this, {
      theme: { size: 24, colors: { accent: '#7fd4ff' }, sound: id => audio.se(id) },
      hero: () => save.heroName,
    });
  }
}

// `ui`: the interface scene, already created (for example, from the events' host).
await ui.kit.say({ who: 'Guard', face: (x, y) => ui.add.sprite(x, y, 'faces', 3), text: 'Hello, \\N[1]. Do you have the key?', hold: true });
const i = await ui.kit.choice(['Yes', 'No'], 1);   // cancel picks "No"
if (await ui.kit.confirm('Save the game?')) saveGame();
const picked = await ui.kit.list(names, { x: 40, bottom: 600, width: 400, allowCancel: true, onMove: i => describe(i) });
void ui.kit.toast('Game saved');
```

- `say` splits the text into lines and boxes (`dialog.lines` per box), with codes (`\C[n]`, `\N[1]`) and button marks
  (`{ok}`). `pos` moves it to the top or the middle and `dim` darkens what is behind. With `hold`, the last box stays
  on screen while the player chooses.
- `list` grows upward from `bottom` and scrolls with more than `list.rows` options. A row wider than the box shrinks
  its font (down to `LIST_MIN_SCALE` of the theme size) instead of spilling out; `fit` does the same for any one-line
  text. `cancel` is the index cancelling
  returns (or -1 with `allowCancel`); `dim` greys out options; `initial` picks the highlighted one on open.
- `panel` and `label` give you the pieces with the same look, to build your own menus. `kit.key()` waits for the next
  menu key (`ok`, `cancel` or a direction) and `kit.input.raw()` for the next key of any kind (for typing).
- The theme (`resolveTheme`, `DEFAULT_THEME` in `tenfold-engine/ui/theme`): font (`font`, `size`, `lineH`), panel
  (background, border, radius), colors (`text`, `dim`, `accent`, `hint`), cursor, dialogue and list sizes, how long
  toasts last, and `sound(id)`, called with `cursor`, `ok`, `cancel` and `advance` (going to the next box).
- Keys are those of `MENU_KEYS` (Enter, Z and Space accept; Escape and X cancel; arrows and WASD); pass your own
  `MenuInput` to change them. Accept and cancel don't repeat when held; arrows do.
- To build your own menus, the kit also has `ask` (a question with several answers), `okOrCancel` (waits for accept or
  cancel to close a view), `wait`, `shade` (darkens what is behind), `keyLabel` (a line with drawn buttons), `rich`
  (text with colors and buttons, wrapped to a width), `para` (a paragraph), `bar` (a rounded bar that fills) and
  `sound(id)`. The default texts (yes, no, back…) come from `uiText` (see [Localization](localization.md)).
- The theme also has text colors (`faint`, `body`, `soft`, `good`, `bad`, `info`), fills (`fill`: selection, cards,
  lines, borders, bar background) and how much `shade` darkens. Sounds are `cursor`, `ok`, `cancel`, `advance`,
  `error` (something that can't be done) and `done` (something completed).

**Cards and the zone name.** `infoCard(scene, key, { title, lines, chip?, foot? })` (`tenfold-engine/ui/card`) shows a
centered card (a tutorial, an explanation) and waits for the player to close it. `new ZoneBanner(kit).show(name)`
(`tenfold-engine/ui/zone`) slides the zone name in at the top left for a few seconds; `hide()` removes it at once (for
example, when a battle starts).

The full menus (items, equipment, formation, shop, save slots, options, naming, bestiary, travel map, credits, title
and debug) are in [Menus](menus.md) and [Debug menu](debug.md).
