# Sound and settings

```ts
import { createSettings } from 'tenfold-engine/platform/settings';
import { SoundEngine } from 'tenfold-engine/audio/sound';

const settings = createSettings('mygame.options', { master: 10, music: 8, sfx: 8, mute: false, fpsLimit: 0 }, check);

const audio = new SoundEngine({
  music: { village: { url: 'music/village.ogg', gain: 1, loopStart: 2.4, loopEnd: 96 } },
  sfx: { ok: 'sfx/ok.ogg' },
  zones: { village: ['village'] },
  settings,
});

audio.unlock();       // on the first screen and on every key (browsers require a gesture)
audio.bgm('village'); // resumes where it was if it was left recently
audio.se('ok');
```

- `createSettings(key, defaults, check)` returns `{ data, set, reset, onChange }`. `check` receives what was saved (or
  `null`) and returns valid values.
- The sound engine follows those settings if they have `master`, `music`, `sfx` and `mute`.
- `push` and `pop` keep the current music to return to it (for example, after a battle).
