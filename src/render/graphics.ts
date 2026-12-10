// Parches de Phaser. Arcos de las figuras (Graphics) con tantos puntos como hacen falta. Con WebGL, Phaser vuelve a convertir
// cada figura en triángulos y líneas en cada cuadro, y cada arco le daba 100 puntos sin importar su tamaño (`iterStep`
// en GraphicsWebGLRenderer): un rectángulo redondeado, que es casi todo lo que dibuja la interfaz, eran ~400 puntos
// triangulados de nuevo en cada cuadro. Las figuras se llevaban tres cuartos de la CPU del combate (19 figuras con más de
// 2000 comandos) y, en un procesador 4 veces más lento, lo dejaban en 45 fps. Una esquina de 14 px se ve igual con 7
// segmentos: aquí cada arco se escribe como puntos sueltos (lineTo), los justos para no apartarse de la curva más de
// MAX_ERROR (arcs.ts). Phaser trata cada lineTo como trataba cada punto del arco (abre el trazo si no hay uno, si no lo continúa),
// así que el dibujo es el mismo.
//
// Desde Phaser 4.3 esto solo vale con las figuras SDF apagadas (`render: { sdfShapes: false }`), que es lo recomendado
// en pixel art: con las SDF de fábrica, el borde duro de un trazo de ancho impar sobre coordenadas enteras cae justo en
// el centro de los píxeles y los deja al 50 % (un borde de 3 px ganaba una fila semitransparente a cada lado; con
// triángulos, la regla de rasterizado elige un lado). Con las SDF prendidas, o con Canvas 2D (`context.arc`), los arcos
// van tal cual: Phaser reconoce círculos, arcos y rectángulos redondeados por sus comandos de arco y dibuja cada uno
// como un solo quad (`arcsAsPoints`).
import Phaser from 'phaser';
import { arcPoints, arcsAsPoints } from './arcs';
import { roundMetrics } from './textmetrics';

const proto = Phaser.GameObjects.Graphics.prototype;
const arc = proto.arc;
proto.arc = function (this: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, startAngle: number, endAngle: number, anticlockwise?: boolean, overshoot?: number) {
  if (!arcsAsPoints(this.scene?.sys.renderer)) return arc.call(this, x, y, radius, startAngle, endAngle, anticlockwise, overshoot);
  const p = arcPoints(x, y, radius, startAngle, endAngle, anticlockwise, overshoot);
  for (let i = 0; i < p.length; i += 2) this.lineTo(p[i], p[i + 1]);
  return this;
};

// Alto de los textos en píxeles enteros (textmetrics.ts): Phaser asigna `metrics` al crear el estilo y al cambiar la
// letra; un accesor en el prototipo redondea cada asignación.
const styleProto = Phaser.GameObjects.TextStyle.prototype as unknown as Record<string, unknown>;
const METRICS = Symbol('metrics');
Object.defineProperty(styleProto, 'metrics', {
  configurable: true,
  get(this: Record<symbol, unknown>) { return this[METRICS]; },
  set(this: Record<symbol, unknown>, m: Parameters<typeof roundMetrics>[0]) { this[METRICS] = roundMetrics(m); },
});

// Textos sin sombra: Phaser la apaga con `context.shadowColor = 0`, que no es un color. Chromium lo ignora en silencio;
// Firefox lo rechaza como CSS y anota «Error al interpretar el valor para '0'» en la consola cada vez que se crea o
// cambia un texto. El color de fábrica del lienzo, negro transparente, la apaga igual.
const textStyleProto = Phaser.GameObjects.TextStyle.prototype;
const syncShadow = textStyleProto.syncShadow;
textStyleProto.syncShadow = function (this: Phaser.GameObjects.TextStyle, context: CanvasRenderingContext2D, enabled: boolean) {
  if (enabled) return syncShadow.call(this, context, enabled);
  context.shadowOffsetX = 0;
  context.shadowOffsetY = 0;
  context.shadowColor = 'rgba(0, 0, 0, 0)';
  context.shadowBlur = 0;
};

// Posiciones en píxeles enteros también con zoom. Con `roundPixels` (que `pixelArt` prende), Phaser decide por objeto con
// `vertexRoundMode`, y el de fábrica ('safeAuto') solo redondea lo que no queda escalado ni girado en pantalla: con una
// cámara con zoom o una imagen ampliada en una posición con decimales no redondea nada, y sus columnas de píxeles salían
// disparejas (un retrato de diálogo). Aquí 'safeAuto' redondea todo cuando la cámara lo pide (como 'fullAuto', y como
// hacía Phaser 3 con `roundPixels`); los demás modos no cambian.
const objectProto = Phaser.GameObjects.GameObject.prototype;
const willRoundVertices = objectProto.willRoundVertices;
objectProto.willRoundVertices = function (this: Phaser.GameObjects.GameObject, camera: Phaser.Cameras.Scene2D.Camera, onlyTranslated: boolean) {
  if (this.vertexRoundMode === 'safeAuto') return camera.roundPixels;
  return willRoundVertices.call(this, camera, onlyTranslated);
};

// Píxeles nítidos al ampliar el lienzo: Phaser prueba siete valores de `image-rendering` de distintos navegadores y Firefox
// anota como error los que no conoce. Chromium y Firefox entienden `pixelated`.
Phaser.Display.Canvas.CanvasInterpolation.setCrisp = (canvas: HTMLCanvasElement) => {
  canvas.style.imageRendering = 'pixelated';
  return canvas;
};
