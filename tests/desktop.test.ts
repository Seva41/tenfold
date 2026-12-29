// Plantilla de escritorio: el protocolo app:// (desktop/main.cjs, `createServe`) sirve solo la carpeta del juego, con
// la política de contenido en el HTML y sin dejar que el navegador adivine el tipo. Corre en Node, sin Electron.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

type Serve = (r: Request) => Promise<Response>;
const { createServe, createCloseRequest, menuTemplate, DEFAULT_CSP } = createRequire(import.meta.url)('../desktop/main.cjs') as {
  createServe(dist: string, opts?: { csp?: string | false }): Serve;
  createCloseRequest(o: { send(): void; ask(signal: AbortSignal): Promise<boolean>; quit(): void; wait?: number }): { request(): void; settle(): void };
  menuTemplate(platform?: string): { role?: string; submenu?: { role?: string }[] }[] | null;
  DEFAULT_CSP: string;
};

let tmp: string, dist: string;
beforeAll(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tenfold-desktop-')));
  dist = path.join(tmp, 'dist');
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>juego</title>');
  fs.writeFileSync(path.join(dist, 'assets', 'main.js'), 'console.log(1)');
  fs.writeFileSync(path.join(tmp, 'secreto.txt'), 'no');
  fs.mkdirSync(path.join(tmp, 'dist2'));
  fs.writeFileSync(path.join(tmp, 'dist2', 'x.txt'), 'no');
  fs.symlinkSync(path.join(tmp, 'secreto.txt'), path.join(dist, 'enlace.txt'));
  fs.symlinkSync(path.join(dist, 'index.html'), path.join(dist, 'adentro.html'));
});
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

const get = (serve: Serve, url: string, method = 'GET') => serve(new Request(url, { method }));

describe('menú de la plantilla de escritorio', () => {
  it('sin Recargar ni zoom de página: borrarían el avance sin guardar', () => {
    for (const p of ['win32', 'linux']) expect(menuTemplate(p)).toBeNull();
    const roles = JSON.stringify(menuTemplate('darwin'));
    expect(roles).toContain('appMenu');   // Cmd+Q y Cmd+H
    expect(roles).not.toMatch(/reload|viewMenu|zoomIn|resetZoom|devTools/i);
  });
});

describe('cerrar la ventana con la página sin responder', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  /** El aviso del sistema de mentira: se contesta con `answer` y, al abortarlo, vale como cancelado. */
  const setup = () => {
    const s = { sent: 0, asked: 0, quits: 0, withdrawn: 0, answer: (_leave: boolean) => {} };
    const closing = createCloseRequest({
      send: () => { s.sent++; }, quit: () => { s.quits++; }, wait: 2000,
      ask: signal => new Promise(resolve => {
        s.asked++; s.answer = resolve;
        signal.addEventListener('abort', () => { s.withdrawn++; resolve(false); });
      }),
    });
    return { s, closing };
  };

  it('si contesta a tiempo no hay aviso ni se cierra', async () => {
    const { s, closing } = setup();
    closing.request();
    await vi.advanceTimersByTimeAsync(1900);
    closing.settle();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s).toMatchObject({ sent: 1, asked: 0, quits: 0 });
  });

  it('si no contesta pregunta en vez de cerrar, y solo sale si el jugador lo elige', async () => {
    const { s, closing } = setup();
    closing.request();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s).toMatchObject({ asked: 1, quits: 0 });
    s.answer(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.quits).toBe(1);
  });

  it('esperar deja el juego abierto; cerrar otra vez vuelve a preguntar sin repetir el pedido', async () => {
    const { s, closing } = setup();
    closing.request();
    await vi.advanceTimersByTimeAsync(2000);
    closing.request();   // con el aviso abierto
    s.answer(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s).toMatchObject({ sent: 1, asked: 1, quits: 0 });
    closing.request();
    await vi.advanceTimersByTimeAsync(2000);
    expect(s).toMatchObject({ sent: 1, asked: 2, quits: 0 });
  });

  it('si contesta con el aviso abierto, el aviso se retira y no vale lo que se elija; el próximo cierre empieza de cero', async () => {
    const { s, closing } = setup();
    closing.request();
    await vi.advanceTimersByTimeAsync(2000);
    s.answer(true); closing.settle();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s).toMatchObject({ asked: 1, withdrawn: 1, quits: 0 });
    closing.request();
    expect(s.sent).toBe(2);
  });
});

describe('protocolo app:// de la plantilla de escritorio', () => {
  it('sirve el HTML con la política de contenido y sin adivinar tipos', async () => {
    const serve = createServe(dist);
    const r = await get(serve, 'app://game/index.html');
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('juego');
    expect(r.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(r.headers.get('content-security-policy')).toBe(DEFAULT_CSP);
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    const js = await get(serve, 'app://game/assets/main.js');
    expect(js.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(js.headers.get('content-security-policy')).toBeNull();
    expect(js.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('un SVG también lleva la política: abierto como documento, puede correr código', async () => {
    fs.writeFileSync(path.join(dist, 'figura.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const r = await get(createServe(dist), 'app://game/figura.svg');
    expect(r.headers.get('content-type')).toBe('image/svg+xml');
    expect(r.headers.get('content-security-policy')).toBe(DEFAULT_CSP);
  });

  it('la política de fábrica no deja código, marcos, formularios ni <base> de afuera, ni HTML escrito como texto', () => {
    for (const d of ["script-src 'self'", "object-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'",
      "require-trusted-types-for 'script'", "trusted-types 'none'"]) expect(DEFAULT_CSP).toContain(d);
    expect(DEFAULT_CSP).not.toMatch(/unsafe-(inline|eval)/);
  });

  it('otra política o ninguna', async () => {
    expect((await get(createServe(dist, { csp: "default-src 'none'" }), 'app://game/index.html')).headers.get('content-security-policy')).toBe("default-src 'none'");
    expect((await get(createServe(dist, { csp: false }), 'app://game/index.html')).headers.get('content-security-policy')).toBeNull();
  });

  it('nada fuera de la carpeta del juego', async () => {
    const serve = createServe(dist);
    for (const url of [
      'app://game/../secreto.txt', 'app://game/%2e%2e/secreto.txt', 'app://game/..%2fsecreto.txt', 'app://game/..%5csecreto.txt',
      'app://game/%2e%2e%2fdist2%2fx.txt', 'app://game/', 'app://game/assets', 'app://otro/index.html', 'app://game/%E0%A4%A',
      'app://game/index.html%00.png',
    ]) {
      const r = await get(serve, url);
      expect(r.status, url).toBeGreaterThanOrEqual(400);
      expect(await r.text(), url).toBe('');
    }
  });

  it('un enlace simbólico no lleva afuera, pero puede apuntar a otro archivo del juego', async () => {
    const serve = createServe(dist);
    expect((await get(serve, 'app://game/enlace.txt')).status).toBe(404);
    expect((await get(serve, 'app://game/adentro.html')).status).toBe(200);
  });

  it('solo GET y HEAD', async () => {
    const serve = createServe(dist);
    expect((await get(serve, 'app://game/index.html', 'POST')).status).toBe(405);
    const head = await get(serve, 'app://game/index.html', 'HEAD');
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });
});
