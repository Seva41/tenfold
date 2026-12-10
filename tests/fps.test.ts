// Contador de fps del menú de depuración (src/render/fps.ts): la frecuencia de la pantalla se detecta sola.
import { describe, expect, it } from 'vitest';
import { detectRefresh, fpsGrade, holdRefresh } from '../src/render/fps';

/** Intervalos entre cuadros de una pantalla de `hz` con algo de ruido, como los da requestAnimationFrame. */
function frames(hz: number, n = 120, jitter = 0.04, seed = 1) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, () => (1000 / hz) * (1 + (rand() * 2 - 1) * jitter));
}

describe('contador de fps', () => {
  it('detecta las pantallas de 30, 60, 120 y 144 Hz', () => {
    for (const hz of [30, 60, 120, 144]) expect(detectRefresh(frames(hz))).toBe(hz);
  });

  it('también las de 75, 90, 165 y 240 Hz', () => {
    for (const hz of [75, 90, 165, 240]) expect(detectRefresh(frames(hz))).toBe(hz);
  });

  it('no confunde cuadros perdidos con una pantalla más lenta', () => {
    // 144 Hz con un cuadro de cada cuatro atrasado al doble: sigue siendo 144 Hz.
    const iv = frames(144).map((d, i) => (i % 4 === 0 ? d * 2 : d));
    expect(detectRefresh(iv)).toBe(144);
  });

  it('ignora las pausas (pestaña escondida, carga de un mapa)', () => {
    expect(detectRefresh([...frames(60, 60), 450, 1200, 3000])).toBe(60);
  });

  it('espera a tener suficientes cuadros', () => {
    expect(detectRefresh(frames(60, 10))).toBeNull();
  });

  it('una frecuencia rara se redondea en vez de forzarla a una común', () => {
    expect(detectRefresh(frames(50, 120, 0.005))).toBe(50);
  });

  it('si el juego no alcanza a la pantalla, sigue mostrando la frecuencia de la pantalla', () => {
    // 144 Hz: primero va bien; después el juego se pone lento y los cuadros llegan cada cuatro refrescos (36 fps).
    const slow = frames(144).map(d => d * 4);
    expect(detectRefresh(slow)).toBeLessThan(40);
    let shown = holdRefresh(null, detectRefresh(frames(144)), 0);
    shown = holdRefresh(shown, detectRefresh(slow), 5000);
    expect(shown?.hz).toBe(144);
    expect(fpsGrade(36, shown!.hz)).toBe('bajo');
  });

  it('toma una frecuencia más baja si se mantiene (la ventana pasó a otra pantalla)', () => {
    let shown = holdRefresh(null, 144, 0);
    shown = holdRefresh(shown, 60, 40000);
    expect(shown?.hz).toBe(144);
    shown = holdRefresh(shown, 60, 61000);
    expect(shown?.hz).toBe(60);
    // Una más alta se toma de inmediato.
    expect(holdRefresh(shown, 120, 61100)?.hz).toBe(120);
  });

  it('el color compara los fps con la frecuencia de la pantalla', () => {
    expect(fpsGrade(30, 30)).toBe('bien');
    expect(fpsGrade(59, 60)).toBe('bien');
    expect(fpsGrade(140, 144)).toBe('bien');
    expect(fpsGrade(60, 144)).toBe('bajo');
    expect(fpsGrade(100, 120)).toBe('medio');
    expect(fpsGrade(40, 60)).toBe('bajo');
  });
});
