# Sonido y ajustes

```ts
import { createSettings } from 'tenfold/platform/settings';
import { SoundEngine } from 'tenfold/audio/sound';

const ajustes = createSettings('mijuego.opciones', { master: 10, music: 8, sfx: 8, mute: false, fpsLimit: 0 }, revisar);

const sonido = new SoundEngine({
  music: { pueblo: { url: 'music/pueblo.ogg', gain: 1, loopStart: 2.4, loopEnd: 96 } },
  sfx: { ok: 'sfx/ok.ogg' },
  zones: { pueblo: ['pueblo'] },
  settings: ajustes,
});

sonido.unlock();      // en la primera pantalla y con cada tecla (los navegadores piden un gesto)
sonido.bgm('pueblo'); // retoma donde iba si se dejó hace poco
sonido.se('ok');
```

- `createSettings(clave, deFábrica, revisar)` devuelve `{ data, set, reset, onChange }`. `revisar` recibe lo guardado
  (o `null`) y devuelve valores válidos.
- El sonido escucha esos ajustes si traen `master`, `music`, `sfx` y `mute`.
- `push` y `pop` guardan la música actual para volver a ella (por ejemplo, tras un combate).
