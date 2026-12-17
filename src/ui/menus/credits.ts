// Créditos que suben sobre negro: cada línea con su estilo (título, encabezado, nombre…) y espacios entre bloques.
// {ok} los acelera (y otra vez los vuelve a su ritmo), {cancel} los salta; al llegar al final esperan una tecla.
import type Phaser from 'phaser';
import type { UiKit } from '../kit';

export interface CreditStyle {
  size: number; color: string; font?: string; bold?: boolean; gap?: number;
  /** Textura cargada que reemplaza al texto (un logo, por ejemplo): la línea dibuja la imagen, centrada, y no su texto. */
  image?: string;
  /** Escala de la imagen (1 si falta). */
  scale?: number;
}
/** Una línea (`[estilo, texto]`) o un espacio (`'gap'`). */
export type CreditLine = [kind: string, text: string] | 'gap';

export interface CreditsOptions {
  style(kind: string): CreditStyle;
  /** Píxeles por milisegundo, normal y acelerado. */
  speed?: number;
  fast?: number;
  background?: number;
  depth?: number;
  /** Alto de un espacio. */
  gap?: number;
}

export async function rollCredits(kit: UiKit, lines: CreditLine[], o: CreditsOptions) {
  const scene = kit.scene, W = kit.width, H = kit.height, depth = o.depth ?? 90;
  const slow = o.speed ?? 0.045, fast = o.fast ?? 0.16;
  const objs: Phaser.GameObjects.GameObject[] = [scene.add.rectangle(0, 0, W, H, o.background ?? 0x05070d, 1).setOrigin(0).setDepth(depth)];
  const roll = scene.add.container(0, H + 20).setDepth(depth + 1);
  objs.push(roll);
  let y = 0;
  for (const line of lines) {
    if (line === 'gap') { y += o.gap ?? 46; continue; }
    const [kind, text] = line, st = o.style(kind);
    const t = st.image && scene.textures.exists(st.image)
      ? scene.add.image(W / 2, y, st.image).setOrigin(0.5, 0).setScale(st.scale ?? 1)
      : scene.add.text(W / 2, y, text, { fontFamily: st.font ?? kit.font, fontSize: st.size, color: st.color, align: 'center', fontStyle: st.bold ? 'bold' : 'normal', wordWrap: { width: W - 160 } }).setOrigin(0.5, 0);
    roll.add(t);
    y += t.displayHeight + (st.gap ?? 10);
  }
  const end = -(y - H / 2 + 40);
  let speed = slow, skip = false, done = false;
  const keys = (async () => { while (!done) { const k = await kit.key(); if (done) return; if (k === 'cancel') { skip = true; return; } if (k === 'ok') speed = speed > slow + 0.005 ? slow : fast; } })();
  await new Promise<void>(res => {
    const tick = (_t: number, dt: number) => {
      roll.y = Math.max(end, roll.y - speed * dt);
      if (skip || roll.y <= end) { scene.events.off('update', tick); res(); }
    };
    scene.events.on('update', tick);
  });
  if (!skip) await kit.okOrCancel();
  done = true;
  void keys;
  objs.forEach(obj => obj.destroy());
}
