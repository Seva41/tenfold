// Ejemplo mínimo jugable de Tenfold Engine: una aldea, una casa, un compañero que se une, un cofre, un bloque que se
// empuja sobre una losa, combates al azar en el pasto alto y un jefe. Se corre con `npm run example`.
import Phaser from 'phaser';
import '../../src/render/graphics';   // arcos baratos, textos completos, píxeles enteros con zoom
import '../../src/input/gamepad';     // el mando llega como teclas
import '../../src/input/pointer';     // el puntero se esconde cuando no se usa
import { Arranque, Combate, depurar, Interfaz, Mapa, Presentacion, registrarJuego, Titulo } from './escenas';

const juego = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'juego',
  width: 960,
  height: 540,
  pixelArt: true,
  backgroundColor: '#0b0f1a',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // La interfaz va al final: se dibuja encima del mapa y del combate. La presentación, primero (no sale con Playwright).
  scene: [Presentacion, Arranque, Titulo, Mapa, Combate, Interfaz],
});
registrarJuego(juego);
(window as unknown as { ejemplo: typeof depurar }).ejemplo = depurar;
