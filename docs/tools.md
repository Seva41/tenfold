# Tools

Modules for your development tools, not for the game. `tenfold-engine/dev/*` and the audio modules run in Node and don't
read files: your script reads the data (PNG, JSON) and passes it in. `tenfold-engine/node/*` is the exception: it does use
Node, Vite and Playwright.

## Captures

`openGame` (`tenfold-engine/node/capture`) starts your game's Vite server without hot reload, opens it in Chromium without a
window with Playwright, and gives you what you need to play it from a script and take screenshots. It is the base for
smoke tests, for looking at a screen after a change and for recording a trailer.

```ts
import { openGame, parseArgs } from 'tenfold-engine/node/capture';

const { opts, flags, rest, list } = parseArgs();   // --out=shots --keys=ArrowDown,Enter --player
const g = await openGame({ out: opts.out ?? 'shots', asPlayer: flags.has('player'),
  storage: { 'mygame.options': JSON.stringify({ music: 0 }) } });
await g.until(() => !!(window as any).game?.scene.isActive('title'));
await g.press('Enter');
await g.keys(list('keys'));
await g.hold('ArrowRight', 800);
await g.shot('after-walking');            // shots/after-walking.png
if (g.errors.length) console.error(g.errors);
await g.close();
```

- Options: `root` (the Vite project, by default the current folder), `port` (5199), `path` (the page and its
  parameters), `width` and `height` (1152×648), `out` (the screenshot folder, created if missing).
- `storage` clears `localStorage` and writes these keys before the page loads the first time (saves, settings).
  Reloading the page keeps what the game saved afterwards.
- `asPlayer` makes the page believe it isn't a test (`navigator.webdriver` is false), so scenes skipped in tests, like
  the splash, show.
- `errors` collects page errors (and, with `consoleErrors`, `console.error`).
- `press(key, times, gap)`, `keys(list, gap)`, `hold(key, ms)`, `wait(ms)`, `until(fn, timeout)`, `shot(name)` and
  `close()`. `page`, `browser` and `server` are there for anything else.
- `parseArgs` splits a tool's arguments into `--key=value` options, `--flag` flags and the rest in order; `list(key)`
  splits a comma-separated option.

Playwright and Vite are optional peer dependencies: install them in your game (`npm i -D playwright vite`, and
`npx playwright install chromium` once).

## Walking through the story

`Walker` (`tenfold-engine/dev/walker`) plays the story without graphics:

1. It walks tile by tile, respecting collision and blocking events.
2. It tries the events that move the game forward, with every possible answer to their questions.
3. It picks the next step.

If nothing advances, it tries another formation and then a short search, for puzzles that need several actions with no
immediate reward. Battles count as won and blocks as solved as soon as their room is reachable. It serves to check
that the story can still be finished after each change, and to keep checkpoints to test from.

```ts
import { Walker } from 'tenfold-engine/dev/walker';

const w = new Walker({
  events: EVENTS,                          // Map<map, MapEvent[]>
  meta: id => readMeta(id),                // size, collision and counters
  create: () => { const s = new Save(); s.join('ana'); return s; },
  clone: s => Save.fromJSON(s.toJSON()), toJSON: s => s.toJSON(), fromJSON: d => Save.fromJSON(d),
  run, activePage,                         // your interpreter
  fixed: ['ana'],                          // who never leaves the formation
}, line => console.log(line));

while (!finished(w.s)) if (!(await w.step())) throw new Error('The story got stuck');
fs.writeFileSync('checkpoint.json', JSON.stringify(w.toJSON()));   // and later: w.load(JSON.parse(...))
```

`headlessHost` is the graphics-free host it uses by default. If your game has its own commands, pass your own
(`host`) that answers them. `progress(s)` sums up what counts as progress (switches, variables, items and equipment).

## Checking maps

`lintMap` (`tenfold-engine/dev/lint`) checks a map from its arrivals: transfers and events with commands that can't be
reached on foot, transfers or touch events that can't be stepped on, and open edges with no transfer.
`arrivalsOf(events, start)` gathers where each map is entered from (the start and the transfers' destinations), and
`reachable(collision, width, height, from)` marks what can be reached on foot.

```ts
const arrivals = arrivalsOf(EVENTS, { map: 1, x: 5, y: 5 });
const problems = [...EVENTS.keys()].flatMap(id =>
  lintMap({ id, ...readMeta(id), events: EVENTS.get(id)!, arrivals: arrivals.get(id) ?? [] }));
```

`tenfold-engine/dev/debug` has small helpers for a [debug menu](debug.md): `flagsUsed`, `arrivalOf` and `findScene`.

## Autotile

`tenfold-engine/dev/autotile` reads 47-piece (blob) autotile templates from a tileset's pixels and picks each tile's piece
from its neighbors. `signature` gives a piece's shape, `readTemplate` reads a template and `pickBlob(template, mask)`
picks. `seamError` measures how visible the seam between two pieces is. It takes images as `{ width, height, data }`
(what `pngjs` or an `ImageData` gives).

## Music from code

`tenfold-engine/audio/synth` is a dependency-free synthesizer: waves (pulse, saw, triangle, supersaw, chorus, FM and noise),
filters, drums, reverb, echo and bit reduction. `wav16` turns a channel into 16-bit mono WAV.

`tenfold-engine/audio/compose` builds a whole song from a score: melody, chords and style per section. Bass, drums, arpeggios
and pads come from the style, and a `Kit` picks the timbres (the same song in 8 bits or in high definition). `render`
returns both channels with `loopStart` and `loopEnd`, and whatever sounds after the loop end is added to the start, so
the loop has no seam.

```ts
import { render, type Song, type Kit } from 'tenfold-engine/audio/compose';
import { wav16 } from 'tenfold-engine/audio/synth';

const { L, R, loopStart, loopEnd } = render(SONG, KIT);
fs.writeFileSync('left.wav', wav16(L));   // and 'right.wav' with R; ffmpeg joins and compresses them
```
