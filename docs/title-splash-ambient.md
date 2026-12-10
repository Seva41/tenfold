# Title, splash and surroundings

## Animated surroundings

`Ambient` (`tenfold-engine/map/ambient`) adds quiet life to a tile map:

- ripples and glints on water, and bubbles on lava and poison;
- leaves falling from tree canopies and butterflies over flowers and bushes;
- weather: snowflakes, ash, wind-blown sand, dust, sparks or pixels;
- passing cloud shadows.

It is decoration only: it doesn't touch collision or events. Everything spawns inside the camera, gradually and with
a cap. When you arrive at a map, the weather already fills the screen.

```ts
import { Ambient } from 'tenfold-engine/map/ambient';

// In your GridMapScene's `onCreate`, with the piece sheet ('amb', 16×16) and the cloud ('amb_cloud') already loaded:
new Ambient(this, {
  data: { ripples: { water: waterTiles }, canopy: canopies, flowers, weather: 'snow', clouds: true },
  mapW: this.mapWidth,
  frames: { ripple: [0, 4], ripple_deep: [4, 4], ripple_lava: [8, 4], ripple_poison: [12, 4], glint: [16, 3], leaf: [19, 4],
            snow: [23, 3], butterfly_white: [26, 2], butterfly_yellow: [28, 2], butterfly_blue: [30, 2] },
  enabled: () => settings.data.ambient,
});
```

- `data` (`AmbientData`) says where each thing goes, with tiles indexed as `x + y × width`. Your map tool can write it
  next to each map: which tiles are liquid with nothing on top, where tree canopies are and which weather fits.
- `frames` gives the first frame and the count of each piece in the sheet. The third snowflake also serves as a
  bubble.
- With `enabled` off (a player option) nothing new spawns and the clouds leave.
- It cleans up by itself when the scene shuts down.

## Splash

`SplashScene` (`tenfold-engine/scenes/splash`) shows for a couple of seconds before the title, while what the title needs
loads. Any key, button or click skips it; if loading isn't done, it waits for it. With `navigator.webdriver` (tests
with Playwright) it doesn't show, so the test's keys land on the title. To capture it anyway, open the game with
`asPlayer` (see [Tools](tools.md#captures)).

```ts
import { SplashScene } from 'tenfold-engine/scenes/splash';
import engineLogo from 'tenfold-engine/brand/logo-64.png';

// As is: the large "made with Tenfold Engine" seal.
const Splash = new SplashScene('splash', { next: 'title', logoUrl: engineLogo, ms: 2000 });

// Your own logo first, then the engine's seal as its own scene:
class StudioSplash extends SplashScene {
  constructor() { super('studio', { next: 'splash', ms: 2200 }); }
  protected override queueAssets() { this.load.image('title-art', 'title.png'); }
  protected override draw() { this.add.image(576, 324, 'studio-logo'); }
}
```

With `style: 'logo'`, the default drawing is the engine's logo large (200 px) with its name centered below, instead of
the seal. Load the 256 px logo so it stays sharp:

```ts
import engineLogo from 'tenfold-engine/brand/logo-256.png';

const EngineSplash = new SplashScene('engine', { next: 'title', logoUrl: engineLogo, style: 'logo' });
```

`engineMark(scene, x, y, { logo?, text?, size?, color?, gap? })` draws that same logo and name in any scene and returns
both, to animate them. The seal's text comes from `uiText.splash.madeWith` ("hecho con…" in Spanish, "made with…" in
English).

`madeWith(scene, x, y, options)` draws the seal (logo and text, centered together) in any scene, for example in the
credits; load the logo first with `preloadEngineLogo(scene, url)`. `ENGINE_NAME` (also in `tenfold-engine/engine`, without
Phaser) is the engine's name, for your credits.

## Title

`TitleScene` (`tenfold-engine/scenes/title`) is an abstract title scene: background, the game's name and version, and the
title menu. You give it the `UiKit` to draw the menu with, a store that knows your saves, and what to do once the
player picks.

```ts
import { TitleScene } from 'tenfold-engine/scenes/title';

class Title extends TitleScene {
  constructor() { super('title', { name: 'My RPG', version: '0.3', background: 0x0b0f1a }); }
  protected get kit() { return ui().kit; }
  protected get store(): TitleMenuStore {
    return {
      hasSave: () => slots.any(),
      pickSlot: () => loadMenu(ui().kit, slotStore),
      load: slot => loadSave(slot),
      options: () => optionsMenu(ui().kit, settingsStore),
      credits: () => rollCredits(ui().kit, CREDITS),
      canQuit, quit: quitGame,
    };
  }
  protected override async openUi() { this.scene.launch('ui'); }
  protected start(slot: number) {
    if (slot < 0) newGame();
    this.scene.start('map', save.position);
    this.scene.bringToTop('ui');
  }
}
```

- Options: `name`, `version`, `background`, `font`, `nameColor`, `versionColor`, `nameY` (a fraction of the height)
  and `menu` (width and bottom of the list).
- Hooks: `queueAssets` (preload), `draw` (by default the name and the version; call `super.draw()` to add your own
  art around them), `onOpen` (music, unlocking audio) and `openUi` (launching the scene the menu is drawn in).
- `start(slot)` gets the loaded slot, or -1 for a new game.

The menu itself is `titleMenu(kit, store, options)` (`tenfold-engine/ui/menus/title`), usable without the scene. It offers
Continue (only if `hasSave`), New game, Options and Credits (if the store has them) and Quit (if `canQuit()`).

- With `autosaveAtRisk()`, starting a new game or loading a slot other than `autosave` first asks whether to replace
  the autosave: it has progress no manual slot has, and the next autosave would overwrite it.
- If a slot can't be read (`load` returns false), it plays `error`, says so and returns to the menu.

`confirmLeave(kit, { saved, save })`, in the same module, goes the other way: before returning to the title, if there
is unsaved progress it asks Save, Leave without saving or Cancel, and returns whether to leave.
