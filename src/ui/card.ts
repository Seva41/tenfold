// Ficha centrada sobre la pantalla oscurecida, con una etiqueta («TUTORIAL»), un título y líneas con viñeta (texto con
// color y botones). Espera aceptar o cancelar. Sirve en cualquier escena (también sobre un combate): recibe la escena
// y de dónde leer las teclas.
import type Phaser from 'phaser';
import { keyLine } from '../render/glyphs';
import { richText, richTextConfig } from '../render/richtext';
import { uiText } from '../text/locale';
import type { MenuKey } from './keys';

export interface CardOptions {
  title: string;
  lines: string[];
  /** Etiqueta antes del título (por defecto, la de los tutoriales). */
  chip?: string;
  /** Pie con botones (por defecto, «{ok} para seguir»). */
  foot?: string;
  /** Nombre del protagonista para `\N[1]`. */
  hero?: string;
  width?: number;
  depth?: number;
  font?: string;
  /** Colores: fondo, borde y etiqueta, texto y pie. */
  fill?: number;
  accent?: number;
  text?: string;
  hint?: string;
  /** Al abrir y al cerrar (sonidos). */
  onOpen?(): void;
  onClose?(): void;
}

/** Muestra la ficha y espera a que el jugador la cierre. */
export async function infoCard(scene: Phaser.Scene, key: () => Promise<MenuKey>, o: CardOptions) {
  const W = scene.scale.width, H = scene.scale.height, w = o.width ?? 720, pad = 28, depth = o.depth ?? 80;
  const font = o.font ?? richTextConfig.font, accent = o.accent ?? 0xffd25e;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject>(obj: T) => { objs.push(obj); return obj; };
  add(scene.add.rectangle(0, 0, W, H, 0x000000, 0.5).setOrigin(0));
  const title = add(scene.add.text(0, 0, o.title, { fontFamily: font, fontSize: 26, color: '#ffffff', fontStyle: 'bold' }));
  const chip = add(scene.add.text(0, 0, o.chip ?? uiText.tutorial.chip, { fontFamily: font, fontSize: 12, color: '#0b1222', fontStyle: 'bold', backgroundColor: `#${accent.toString(16).padStart(6, '0')}`, padding: { x: 8, y: 3 } }));
  const body = o.lines.map(l => { const r = richText(scene, l, 0, 0, { width: w - pad * 2 - 10, size: 18, lineH: 25, color: o.text ?? '#dfe6f5', status: true, hero: o.hero, bullet: '•  ' }); add(r.box); return r; });
  const foot = add(keyLine(scene, o.foot ?? uiText.tutorial.next, 0, 0, { font, size: 14, color: o.hint ?? '#9fb0d0', align: 'right' }));
  const h = pad + 34 + 14 + body.reduce((a, b) => a + b.height + 8, 0) + 30 + pad / 2;
  const x = (W - w) / 2, y = (H - h) / 2;
  const bg = scene.add.graphics().fillStyle(o.fill ?? 0x0b1222, 0.97).fillRoundedRect(x, y, w, h, 16).lineStyle(2.5, accent, 1).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, 16);
  objs.splice(1, 0, bg);
  chip.setPosition(x + pad, y + pad + 6);
  title.setPosition(x + pad + chip.width + 12, y + pad);
  let cy = y + pad + 48;
  for (const b of body) { b.box.setPosition(x + pad, cy); cy += b.height + 8; }
  foot.setPosition(x + w - pad, y + h - 26);
  // El fondo va justo encima del oscurecido y debajo del texto.
  objs.forEach((obj, i) => (obj as unknown as Phaser.GameObjects.Components.Depth).setDepth(depth + Math.min(i, 2) / 2));
  o.onOpen?.();
  for (;;) { const k = await key(); if (k === 'ok' || k === 'cancel') break; }
  o.onClose?.();
  objs.forEach(obj => obj.destroy());
}
