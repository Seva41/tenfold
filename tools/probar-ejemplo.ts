// Juega el ejemplo básico en Chromium sin interfaz y guarda capturas: partida nueva, cofre, compañero que se une, bloque
// sobre la losa, la casa (descanso y guardado), el menú y el combate contra el jefe. Avisa si algo no pasó o si la página
// tuvo errores. Uso: npx tsx tools/probar-ejemplo.ts [carpeta]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out = process.argv[2] ?? 'ejemplo-capturas';
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ root: 'examples/basico', server: { port: 5301, strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors: string[] = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => localStorage.clear());
await page.goto('http://localhost:5301/?semilla=7');
await page.waitForFunction(() => (window as any).ejemplo?.interfaz()?.kit, null, { timeout: 15000 });

const fallas: string[] = [];
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'OK  ' : 'FALLA'} ${msg}`); if (!ok) fallas.push(msg); };
const estado = () => page.evaluate(() => { const p = (window as any).ejemplo.partida(); return { map: p.map, x: p.x, y: p.y, party: [...p.party], items: { ...p.items }, flags: { ...p.flags }, gold: p.gold }; });
const tecla = async (k: string, veces = 1, ms = 260) => { for (let i = 0; i < veces; i++) { await page.keyboard.press(k, { delay: 40 }); await page.waitForTimeout(ms); } };
const caminar = async (pasos: string) => { for (const p of pasos) await tecla({ U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }[p]!, 1, 280); };
let n = 0;
const foto = async (nombre: string) => { await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, '0')}-${nombre}.png`) }); };

await page.waitForTimeout(600);
await foto('inicio');
await tecla('Enter', 1, 500);                                   // cierra el aviso de controles
await page.waitForFunction(() => (window as any).ejemplo.mapa(), null, { timeout: 10000 });
await page.waitForTimeout(400);
await foto('aldea');

// Cofre en (6,11): desde (4,9), dos a la derecha, uno abajo y mirar abajo.
await caminar('RRDD');
await tecla('Enter', 1, 400); await foto('cofre'); await tecla('Enter', 1, 400);
check((await estado()).items.pocion === 2, 'el cofre da 2 pociones');

// Leo en (13,8): ir directo a su izquierda (el anciano camina al azar y podría cruzarse).
await page.evaluate(() => (window as any).ejemplo.mapa().transferTo(1, 12, 8, 'right'));
await page.waitForTimeout(700);
await tecla('Enter', 1, 400); await foto('leo'); await tecla('Enter', 2, 400);
check((await estado()).party.includes('leo'), 'Leo se une al equipo');

// Bloque en (14,6) a la losa (15,7): empujarlo a la derecha y después hacia abajo.
await caminar('UURRUR'); await caminar('D');
await page.waitForTimeout(400);
await foto('bloque');
check(!!(await estado()).flags.Puente, 'el bloque sobre la losa enciende «Puente»');

// Menú: objetos, formación y guardar.
await tecla('Escape', 1, 400); await foto('menu');
await tecla('Enter', 1, 500); await foto('objetos'); await tecla('Escape', 1, 400);
await tecla('ArrowDown', 1, 200); await tecla('Enter', 1, 500); await foto('formacion'); await tecla('Escape', 1, 400);
await tecla('ArrowDown', 3, 200); await tecla('Enter', 1, 1500);
await tecla('Escape', 1, 400);
check(await page.evaluate(() => !!localStorage.getItem('tenfold-ejemplo.1')), 'el menú guarda la partida');

// La casa: volver a la puerta (4,4) y descansar en la cama.
await page.evaluate(() => (window as any).ejemplo.mapa().transferTo(1, 4, 5, 'up'));
await page.waitForTimeout(700);
await caminar('U');
await page.waitForTimeout(800);
check((await estado()).map === 2, 'la puerta lleva a la casa');
await caminar('LLU'); await tecla('ArrowUp', 1, 200);
await tecla('Enter', 1, 500); await foto('casa'); await tecla('Enter', 1, 1800);

// El jefe: la roca ya no está; bajar por el camino del este hasta chocar con el Rey Slime.
await page.evaluate(() => (window as any).ejemplo.mapa().transferTo(1, 20, 11, 'down'));
await page.waitForTimeout(800);
await caminar('DD');
await page.waitForTimeout(600);
await tecla('Enter', 1, 500);                                   // su diálogo
await page.waitForTimeout(500);
await foto('combate');
for (let i = 0; i < 300 && (await page.evaluate(() => !!(window as any).ejemplo.mapa()?.busy)); i++) await tecla('Enter', 1, 220);
await foto('tras-combate');
const fin = await estado();
check(!!fin.flags.ReyVencido && fin.gold > 0, 'atacando sin parar, el equipo vence al Rey Slime y gana oro');
check(await page.evaluate(() => (window as any).ejemplo.partida().foes.slime_rey?.won === 1), 'el bestiario anota al Rey Slime vencido');

// El bestiario, desde el menú.
await tecla('Escape', 1, 400); await tecla('ArrowDown', 2, 200); await tecla('Enter', 1, 600); await foto('bestiario');
await tecla('Escape', 1, 400); await tecla('Escape', 1, 400);

check(!errors.length, `sin errores de página${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
await server.close();
if (fallas.length) process.exit(1);
