# Battle scene

`TurnBattleScene` (`tenfold-engine/scenes/battle`) is a drawn battle scene, ready to extend. It plays a whole `Battle` and
shows:

- the enemies with their plates (HP, shield and weaknesses, with a question mark until discovered);
- the boss bar with marks for its phases;
- the turn order: what is left of the round and the first ones of the next;
- the party cards, with HP, MP, status effects and when a fallen member gets up;
- the command bar with icons, and the skill and item lists with tags (weak, break, element);
- the target card and the status screen (allies and enemies, without spending the turn);
- boss introductions, charged attacks, breaks, reinforcements and phase changes;
- the victory screen with experience, gold and loot; if someone levels up, also a row per member with each stat, how
  much it went up and what they learned.

```ts
import { TurnBattleScene, DEFAULT_BATTLE_CONFIG, scaleConfig, type BattleSceneData } from 'tenfold-engine/scenes/battle';

class Fight extends TurnBattleScene {
  constructor() { super('fight'); }
  protected override preloadArt() { this.load.spritesheet('foes', 'foes.png', { frameWidth: 32, frameHeight: 32 }); }
  protected override foeArt(c: Combatant) { return { key: 'foes', frame: ART[c.id], w: 32, h: 32 }; }
  protected override heroArt(c: Combatant) { return { key: 'chars', frame: ROW[c.id] * 12 + 4 }; }
  protected override sfx(id: BattleSound) { audio.se(id); }
}

// To fight: the scene closes itself with a fade and calls `done`; if it breaks, it calls `fail`.
const result = await new Promise<'win' | 'lose' | 'escape'>((done, fail) =>
  game.scene.run('fight', { battle, done, fail, rewards: () => save.applyVictory(battle) } satisfies BattleSceneData));
game.scene.stop('fight');
```

`fail` is optional but recommended: without it, an error while the scene is built or in the middle of the battle only
reaches the console, and whoever awaits the result waits forever. Stop the scene and go back to the map when it's called.

Without `rewards` there is no victory screen. The scene doesn't touch the save: after the battle, your game copies
what is left (HP, MP, items) into its state and records the bestiary.

## Configuration

`battleConfig` (a getter) gives the font, colors, the color of each element and status, enemy height by rank, where
each member stands (`partyFeet`), the cards (`cardY`, `cardH`, `cardW` and `cardSlots`, how many fit), plate width and
member scale. `DEFAULT_BATTLE_CONFIG` is designed for 1152×648; `scaleConfig(config, width, height)` scales it to
another size. By default the scene already scales it to its drawing area, `this.layout`.

```ts
protected override get battleConfig() {
  return { ...scaleConfig(DEFAULT_BATTLE_CONFIG, this.layout.width, this.layout.height), cardSlots: 2 };
}
```

**Small and portrait screens.** The scene needs at least `minLayout` (960×540) to draw without overlapping. On a
screen that is smaller in either direction, or portrait, `layout` grows the drawing area to cover `minLayout` with the
screen's shape and the camera zooms out to fit it: at 640×360 the scene is drawn at 960×540 and shown at two thirds; at
540×960 it is drawn at 960×1707. On larger screens nothing changes (zoom 1). Override `minLayout` if your
configuration needs more room (four party cards, for example).

Without icon art (`iconFrame` returns `null`), the command bar shows each command's initial.

## Hooks

Each hook is a protected method with a default behavior. Override only the ones you need.

| Hook | What for |
| --- | --- |
| `preloadArt`, `prepareArt` | Loading the art, and building animations once loaded. |
| `drawBackground` | The background (by default, a gradient). |
| `foeArt(c)` | Texture, frame, animation and size of an enemy (`FoeArt`). Without art, a rectangle. |
| `heroArt(c)`, `heroShadow(c, x, y)` | A member's sprite and its shadow. |
| `cardFace(c, x, y)`, `turnIcon(c, x, y, side)` | A member's face on their card, and each combatant's icon in the turn order. |
| `memberIcon(id, x, y, size)` | A member's face (also from the reserve) in the level-up table. |
| `iconFrame(name)`, `skillIcon(skill)` | Icons for commands, elements and status effects. |
| `shownLevel(c)` | The level shown (in case your game uses another scale). |
| `elementName(el)`, `elementColor(el)` | Name and color of an element. |
| `sfx(id)`, `victoryMusic()` | Sounds (`BattleSound`) and the victory screen music. |
| `fxFor(use)`, `onUse(use)` | Which effect is drawn for each skill or item, and anything of your own when used. |
| `lesson(id)`, `commandTour()` | Tutorials the first time something happens (`BattleLesson`) and the tour of the command bar. |
| `commandHelp(i, battle)` | The help text of each command in the bar, for whoever is choosing (`this.current`). |
| `roundLabel(round)`, `memberName(id)`, `heroName()` | Texts: the round, a member and the hero (`\N[1]`). |
| `foeSlots(n, boss)` | Where each enemy stands. |
| `shake(ms, strength)`, `key()` | Screen shake (in case the player turned it off) and where keys come from. |

`lessonsOf(events, battle)` tells which lessons apply to what just happened, in case you want to show them outside the
scene. `debugEnd()` leaves the enemies with no HP: the battle is won on the next turn (for a debug menu).

The scene's texts (commands, tags, the status and victory screens) come from `uiText.battle` (see
[Localization](localization.md)). Messages about what happens in battle still come from the rules (`rules.text`, in
[Battles](battles.md)).
