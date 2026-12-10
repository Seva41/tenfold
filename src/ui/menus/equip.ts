// Equipamiento. Arriba, las caras del grupo (izquierda y derecha cambian de integrante). Debajo, un carrusel por espacio
// (arma, armadura, accesorio…) con lo que tiene para ponerse, «Nada» primero: arriba y abajo cambian de espacio,
// izquierda y derecha pasan por las tarjetas y a la derecha se ve cómo quedarían sus estadísticas con la resaltada. La
// que lleva puesta tiene borde verde; ▲ o ▼ en una tarjeta dice si en total es mejor o peor que lo puesto.
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';
import { diffColor, hex } from './common';

export interface EquipStore {
  /** Integrantes que se pueden equipar, en orden. */
  members: string[];
  /** Espacios, en orden, con su nombre. */
  slots: { id: string; name: string }[];
  /** Estadísticas que se muestran (las de `current` sin máximo, salvo las de `gauge`). */
  stats: { key: string; label: string; color?: string }[];
  /** Lo que puede ponerse en un espacio, `null` («Nada») primero, en el orden en que se muestra. */
  options(who: string, slot: string): (string | null)[];
  worn(who: string, slot: string): string | null;
  /** Estadísticas con lo puesto, o con `item` en `slot` en vez de lo que lleva. */
  statsOf(who: string, change?: { slot: string; item: string | null }): Record<string, number>;
  /** Valor actual de una estadística con máximo (Vida, Magia): se muestra `actual/máximo` cuando no se compara. */
  gauge?(who: string, key: string): number | undefined;
  /** Cuánto vale un objeto en total (para ▲ y ▼). */
  score(id: string | null): number;
  name(id: string): string;
  /** Color del nombre de un objeto de equipo. */
  color?: string;
  /** Cuántos hay en la mochila. */
  count(id: string): number;
  icon?(id: string, x: number, y: number, scale: number): Phaser.GameObjects.GameObject | null;
  /** Cara del integrante, con la esquina arriba a la izquierda en (x, y). */
  face?(id: string, x: number, y: number, size: number): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | null;
  memberName(id: string): string;
  level(id: string): number;
  /** Línea bajo el nombre (nivel y rol). */
  subtitle(id: string): string;
  /** Está en la reserva (se marca sobre su cara). */
  inReserve?(id: string): boolean;
  /** Qué hace un objeto (texto con color). */
  describe(id: string): string;
  /** Lo que se lee abajo a la derecha mientras se eligen integrantes (por ejemplo, la experiencia que falta). */
  idle(who: string): string;
  /** Pone `item` (o nada) en el espacio. */
  equip(who: string, slot: string, item: string | null): void;
}

/** `want`: abre con ese objeto resaltado en el primer integrante que pueda usarlo (desde el inventario). */
export async function equipMenu(kit: UiKit, store: EquipStore, want?: string) {
  const { theme } = kit, c = theme.colors, f = theme.fill, scene = kit.scene, t = uiText.equip;
  const accent = hex(c.accent), W = kit.width, H = kit.height;
  const SLOTS = store.slots.map(s => s.id), members = store.members;
  const PW = W - 80, PH = H - 80, RX = 696, CX0 = 34, CW = 116, CH = 108, GAP = 10, SHOW = 5;
  const rowY = (r: number) => 108 + r * 142;
  const wornIndex = (who: string, r: number) => Math.max(0, store.options(who, SLOTS[r]).indexOf(store.worn(who, SLOTS[r])));
  let mi = 0, row = -1, wantSlot = -1;
  if (want) {
    const w = want;
    const k = members.findIndex(m => SLOTS.some(sl => store.options(m, sl).includes(w)));
    if (k >= 0) { mi = k; wantSlot = SLOTS.findIndex(sl => store.options(members[k], sl).includes(w)); row = wantSlot; } else want = undefined;
  }
  const browse = SLOTS.map(() => 0);
  const resetBrowse = () => SLOTS.forEach((sl, r) => {
    const opts = store.options(members[mi], sl);
    browse[r] = want && r === wantSlot && opts.includes(want) ? opts.indexOf(want) : wornIndex(members[mi], r);
  });
  resetBrowse();
  const shade = kit.shade();
  const root = kit.panel(40, 40, PW, PH);
  const dyn = scene.add.container(40, 40);
  const itemColor = store.color ?? c.text;
  try {
    for (;;) {
      const who = members[mi], cur = store.statsOf(who);
      const opts = SLOTS.map(sl => store.options(who, sl));
      const hi = row >= 0 ? opts[row][browse[row]] : undefined;
      const changing = row >= 0 && hi !== store.worn(who, SLOTS[row]);
      const preview = changing ? store.statsOf(who, { slot: SLOTS[row], item: hi ?? null }) : null;
      dyn.removeAll(true);

      // Caras del grupo.
      members.forEach((id, k) => {
        const x = 24 + k * 80, on = k === mi, g = scene.add.graphics();
        if (on) g.fillStyle(row < 0 ? f.select : f.selectIdle, 1).fillRoundedRect(x - 5, 10, 72, 86, 10)
          .lineStyle(3, row < 0 ? accent : f.edge, 1).strokeRoundedRect(x - 5, 10, 72, 86, 10);
        dyn.add(g);
        const face = store.face?.(id, x, 14, 62);
        if (face) dyn.add(face.setAlpha(on ? 1 : 0.5));
        dyn.add(kit.label(uiText.level(store.level(id)), on ? c.text : c.faint, 13).setPosition(x + 31, 77).setOrigin(0.5, 0));
        if (store.inReserve?.(id)) dyn.add(kit.label(t.reserve, c.hint, 11).setPosition(x + 31, 0).setOrigin(0.5, 0));
      });
      dyn.add(scene.add.graphics().lineStyle(1.5, f.line, 1).lineBetween(20, 102, PW - 20, 102).lineBetween(RX - 22, 112, RX - 22, PH - 44));

      // Un carrusel por espacio.
      store.slots.forEach((sl, r) => {
        const y = rowY(r), focus = r === row, o = opts[r], worn = store.worn(who, sl.id);
        const b = focus ? browse[r] : wornIndex(who, r);
        dyn.add(kit.label(sl.name, focus ? c.accent : c.soft, 19).setPosition(CX0, y));
        if (focus) dyn.add(kit.label(theme.cursor, c.accent, 17).setPosition(CX0 - 22, y + 1));
        const start = Math.max(0, Math.min(b - 2, o.length - SHOW));
        o.slice(start, start + SHOW).forEach((id, k) => {
          const i = start + k, sel = focus && i === b, isWorn = id === worn;
          const card = scene.add.container(CX0 + k * (CW + GAP), y + 28).setAlpha(focus || isWorn ? 1 : 0.45);
          const g = scene.add.graphics();
          g.fillStyle(sel ? f.select : f.card, 1).fillRoundedRect(0, 0, CW, CH, 10);
          g.lineStyle(sel ? 3 : 2, sel ? accent : isWorn ? f.good : f.line, 1).strokeRoundedRect(0, 0, CW, CH, 10);
          card.add(g);
          if (id) { const ic = store.icon?.(id, CW / 2, 36, 2.5); if (ic) card.add(ic); }
          else card.add(kit.label('∅', c.dim, 30).setPosition(CW / 2, 36).setOrigin(0.5));
          card.add(scene.add.text(CW / 2, 68, id ? store.name(id) : uiText.nothing, { fontFamily: kit.font, fontSize: 14, color: id ? itemColor : c.hint, align: 'center', wordWrap: { width: CW - 10 } }).setOrigin(0.5, 0).setLineSpacing(-3));
          if (isWorn) { if (id) card.add(kit.label(t.worn, c.good, 12).setPosition(8, 5)); }
          else {
            const d = store.score(id) - store.score(worn);
            if (d) card.add(kit.label(d > 0 ? '▲' : '▼', d > 0 ? c.good : c.bad, 15).setPosition(CW - 8, 4).setOrigin(1, 0));
            if (id && store.count(id) > 1) card.add(kit.label(uiText.count(store.count(id)), c.soft, 12).setPosition(8, 5));
          }
          dyn.add(card);
        });
        const cy = y + 28 + CH / 2;
        if (start > 0) dyn.add(kit.label('◀', c.hint, 16).setPosition(CX0 - 20, cy).setOrigin(0, 0.5));
        if (start + SHOW < o.length) dyn.add(kit.label('▶', c.hint, 16).setPosition(CX0 + SHOW * (CW + GAP) - GAP + 6, cy).setOrigin(0, 0.5));
        if (o.length === 1) dyn.add(kit.label(t.noneFor, c.dim, 16).setPosition(CX0 + CW + 20, cy).setOrigin(0, 0.5));
      });

      // A la derecha: quién es y sus estadísticas (con lo resaltado, cuánto quedaría).
      dyn.add(kit.label(store.memberName(who), c.text, 26).setPosition(RX, 108));
      dyn.add(kit.para(store.subtitle(who), RX, 142, PW - RX - 24, c.hint, 16));
      store.stats.forEach((s, n) => {
        const y = 190 + n * 30;
        dyn.add(kit.label(s.label, s.color ?? c.body, 18).setPosition(RX, y));
        const gauge = preview ? undefined : store.gauge?.(who, s.key);
        dyn.add(kit.label(gauge !== undefined ? `${gauge}/${cur[s.key]}` : String(cur[s.key]), c.text, 18).setPosition(RX + 204, y).setOrigin(1, 0));
        if (!preview) return;
        const d = preview[s.key] - cur[s.key], col = diffColor(d, c);
        dyn.add(kit.label('→', c.dim, 18).setPosition(RX + 212, y));
        dyn.add(kit.label(String(preview[s.key]), col, 18).setPosition(RX + 280, y).setOrigin(1, 0));
        if (d) dyn.add(kit.label(`${d > 0 ? '▲' : '▼'}${Math.abs(d)}`, col, 14).setPosition(RX + 288, y + 3));
      });
      let detail: string;
      if (row < 0) detail = store.idle(who);
      else if (hi) detail = store.describe(hi);
      else if (store.worn(who, SLOTS[row])) detail = t.clear;
      else detail = t.empty(store.slots[row].name);
      if (row >= 0) dyn.add(kit.label(hi ? store.name(hi) : uiText.nothing, hi ? itemColor : c.hint, 20).setPosition(RX, 412));
      const dy = row >= 0 ? 440 : 412;
      // Hasta la línea de ayuda de abajo: una descripción larga achica la letra en vez de pisarla.
      dyn.add(kit.rich(detail, RX, dy, { width: PW - RX - 24, size: 16, lineH: 22, color: c.soft, status: true, maxH: PH - 38 - dy }).box);
      dyn.add(kit.keyLabel(row < 0 ? t.hintMembers : t.hintSlots, c.hint, 16, PW - 24, PH - 30, 'right'));

      const key = await kit.key();
      if (key === 'cancel') {
        // Si estaba mirando otra cosa, primero vuelve a lo puesto.
        if (row >= 0 && browse[row] !== wornIndex(who, row)) { browse[row] = wornIndex(who, row); want = undefined; kit.sound('cancel'); continue; }
        kit.sound('cancel');
        return;
      }
      if (key === 'up' || key === 'down') {
        const next = Math.max(-1, Math.min(SLOTS.length - 1, row + (key === 'up' ? -1 : 1)));
        if (next === row) continue;
        if (row >= 0) browse[row] = wornIndex(who, row);
        row = next; kit.sound('cursor');
      } else if (key === 'left' || key === 'right') {
        const step = key === 'left' ? -1 : 1;
        if (row < 0) { mi = (mi + step + members.length) % members.length; resetBrowse(); kit.sound('cursor'); continue; }
        const n = Math.max(0, Math.min(opts[row].length - 1, browse[row] + step));
        if (n !== browse[row]) { browse[row] = n; kit.sound('cursor'); }
      } else if (key === 'ok') {
        if (row < 0) { row = 0; kit.sound('ok'); continue; }
        if (!changing) { kit.sound('error'); continue; }
        store.equip(who, SLOTS[row], hi ?? null);
        want = undefined;
        browse[row] = wornIndex(who, row);
        kit.sound('done');
      }
    }
  } finally { dyn.destroy(); root.destroy(); shade.destroy(); }
}
