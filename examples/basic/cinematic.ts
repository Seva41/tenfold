// Los dibujos de la cinemática del ejemplo: la roca que tapa el camino del este tiembla, se parte y sale volando entre
// polvo. Todo sale del segundo `c` (render/pixels.ts), y la escena que lo muestra es `Cinematics` (scenes.ts).
import { clamp, mix, pool, puff, rand, ramp, rock, shockwave, wipe, type Pixels, type Tones } from '../../src/render/pixels';
import type { CutawayArt } from '../../src/scenes/cutaway';

/** Segundos: empieza a temblar, revienta y termina. */
export const ROCK = { crack: 0.4, burst: 1.4, end: 3 } as const;

const STONE: Tones = [[190, 190, 200], [140, 140, 154], [96, 96, 112]];
const DUST: Tones = [[232, 220, 196], [204, 188, 160], [166, 148, 124]];
/** La roca (casilla 20,12) y dónde mira la cámara, en píxeles del mapa. */
const AT = [20 * 16 + 8, 12 * 16 + 8] as const, VIEW = [220, 130] as const;
/** Un punto del mapa en la imagen, que va centrada en `VIEW` y mide lo que la pantalla (más el margen). */
const local = (b: Pixels): [number, number] => [AT[0] - VIEW[0] + b.w / 2, AT[1] - VIEW[1] + b.h / 2];

export const rockArt: CutawayArt = {
  map: 1, blocks: [7], breakAt: ROCK.burst, view: VIEW, end: ROCK.end,
  gloom: c => 0.4 * ramp(c, 0, ROCK.crack) * (1 - ramp(c, ROCK.burst, ROCK.burst + 0.8)),
  floor(b, c) {
    wipe(b);
    const [x, y] = local(b), u = c - ROCK.burst;
    if (u < 0) pool(b, x, y + 4, 34 * ramp(c, ROCK.crack, ROCK.burst), [255, 230, 150], 0.7);
    else shockwave(b, x, y + 4, 90 * u, 9 * (1 - u), DUST, 1 - u);
  },
  air(b, c) {
    wipe(b);
    const [x, y] = local(b), u = c - ROCK.burst;
    if (u < 0) return;
    for (let k = 0; k < 14; k++) {
      const a = rand(k) * Math.PI * 2, far = mix(14, 40, rand(k + 30)), v = 1 - (1 - clamp(u / 1.2)) ** 3;
      puff(b, x + Math.cos(a) * far * v, y + Math.sin(a) * far * 0.6 * v - 10 * v, 6 + 9 * v, DUST, 1 - u / 1.3, c, k);
    }
    for (let k = 0; k < 9; k++) rock(b, x + (rand(k + 60) - 0.5) * 170 * u, y - (60 + 70 * rand(k + 80)) * u + 190 * u * u, 2 + 2.5 * rand(k + 90), STONE, [44, 42, 56], k, u * 8);
  },
};
