// Ejemplo mínimo jugable de Tenfold Engine: una aldea, una casa, un compañero que se une, un cofre, un bloque que se
// empuja sobre una losa, combates al azar en el pasto alto y un jefe. Se corre con `npm run example`. Va en inglés:
// los textos del motor con `setLocale('en')` y los del combate con las reglas en inglés (data.ts).
// Con `?size=1280x720` (u otro tamaño, también vertical) el juego se arma a esa resolución: así se prueban las escenas
// en otras pantallas.
import Phaser from 'phaser';
import '../../src/render/graphics';   // arcos baratos, textos completos, píxeles enteros con zoom
import '../../src/input/gamepad';     // el mando llega como teclas
import '../../src/input/pointer';     // el puntero se esconde cuando no se usa
import { setLocale } from '../../src/text/locale';
import { Boot, Cinematics, exampleApi, Fight, MapView, registerGame, Splash, Title, Ui } from './scenes';

setLocale('en');

const size = /^(\d{3,4})x(\d{3,4})$/.exec(new URLSearchParams(location.search).get('size') ?? '');
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: size ? Number(size[1]) : 960,
  height: size ? Number(size[2]) : 540,
  pixelArt: true,
  // Figuras con triángulos y no con SDF: en pixel art, los bordes de ancho impar quedan nítidos (render/graphics.ts).
  render: { sdfShapes: false },
  backgroundColor: '#0b0f1a',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // La interfaz va al final: se dibuja encima del mapa, de las cinemáticas y del combate. La presentación, primero (no sale con Playwright).
  scene: [Splash, Boot, Title, MapView, Cinematics, Fight, Ui],
});
registerGame(game);
(window as unknown as { example: typeof exampleApi }).example = exampleApi;
