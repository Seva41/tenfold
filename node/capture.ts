// Capturas y pruebas de un juego en Chromium sin interfaz: levanta Vite sin recarga en caliente (si no, una herramienta
// que reescribe un archivo del juego recargaría la página a mitad de la prueba), abre el juego, junta los errores de la
// página y da ayudas para apretar teclas, esperar y sacar capturas. Corre en Node; necesita `playwright` y `vite`
// (y una vez `npx playwright install chromium`).
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';

export interface CaptureOptions {
  /** Carpeta del proyecto de Vite (por defecto, la actual). */
  root?: string;
  port?: number;
  /** Ruta y parámetros de la página (`/?semilla=7`). */
  path?: string;
  width?: number;
  height?: number;
  /** Carpeta de las capturas (se crea si falta). */
  out?: string;
  /** `localStorage` antes de que cargue la página por primera vez: se borra y se escriben estas claves (partidas, ajustes). */
  storage?: Record<string, string>;
  /**
   * Hace como si no fuera una prueba (`navigator.webdriver` en false): las escenas que se saltan en las pruebas, como
   * la presentación, se ven.
   */
  asPlayer?: boolean;
  /** También cuenta como error lo que la página escribe con `console.error`. */
  consoleErrors?: boolean;
}

export interface Capture {
  page: Page;
  browser: Browser;
  server: ViteDevServer;
  /** Errores de la página hasta ahora. */
  errors: string[];
  /** Aprieta una tecla `times` veces, con `gap` ms entre una y otra. */
  press(key: string, times?: number, gap?: number): Promise<void>;
  /** Aprieta una lista de teclas (por ejemplo, de `--keys=ArrowDown,Enter`). */
  keys(list: string[], gap?: number): Promise<void>;
  /** Mantiene una tecla `ms` milisegundos. */
  hold(key: string, ms: number): Promise<void>;
  wait(ms: number): Promise<void>;
  /** Espera a que una expresión de la página sea verdadera. */
  until(fn: string | (() => unknown), timeout?: number): Promise<void>;
  /** Guarda una captura como `<out>/<nombre>.png` y devuelve la ruta. */
  shot(name: string): Promise<string>;
  close(): Promise<void>;
}

/** Abre el juego en Chromium sin interfaz. */
export async function openGame(o: CaptureOptions = {}): Promise<Capture> {
  const port = o.port ?? 5199, out = o.out ?? '.';
  fs.mkdirSync(out, { recursive: true });
  const server = await createServer({ root: o.root, server: { port, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: o.width ?? 1152, height: o.height ?? 648 } });
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  if (o.consoleErrors) page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // Como texto: tsx agrega ayudas (`__name`) a las funciones, que en la página no existen.
  if (o.asPlayer) await page.addInitScript({ content: "Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })" });
  // Solo al abrir: una recarga conserva lo que el juego guardó (sessionStorage marca que ya se hizo).
  if (o.storage) await page.addInitScript({ content: `if (!sessionStorage.getItem('tenfold.capture')) { sessionStorage.setItem('tenfold.capture', '1'); localStorage.clear(); for (const [k, v] of Object.entries(${JSON.stringify(o.storage)})) localStorage.setItem(k, v); }` });
  // La dirección que Vite informa: según la configuración escucha en localhost o en 127.0.0.1.
  const base = (server.resolvedUrls?.local[0] ?? `http://localhost:${port}/`).replace(/\/$/, '');
  await page.goto(`${base}${o.path ?? '/'}`);
  const wait = (ms: number) => page.waitForTimeout(ms);
  const press = async (key: string, times = 1, gap = 120) => { for (let i = 0; i < times; i++) { await page.keyboard.press(key, { delay: 40 }); await wait(gap); } };
  return {
    page, browser, server, errors, wait, press,
    keys: async (list, gap = 180) => { for (const k of list) await press(k, 1, gap); },
    hold: async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); await wait(250); },
    until: async (fn, timeout = 15000) => { await page.waitForFunction(fn, null, { timeout }); },
    shot: async name => { const file = path.join(out, `${name}.png`); await page.screenshot({ path: file }); return file; },
    close: async () => { await browser.close(); await server.close(); },
  };
}

/** Argumentos de una herramienta: `--clave=valor`, banderas `--clave` y el resto en orden. */
export function parseArgs(argv = process.argv.slice(2)) {
  const opts: Record<string, string> = {}, flags = new Set<string>(), rest: string[] = [];
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (!m) rest.push(a);
    else if (m[2] === undefined) flags.add(m[1]);
    else opts[m[1]] = m[2];
  }
  return { opts, flags, rest, list: (k: string) => opts[k]?.split(',').filter(Boolean) ?? [] };
}
