# Entorno y presentación

## Entorno animado

`Ambient` (`tenfold/map/ambient`) pone vida discreta en un mapa por casillas:

- ondas y destellos en el agua, y burbujas en la lava y el veneno;
- hojas que caen de las copas y mariposas sobre flores y arbustos;
- el clima: copos, ceniza, arena al viento, polvo, chispas o píxeles;
- sombras de nubes que cruzan.

Solo es decoración: no toca la colisión ni los eventos. Todo nace dentro de la cámara, de a poco y con tope. Al llegar
a un mapa, el clima ya llena la pantalla.

```ts
import { Ambient } from 'tenfold/map/ambient';

// En el `onCreate` de tu GridMapScene, con la hoja de piezas ('amb', 16×16) y la nube ('amb_cloud') ya cargadas:
new Ambient(this, {
  data: { ripples: { water: casillasDeAgua }, canopy: copas, flowers: flores, weather: 'snow', clouds: true },
  mapW: this.mapWidth,
  frames: { ripple: [0, 4], ripple_deep: [4, 4], ripple_lava: [8, 4], ripple_poison: [12, 4], glint: [16, 3], leaf: [19, 4],
            snow: [23, 3], butterfly_white: [26, 2], butterfly_yellow: [28, 2], butterfly_blue: [30, 2] },
  enabled: () => ajustes.data.ambient,
});
```

- `data` (`AmbientData`) dice dónde va cada cosa, con las casillas como índice `x + y × ancho`. Tu herramienta de
  mapas puede escribirlo junto a cada mapa: qué casillas son líquido sin nada encima, dónde hay copas de árboles y
  qué clima corresponde.
- `frames` da el primer cuadro y la cantidad de cada pieza en la hoja. El tercer copo sirve también de burbuja.
- Con `enabled` apagado (una opción del jugador) no nace nada nuevo y las nubes se van.
- Se limpia solo al cerrar la escena.

## Presentación

`SplashScene` (`tenfold/scenes/splash`) muestra un par de segundos antes del título, mientras se carga lo que el título
necesita. Cualquier tecla, botón o clic la salta; si la carga no terminó, espera a que termine. Con
`navigator.webdriver` (pruebas con Playwright) no sale, para que las teclas de la prueba caigan en el título.

```ts
import { SplashScene } from 'tenfold/scenes/splash';
import logoMotor from 'tenfold/brand/logo-64.png';

// Tal cual: el sello «hecho con Tenfold Engine» en grande.
const Presentacion = new SplashScene('presentacion', { next: 'titulo', logoUrl: logoMotor, ms: 2000 });

// Con tu logo encima y el sello debajo:
class MiPresentacion extends SplashScene {
  constructor() { super('presentacion', { next: 'titulo', logoUrl: logoMotor }); }
  protected override queueAssets() { this.load.image('titulo', 'titulo.png'); }
  protected override draw() {
    this.add.image(576, 280, 'mi-logo');
    madeWith(this, 576, 500);
  }
}
```

`madeWith(escena, x, y, opciones)` dibuja el sello (logo y texto, centrados juntos) en cualquier escena, por ejemplo en
los créditos; antes, carga el logo con `preloadEngineLogo(escena, url)`. `ENGINE_NAME` (también en `tenfold/engine`,
sin Phaser) es el nombre del motor, para tus créditos.
