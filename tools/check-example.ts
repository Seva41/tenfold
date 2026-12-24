// Juega el ejemplo básico en Chromium sin interfaz y guarda capturas: la presentación, el título, partida nueva, cofre,
// compañero que se une, bloque sobre la losa y su cinemática, la casa (descanso y guardado), el menú, la depuración, el combate contra
// el jefe y Continuar desde el título. Después arma el juego en otras resoluciones (ancha, chica y vertical) y juega un
// combate en cada una. Avisa si algo no pasó o si la página tuvo errores.
// Uso: npx tsx tools/check-example.ts [carpeta]
import { openGame } from '../node/capture';

const out = process.argv[2] ?? 'example-shots';
const opts = { root: 'examples/basic', port: 5301, path: '/?seed=7', width: 960, height: 540, out, consoleErrors: true };

// La presentación solo sale para un jugador (con Playwright se salta): se mira aparte.
{
  const g = await openGame({ ...opts, asPlayer: true });
  await g.wait(1200);
  await g.shot('00-splash');
  await g.close();
}

const game = await openGame({ ...opts, storage: {} });
const { page, errors } = game;
await game.until(() => (window as any).example?.ui()?.kit);

const failures: string[] = [];
const check = (ok: boolean, msg: string) => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };
const state = () => page.evaluate(() => { const p = (window as any).example.save(); return { map: p.map, x: p.x, y: p.y, party: [...p.party], items: { ...p.items }, flags: { ...p.flags }, gold: p.gold }; });
const key = async (k: string, times = 1, ms = 260) => { for (let i = 0; i < times; i++) { await page.keyboard.press(k, { delay: 40 }); await page.waitForTimeout(ms); } };
const walk = async (steps: string) => { for (const p of steps) await key({ U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }[p]!, 1, 280); };
let n = 0;
const shot = (name: string) => game.shot(`${String(++n).padStart(2, '0')}-${name}`);

await page.waitForTimeout(600);
await shot('title');
await key('Enter', 1, 800);                                   // Nueva partida (sin partida guardada, es la primera)
await shot('start');
await key('Enter', 1, 500);                                   // cierra el aviso de controles
await page.waitForFunction(() => (window as any).example.map(), null, { timeout: 10000 });
await page.waitForTimeout(400);
await shot('village');

// Cofre en (6,11): desde (4,9), dos a la derecha, uno abajo y mirar abajo.
await walk('RRDD');
await key('Enter', 1, 400); await shot('chest'); await key('Enter', 1, 400);
check((await state()).items.potion === 2, 'the chest gives 2 potions');

// Leo en (13,8): ir directo a su izquierda (el anciano camina al azar y podría cruzarse).
await page.evaluate(() => (window as any).example.map().transferTo(1, 12, 8, 'right'));
await page.waitForTimeout(700);
await key('Enter', 1, 400); await shot('leo'); await key('Enter', 2, 400);
check((await state()).party.includes('leo'), 'Leo joins the party');

// Bloque en (14,6) a la losa (15,7): empujarlo a la derecha y después hacia abajo.
await walk('UURRUR'); await walk('D');
await page.waitForTimeout(400);
await shot('block');
check(!!(await state()).flags.Bridge, 'the block on the plate turns on "Bridge"');

// La roca vuela en una cinemática encima del mapa (en pausa) y al terminar se vuelve donde estaba.
const cutaway = () => page.evaluate(() => (window as any).example.cutaway());
await page.waitForFunction(() => (window as any).example.cutaway() > 1.6, null, { timeout: 10000 });
await shot('cutaway');
const before = await state();
await page.waitForFunction(() => !(window as any).example.map()?.busy && (window as any).example.map(), null, { timeout: 15000 });
await page.waitForTimeout(400);
const after = await state();
check(await cutaway() === null && after.map === before.map && after.x === before.x && after.y === before.y, 'the cutaway ends and the game goes back to the map');

// Menú: objetos, formación y guardar.
await key('Escape', 1, 400); await shot('menu');
await key('Enter', 1, 500); await shot('items'); await key('Escape', 1, 400);
await key('ArrowDown', 1, 200); await key('Enter', 1, 500); await shot('formation');
await key('ArrowLeft', 1, 200); await key('Enter', 1, 400); await shot('member'); await key('Escape', 1, 300); await key('Escape', 1, 400);
await key('ArrowDown', 3, 200); await key('Enter', 1, 1500);
await key('Escape', 1, 400);
check(await page.evaluate(() => !!localStorage.getItem('tenfold-example.1')), 'the menu saves the game');

// Depuración (F9): se abre y se cierra sin tocar la partida.
await key('F9', 1, 500); await shot('debug');
check(await page.evaluate(() => !!(window as any).example.map()?.busy), 'F9 opens the debug menu');
await key('Escape', 1, 400);

// La casa: volver a la puerta (4,4) y descansar en la cama.
await page.evaluate(() => (window as any).example.map().transferTo(1, 4, 5, 'up'));
await page.waitForTimeout(700);
await walk('U');
await page.waitForTimeout(800);
check((await state()).map === 2, 'the door leads to the house');
await walk('LLU'); await key('ArrowUp', 1, 200);
await key('Enter', 1, 500); await shot('house'); await key('Enter', 1, 1800);

// El jefe: la roca ya no está; bajar por el camino del este hasta chocar con el Rey Slime.
await page.evaluate(() => (window as any).example.map().transferTo(1, 20, 11, 'down'));
await page.waitForTimeout(800);
await walk('DD');
await page.waitForTimeout(600);
await key('Enter', 1, 500);                                   // su diálogo
await page.waitForTimeout(500);
await shot('battle');
for (let i = 0; i < 300 && (await page.evaluate(() => !!(window as any).example.map()?.busy)); i++) await key('Enter', 1, 220);
await shot('after-battle');
const end = await state();
check(!!end.flags.KingDefeated && end.gold > 0, 'attacking nonstop, the party beats the Slime King and earns gold');
check(await page.evaluate(() => (window as any).example.save().foes.slime_king?.won === 1), 'the bestiary records the Slime King as defeated');

// El bestiario, desde el menú.
await key('Escape', 1, 400); await key('ArrowDown', 2, 200); await key('Enter', 1, 600); await shot('bestiary');
await key('Escape', 1, 400); await key('Escape', 1, 400);

// Continuar: con la partida guardada, el título la ofrece primero y la carga.
await page.reload();
await game.until(() => (window as any).example?.ui()?.kit);
await page.waitForTimeout(800);
await shot('title-continue');
await key('Enter', 1, 500); await key('Enter', 1, 500); await key('Enter', 1, 1000);   // Continuar, ranura 1, Cargar
check(await page.evaluate(() => !!(window as any).example.map() && (window as any).example.save().party.includes('leo')), 'Continue loads the saved game');

// Un combate que falla a la mitad no deja el juego esperando: quien lo pidió recibe el error y la escena se cierra.
const broken = await page.evaluate(async () => {
  const ex = (window as any).example, scene = ex.map().scene.get('battle'), show = scene.show;
  scene.show = async () => { throw new Error('broken on purpose'); };
  const fight = ex.fight('slimes').then(() => 'finished', (e: Error) => e.message);
  const keys = setInterval(() => scene.input.keyboard?.emit('keydown', { key: 'Enter', repeat: false }), 150);
  const r = await Promise.race([fight, new Promise(res => setTimeout(() => res('still waiting'), 15000))]);
  clearInterval(keys); scene.show = show;
  return r;
});
await page.waitForTimeout(300);
check(broken === 'broken on purpose' && await page.evaluate(() => !(window as any).example.map().scene.isActive('battle') && !(window as any).example.map().busy), `a battle that breaks reports the error and closes (${broken})`);

// Otras resoluciones: el título, el mapa y un combate contra dos slimes (atacando sin parar) en cada una.
for (const [w, h] of [[1280, 720], [640, 360], [540, 960]] as const) {
  const g = await openGame({ ...opts, port: 5302, path: `/?seed=7&size=${w}x${h}`, width: w, height: h, storage: {} });
  await g.until(() => (window as any).example?.ui()?.kit);
  await g.wait(600);
  await g.press('Enter', 1, 800); await g.press('Enter', 1, 500);                 // Nueva partida y el aviso de controles
  await g.until(() => !!(window as any).example.map());
  await g.wait(300); await g.shot(`size-${w}x${h}-map`);
  void g.page.evaluate(() => (window as any).example.fight('slimes'));
  await g.wait(1500); await g.shot(`size-${w}x${h}-battle`);
  for (let i = 0; i < 200 && (await g.page.evaluate(() => !!(window as any).example.map()?.busy)); i++) await g.press('Enter', 1, 200);
  const ok = await g.page.evaluate(() => !(window as any).example.map()?.busy && (window as any).example.save().foes.slime?.won >= 1);
  check(ok && !g.errors.length, `at ${w}×${h}, title, map and a battle work${g.errors.length ? ': ' + g.errors.join(' | ') : ''}`);
  await g.close();
}

check(!errors.length, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await game.close();
if (failures.length) process.exit(1);
