// Bestiario: a la izquierda la lista de todos los enemigos (los que no se han enfrentado salen como «???»), con cuánto
// se sabe de cada uno; a la derecha la ficha del resaltado (retrato, datos, filas de lo descubierto y una barra de
// conocimiento). Arriba, el avance total. Arriba y abajo eligen; izquierda y derecha pasan de a una página. Lo que se
// sabe lo calcula el juego (por ejemplo, con `createBestiary`: battle/bestiary.ts).
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';
import { hex } from './common';

export interface BestiaryDetail {
  /** Subtítulo en cursiva bajo el nombre. */
  title?: string;
  /** Rango (por ejemplo «JEFE») con su color. */
  rank?: [string, string];
  /** Líneas junto al retrato: texto, color y tamaño. */
  facts: [string, string, number][];
  /** Filas a todo el ancho: título y partes con su color (se parten si no caben). */
  rows: { title: string; parts: [string, string][] }[];
  /** Cuánto se sabe (0 a 1). */
  done: number;
}

export interface BestiaryStore {
  count: number;
  /** Fila de la lista: el nombre (si se conoce), su color y cuánto se sabe (0 a 1). */
  entry(i: number): { name: string; color: string; known: boolean; done: number };
  progress(): { seen: number; total: number; complete: number; pct: number };
  /** Ficha del resaltado (null si no se conoce). */
  detail(i: number): (BestiaryDetail & { name: string }) | null;
  /** Retrato centrado en un cuadro de `size` con la esquina en (x, y). */
  portrait?(i: number, x: number, y: number, size: number): Phaser.GameObjects.GameObject | null;
}

export interface BestiaryOptions {
  /** Entrada resaltada al abrir; `onMove` avisa al cambiar (para recordarla). */
  at?: number;
  onMove?(i: number): void;
  /** Colores del avance (en curso y completo) y del fondo de su barra. */
  progressColor?: number;
  track?: number;
}

export async function bestiaryView(kit: UiKit, store: BestiaryStore, o: BestiaryOptions = {}) {
  const { theme } = kit, c = theme.colors, f = theme.fill, scene = kit.scene, t = uiText.bestiary;
  const W = kit.width, H = kit.height, accent = hex(c.accent), going = o.progressColor ?? 0x6fd0a0, track = o.track ?? 0x24304c;
  const PW = W - 80, PH = H - 80, ROWS = 12, RH = 36, LY = 96, DX = 440, DW = PW - DX - 28, n = store.count;
  const prog = store.progress();
  const shade = kit.shade();
  const root = kit.panel(40, 40, PW, PH);
  root.add(kit.label(t.title, c.accent, 26).setPosition(24, 16));
  root.add(kit.label(t.progress(prog.seen, prog.total, prog.complete), c.hint, 17).setPosition(PW - 200, 24).setOrigin(1, 0));
  root.add(kit.label(`${prog.pct} %`, prog.pct === 100 ? c.accent : c.text, 26).setPosition(PW - 24, 16).setOrigin(1, 0));
  const bar = scene.add.graphics();
  bar.fillStyle(track, 1).fillRoundedRect(24, 58, PW - 48, 10, 5);
  if (prog.pct) bar.fillStyle(prog.pct === 100 ? accent : going, 1).fillRoundedRect(24, 58, Math.max(10, (PW - 48) * prog.pct / 100), 10, 5);
  bar.lineStyle(1.5, f.line, 1).lineBetween(DX - 20, 86, DX - 20, PH - 50);
  root.add(bar);
  root.add(kit.keyLabel(t.hint, c.hint, 16, 24, PH - 36));
  const dyn = scene.add.container(40, 40);
  const digits = String(n).length;
  let sel = Math.min(o.at ?? 0, n - 1), top = Math.max(0, sel - Math.floor(ROWS / 2));

  const entry = (i: number, x: number, y: number, w: number) => {
    const d = store.detail(i), P = 150;
    dyn.add(scene.add.graphics().fillStyle(f.track, 1).fillRoundedRect(x, y, P, P, 10).lineStyle(2, 0x3a4d78, 1).strokeRoundedRect(x, y, P, P, 10));
    const art = d ? store.portrait?.(i, x, y, P) ?? null : null;
    if (art) dyn.add(art);
    else dyn.add(kit.label('?', d ? c.hint : '#4a5672', 72).setPosition(x + P / 2, y + P / 2).setOrigin(0.5));
    const tx = x + P + 20, tw = w - P - 20;
    if (!d) {
      dyn.add(kit.label(t.unknown, c.dim, 26).setPosition(tx, y));
      dyn.add(kit.para(t.unknownText, tx, y + 44, tw, c.hint, 18));
      return;
    }
    let ty = y;
    dyn.add(kit.label(d.name, c.text, 26).setPosition(tx, ty)); ty += 36;
    if (d.title) { const s = kit.para(d.title, tx, ty, tw, c.soft, 17, { fontStyle: 'italic' }); dyn.add(s); ty += s.height + 6; }
    if (d.rank) { dyn.add(kit.label(d.rank[0], d.rank[1], 15).setPosition(tx, ty + 2)); ty += 26; }
    d.facts.forEach(([s, color, size], k) => {
      dyn.add(kit.label(s, color, size).setPosition(tx, ty));
      if (k < d.facts.length - 1) ty += 28;
    });
    let ly = Math.max(y + P + 18, ty + 36);
    for (const r of d.rows) {
      const head = kit.label(r.title, c.accent, 18).setPosition(x, ly);
      dyn.add(head);
      const left = x + 150, colW = w - 150;
      let cx = left, extra = 0;
      for (const [text, color] of r.parts) {
        // Una parte más ancha que la columna se corta en líneas; una que no cabe en lo que queda de la línea, baja.
        const l = kit.para(text, cx, ly, colW, color, 18);
        if (cx > left && cx + l.width > left + colW) { cx = left; ly += 26 + extra; extra = 0; l.setPosition(cx, ly); }
        dyn.add(l); cx += l.width + 14;
        extra = Math.max(extra, l.height - head.height);
      }
      ly += extra;
      ly += 30;
    }
    const pct = Math.round(d.done * 100);
    dyn.add(kit.label(t.knowledge, c.accent, 18).setPosition(x, ly));
    const g = scene.add.graphics();
    g.fillStyle(track, 1).fillRoundedRect(x + 150, ly + 6, 220, 10, 5);
    g.fillStyle(pct >= 100 ? accent : going, 1).fillRoundedRect(x + 150, ly + 6, Math.max(10, 220 * pct / 100), 10, 5);
    dyn.add([g, kit.label(pct >= 100 ? '100 %  ★' : `${pct} %`, pct >= 100 ? c.accent : c.body, 18).setPosition(x + 384, ly)]);
  };

  try {
    for (;;) {
      if (sel < top) top = sel;
      if (sel >= top + ROWS) top = sel - ROWS + 1;
      top = Math.max(0, Math.min(top, n - ROWS));
      dyn.removeAll(true);
      for (let k = 0; k < Math.min(ROWS, n - top); k++) {
        const i = top + k, y = LY + k * RH, e = store.entry(i), on = i === sel;
        if (on) dyn.add(scene.add.graphics().fillStyle(f.select, 0.9).fillRoundedRect(18, y - 4, DX - 56, RH - 2, 8));
        if (on) dyn.add(kit.label(theme.cursor, c.accent, 18).setPosition(24, y + 2));
        dyn.add(kit.label(String(i + 1).padStart(digits, '0'), c.dim, 16).setPosition(48, y + 4));
        dyn.add(kit.label(e.known ? e.name : t.unknown, e.known ? e.color : c.dim, 20).setPosition(92, y));
        if (e.known) dyn.add(e.done >= 1 ? kit.label('★', c.accent, 18).setPosition(DX - 50, y + 2).setOrigin(1, 0)
          : kit.label(`${Math.round(e.done * 100)} %`, c.faint, 15).setPosition(DX - 50, y + 5).setOrigin(1, 0));
      }
      if (top > 0) dyn.add(kit.label('▲', c.hint, 14).setPosition(DX - 40, LY - 18));
      if (top + ROWS < n) dyn.add(kit.label('▼', c.hint, 14).setPosition(DX - 40, LY + ROWS * RH - 6));
      entry(sel, DX, LY, DW);
      const k = await kit.key();
      if (k === 'up') { sel = (sel + n - 1) % n; kit.sound('cursor'); }
      else if (k === 'down') { sel = (sel + 1) % n; kit.sound('cursor'); }
      else if (k === 'left' || k === 'right') {
        sel = Math.max(0, Math.min(n - 1, sel + (k === 'left' ? -ROWS : ROWS)));
        top = Math.max(0, Math.min(n - ROWS, top + (k === 'left' ? -ROWS : ROWS)));
        kit.sound('cursor');
      } else if (k === 'cancel') { kit.sound('cancel'); return; }
      o.onMove?.(sel);
    }
  } finally { dyn.destroy(); root.destroy(); shade.destroy(); }
}
