// Logo de Tenfold Engine: un abanico de diez pliegues («ten fold»), plano y en dos tonos, sobre una insignia oscura.
// Los pliegues se juntan en un vértice, sin pieza en el eje. Escribe src/brand/logo.svg (vectorial) y los PNG
// de 512, 256, 128 y 64 px (dibujados por Chromium a partir del SVG).
//   npx tsx tools/logo.ts [--preview=<png>]   (la vista previa lo muestra en varios tamaños y junto al nombre)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src/brand');
const S = 512;

const BG = '#16121f';
const LIGHT = '#ffa04a';
const DARK = '#e0602f';

const FOLDS = 10;
/** Vértice del abanico (abajo al centro), apertura en grados a cada lado de la vertical, y radios de crestas y valles. */
const PIVOT = { x: 256, y: 364 };
const SPREAD = 72;
const RIDGE = 236, VALLEY = 188;

const f = (n: number) => n.toFixed(1);
const at = (deg: number, r: number) => {
  const a = (deg - 90) * Math.PI / 180;
  return [PIVOT.x + r * Math.cos(a), PIVOT.y + r * Math.sin(a)];
};

/** Los diez pliegues, en dos tonos alternados, con el borde en zigzag (cresta y valle) como papel plegado. */
function svg(): string {
  const edges = Array.from({ length: FOLDS + 1 }, (_, i) => at(-SPREAD + (2 * SPREAD * i) / FOLDS, i % 2 ? VALLEY : RIDGE));
  const folds = Array.from({ length: FOLDS }, (_, i) => {
    const [a, b] = [edges[i], edges[i + 1]];
    return `<path d="M${f(PIVOT.x)} ${f(PIVOT.y)} L${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])} Z" fill="${i % 2 ? DARK : LIGHT}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <rect width="${S}" height="${S}" rx="112" fill="${BG}"/>
  ${folds.join('\n  ')}
</svg>
`;
}

const preview = process.argv.find(a => a.startsWith('--preview='))?.slice(10);
fs.mkdirSync(OUT, { recursive: true });
const source = svg();
fs.writeFileSync(path.join(OUT, 'logo.svg'), source);

const browser = await chromium.launch();
const page = await browser.newPage();
const uri = `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
for (const size of [512, 256, 128, 64]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent"><img src="${uri}" width="${size}" height="${size}"></body></html>`);
  await page.locator('img').screenshot({ path: path.join(OUT, `logo-${size}.png`), omitBackground: true });
}
if (preview) {
  const row = (bg: string, color: string) => `<div style="display:flex;gap:24px;align-items:center;padding:20px 24px;background:${bg};color:${color}">
    ${[192, 96, 48, 24].map(s => `<img src="${uri}" width="${s}" height="${s}">`).join('')}
    <span style="font:bold 30px 'Trebuchet MS'">Tenfold <span style="color:${LIGHT}">Engine</span></span></div>`;
  await page.setViewportSize({ width: 820, height: 300 });
  await page.setContent(`<html><body style="margin:0">${row('#f2efe8', BG)}${row('#07060d', '#ffffff')}</body></html>`);
  await page.screenshot({ path: preview, fullPage: true });
}
await browser.close();
console.log(`Logo en ${path.relative(ROOT, OUT)}: logo.svg y logo-{512,256,128,64}.png`);
