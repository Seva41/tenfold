# Drawn cinematics

Short scenes drawn pixel by pixel: a pillar of fire, an orb coming down on a mountain, a rock that blows up. The engine
has the drawing tools, the clock and a scene that plays in another map. The drawings and what happens in each second
are your game's.

Everything is drawn from the time alone, with no state kept between frames. The same second always gives the same
picture, so you can render a single frame in Node, look at it, or compare it with an earlier version.

## Drawing: `render/pixels`

`tenfold-engine/render/pixels` (no Phaser) writes into a `Pixels` image: `{ data, w, h }`, RGBA like an `ImageData`.
`createPixels(w, h)` makes one for tests and tools. Anything outside the image is clipped.

| Function | What it does |
| --- | --- |
| `wipe` | Clears the image. Call it at the start of each frame. |
| `px`, `rect`, `line`, `blob` | A pixel, a rectangle, a line and a filled circle, with opacity. |
| `puff` | Smoke or dust with three tones and a ragged edge; it dithers away as it fades. |
| `rock` | A faceted stone with an outline, at any angle. |
| `shockwave`, `pool` | A ring along the ground, and a pool of light in dithered steps. |
| `glint` | A four-pointed sparkle. |
| `stamp` | A small drawing written as rows of text, rotated and scaled. |
| `noise`, `dither`, `rand` | Smooth noise, a 4×4 ordered dither and a fixed random number per seed. |
| `clamp`, `mix`, `ramp`, `easeOut` | Curves for the timing. |

## On screen: `PixelSheet`

`PixelSheet` (`tenfold-engine/render/sheet`) is an image in the scene that you draw again on each frame. `clear()` empties it
and stops uploading the texture until you draw again.

## The clock: `Timeline`

`Timeline` (`tenfold-engine/render/timeline`, no Phaser) counts the seconds and runs each cue at its time.

```ts
import { PixelSheet } from 'tenfold-engine/render/sheet';
import { FrameCap, Timeline } from 'tenfold-engine/render/timeline';

const air = new PixelSheet(scene, 'fire', x, y, 416, 248, 27);   // key, corner, size, depth
const timeline = new Timeline(scene.events), cap = new FrameCap();

// In the scene's update:
timeline.update(delta);
if (timeline.time !== null && cap.ready(time, 40)) air.draw(b => drawFire(b, timeline.time!));

// In the event:
const completed = await timeline.play([
  { at: 0, run: () => sound.se('rumble') },
  { at: 3.5, run: () => cam.flash(300) },
], 7);
```

- `play` resolves to `true` when it reaches the end. It resolves to `false` if `stop()` cut it or the scene shut down,
  so whoever waits never hangs; after `false`, don't touch the scene.
- `time` is the current second, or `null` when nothing is playing. `update` returns `true` on the frame it ends.
- A very long frame counts as 100 ms at most, so coming back to the window doesn't skip the scene.
- `FrameCap` limits how often you draw. Pixel art looks right at 24 to 40 drawings per second and costs less.

## In another map: `CutawayScene`

`CutawayScene` (`tenfold-engine/scenes/cutaway`) shows something that happens elsewhere. It draws the other map on top of
the current one, which is paused, and then goes back. Characters are placed as the save says, without the player. It
runs no events and changes nothing in the save.

```ts
import { CutawayScene, playCutaway, type Cutaway } from 'tenfold-engine/scenes/cutaway';

class Cinematics extends CutawayScene<MyCmd> {
  constructor() { super('cutaway'); }
  protected get mapConfig() { return MAP_CONFIG; }                    // the same one as your GridMapScene
  protected get gameState() { return save; }
  protected mapEvents(id: number) { return EVENTS[id] ?? []; }
  protected charRow(graphic: string) { return CHARACTERS[graphic]; }
  protected cutaway(id: string): Cutaway<this> { return CUTAWAYS[id]; }
}

// { art, cues }: the drawings, and what happens in each second.
const rock: Cutaway<Cinematics> = {
  art: {
    map: 1, view: [224, 134], end: 3,
    blocks: [7], breakAt: 1.4,               // event 7 is in the way: it flies off at 1.4 s
    gloom: c => 0.4 * (1 - ramp(c, 1.4, 2)),
    floor(b, c) { wipe(b); /* under the characters */ },
    air(b, c) { wipe(b); /* over them */ },
  },
  cues: s => {
    const guard = s.actorAt(20, 13);
    return [
      { at: 0.4, run: () => s.balloon(guard, '?') },
      { at: 1.4, run: () => { sound.se('blast'); s.jolt(500, 0.005); } },
      { at: 2, run: () => s.hop(guard) },
    ];
  },
};

await playCutaway(mapScene, 'cutaway', 'rock', { top: 'ui' });
```

Register the scene after the map scene and before the UI, so it is drawn between them.

- **Images** are centered on `view` and measure the screen plus a margin (`cutawayConfig.margin`), so a shake doesn't
  show their edge. The `x` of a map pixel in the image is `x - view[0] + b.w / 2`. Set `size` if your drawings need a
  fixed one. `jolt` never shakes past the map's edge either, so keep `view` a few pixels inside it: with no room on one
  axis, that axis doesn't shake.
- **Characters**: `actorAt(x, y)` finds who is on a tile and `extra(key, x, y, dir)` adds someone who is only in the
  scene. `look`, `hop`, `slide` and `balloon` move them. With `null` they do nothing, since a character may not be there
  in every save.
- **After `end`** comes the fade, with everything still moving.

| Hook | When |
| --- | --- |
| `cutawayConfig` | Drawings per second, fade, margin, gloom color and depths. |
| `isObjectGraphic`, `isBlankGraphic` | As in `GridMapScene`. |
| `preloadMap`, `loadMeta`, `buildMap` | Maps that don't come from Tiled. |
| `afterBuild` | Your own decorations, such as the [animated surroundings](title-splash-ambient.md). |
| `flyPiece` | How the pieces in `blocks` fly. |
| `shake` | To respect a "screen shake" setting. |

The [example](../README.md#example) has one: when the block is on the plate, the rock that closes the path blows up.
