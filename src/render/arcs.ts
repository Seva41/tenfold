// Puntos de un arco para las figuras de Phaser (graphics.ts explica por qué). Sin Phaser, para probarlo solo.

/** Cuánto puede apartarse de la curva el trazo recto entre dos puntos (px, en la escala de la figura). */
export const MAX_ERROR = 0.08;
/** El mismo tope que usa Phaser: nunca más puntos que antes. */
const MAX_SEGMENTS = 100;

/** Segmentos para un arco de radio `radius` que recorre `sweep` radianes. */
export function arcSegments(radius: number, sweep: number): number {
  const r = Math.abs(radius), s = Math.abs(sweep);
  if (r <= MAX_ERROR || !s) return 1;
  // Ángulo que cubre cada segmento para que la flecha (r·(1 − cos(θ/2))) no pase de MAX_ERROR.
  const step = 2 * Math.acos(1 - MAX_ERROR / r);
  return Math.max(1, Math.min(MAX_SEGMENTS, Math.ceil(s / step)));
}

/**
 * Los puntos de un arco tal como los arma GraphicsWebGLRenderer (mismo ajuste del ángulo, mismo `overshoot`), con
 * `arcSegments` en vez de 100 pasos fijos. Devuelve x, y alternados.
 */
export function arcPoints(x: number, y: number, radius: number, startAngle: number, endAngle: number, anticlockwise = false, overshoot = 0): number[] {
  const PI2 = Math.PI * 2;
  let sweep = endAngle - startAngle;
  if (anticlockwise) {
    if (sweep < -PI2) sweep = -PI2;
    else if (sweep > 0) sweep = -PI2 + (sweep % PI2);
  } else if (sweep > PI2) sweep = PI2;
  else if (sweep < 0) sweep = PI2 + (sweep % PI2);
  const n = arcSegments(radius, sweep), out: number[] = [];
  const at = (t: number) => { const a = startAngle + sweep * t; out.push(x + Math.cos(a) * radius, y + Math.sin(a) * radius); };
  for (let i = 0; i / n < 1 + overshoot; i++) at(i / n);
  at(1);
  return out;
}

/** `Phaser.WEBGL` (aquí sin importar Phaser). */
const WEBGL = 2;

/**
 * Si los arcos se escriben como puntos (graphics.ts): solo con WebGL y las figuras SDF apagadas
 * (`render: { sdfShapes: false }`), que vuelven a dar 100 puntos a cada arco. Con las SDF (las de fábrica desde Phaser
 * 4.3) Phaser reconoce círculos, arcos y rectángulos redondeados por sus comandos de arco y dibuja cada uno como un solo
 * quad; Canvas 2D usa `context.arc`. En los dos casos los arcos van tal cual.
 */
export function arcsAsPoints(renderer: { type: number; config?: { sdfShapes?: boolean } } | null | undefined): boolean {
  return !!renderer && renderer.type === WEBGL && renderer.config?.sdfShapes === false;
}
