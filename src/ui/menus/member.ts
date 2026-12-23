// Ficha de un integrante: arriba las caras del grupo (izquierda y derecha cambian de integrante); a la izquierda su nivel,
// la experiencia que falta, Vida y Magia, sus estadísticas y lo que lleva puesto; a la derecha sus habilidades, con el
// costo, etiquetas y qué hace la resaltada. Las aprendidas hace poco llevan una etiqueta hasta que se ven
// (`seen`: se avisa al pasar a otro integrante o al cerrar).
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';
import { scrollHint, scrollTop } from '../theme';
import { hex } from './common';

export interface MemberSkill {
  name: string;
  desc: string;
  /** Lo que cuesta usarla, ya escrito («6 Magia»). */
  cost?: string;
  costColor?: string;
  /** Etiquetas de color (elemento, a todos…). */
  tags?: [text: string, color: number][];
  /** Aprendida hace poco: lleva la etiqueta de nueva y el cursor parte en ella. */
  fresh?: boolean;
}

export interface MemberStore {
  /** Integrantes, en el orden de las caras. */
  members: string[];
  name(id: string): string;
  level(id: string): number;
  /** Línea bajo el nombre (el rol, por ejemplo). */
  subtitle?(id: string): string;
  /** Está en la reserva (sus caras van aparte de las del equipo activo y su ficha lo dice). */
  inReserve?(id: string): boolean;
  /** Vida y Magia actuales y máximas. */
  life(id: string): [number, number];
  magic(id: string): [number, number];
  lifeColor?: string;
  magicColor?: string;
  /** Experiencia hacia el nivel siguiente: la que lleva y la que cuesta; null en el nivel máximo. */
  exp?(id: string): [number, number] | null;
  /** Estadísticas con el equipo puesto; `bonus` es la parte que da el equipo. */
  stats(id: string): { label: string; value: number; bonus?: number }[];
  /** Lo que lleva puesto, por espacio (`item`, null si nada). */
  worn?(id: string): { slot: string; item: string | null }[];
  itemName?(item: string): string;
  itemColor?: string;
  skills(id: string): MemberSkill[];
  /** Ya se vieron las habilidades de este integrante. */
  seen?(id: string): void;
  /** Cara con la esquina arriba a la izquierda en (x, y). */
  face?(id: string, x: number, y: number, size: number): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | null;
  icon?(item: string, x: number, y: number, scale: number): Phaser.GameObjects.GameObject | null;
}

/** Etiqueta chica de color con texto oscuro; `x` es su borde izquierdo (o el derecho, con `right`). Devuelve su ancho. */
export function tagLabel(kit: UiKit, into: Phaser.GameObjects.Container, text: string, color: number | string, x: number, y: number, right = false) {
  const l = kit.label(text, '#0b1222', 11).setFontStyle('bold'), w = l.width + 10, x0 = right ? x - w : x;
  into.add([kit.scene.add.graphics().fillStyle(typeof color === 'string' ? hex(color) : color, 1).fillRoundedRect(x0, y, w, 18, 5), l.setPosition(x0 + 5, y + 2)]);
  return w;
}

/** Abre la ficha en el integrante `at` (por defecto, el primero). Devuelve el último que se miró. */
export async function memberSheet(kit: UiKit, store: MemberStore, at?: string): Promise<string> {
  const { theme } = kit, c = theme.colors, f = theme.fill, scene = kit.scene, t = uiText.member, accent = hex(c.accent);
  const PW = kit.width - 80, PH = kit.height - 80, members = store.members;
  const LX = 34, LW = Math.round(PW * 0.38), RX = LX + LW + 44, RW = PW - RX - 24, TOP = 112, ROW = 32;
  const visible = Math.max(3, Math.min(10, Math.floor((PH - TOP - 34 - 110) / ROW)));
  const lifeColor = store.lifeColor ?? '#7be37b', magicColor = store.magicColor ?? '#7fc8ff';
  let mi = Math.max(0, members.indexOf(at ?? members[0])), sel = 0, top = 0;
  const start = () => { sel = Math.max(0, store.skills(members[mi]).findIndex(s => s.fresh)); top = 0; };
  start();
  const shade = kit.shade(), root = kit.panel(40, 40, PW, PH), dyn = scene.add.container(40, 40);
  const line = (text: string, color: string, size: number, x: number, y: number, right = false) => {
    const l = kit.label(text, color, size).setPosition(x, y).setOrigin(right ? 1 : 0, 0);
    dyn.add(l);
    return l;
  };
  try {
    for (;;) {
      const who = members[mi], skills = store.skills(who);
      dyn.removeAll(true);
      // Caras del grupo.
      const firstOut = members.findIndex(id => store.inReserve?.(id)), GAP = 26;
      const step = Math.min(80, Math.floor((PW - 48 - (firstOut > 0 ? GAP : 0)) / members.length));
      if (firstOut > 0) dyn.add(scene.add.graphics().lineStyle(1.5, f.line, 1).lineBetween(24 + firstOut * step + GAP / 2 - 8, 20, 24 + firstOut * step + GAP / 2 - 8, 88));
      members.forEach((id, k) => {
        const x = 24 + k * step + (firstOut > 0 && k >= firstOut ? GAP : 0), on = k === mi;
        if (on) dyn.add(scene.add.graphics().fillStyle(f.select, 1).fillRoundedRect(x - 5, 10, 72, 86, 10).lineStyle(3, accent, 1).strokeRoundedRect(x - 5, 10, 72, 86, 10));
        const face = store.face?.(id, x, 14, 62);
        if (face) dyn.add(face.setAlpha(on ? 1 : 0.5));
        dyn.add(kit.label(uiText.level(store.level(id)), on ? c.text : c.faint, 13).setPosition(x + 31, 77).setOrigin(0.5, 0));
        if (store.skills(id).some(s => s.fresh)) tagLabel(kit, dyn, t.fresh, c.good, x + 66, 58, true);
      });
      dyn.add(scene.add.graphics().lineStyle(1.5, f.line, 1).lineBetween(20, 102, PW - 20, 102).lineBetween(RX - 22, TOP, RX - 22, PH - 44));

      // Izquierda: quién es, Vida, Magia, experiencia, estadísticas y equipo.
      kit.fit(line(store.name(who), c.text, 26, LX, TOP - 4), LW - 90, 26);
      line(uiText.level(store.level(who)), c.accent, 20, LX + LW, TOP, true);
      const out = store.inReserve?.(who) ? line(uiText.equip.reserve, c.faint, 15, LX + LW, TOP + 29, true).width + 12 : 0;
      if (store.subtitle) kit.fit(line(store.subtitle(who), c.hint, 16, LX, TOP + 28), LW - out, 16);
      const gauge = (label: string, [v, m]: [number, number], color: string, y: number, note = `${v}/${m}`) => {
        line(label, color, 16, LX, y);
        dyn.add(kit.bar(LX + 70, y + 6, LW - 190, 9, m ? v / m : 0, color));
        line(note, c.body, 16, LX + LW, y, true);
      };
      gauge(uiText.life, store.life(who), lifeColor, TOP + 58);
      gauge(uiText.magic, store.magic(who), magicColor, TOP + 82);
      const exp = store.exp?.(who);
      if (exp) gauge(t.exp, exp, c.accent, TOP + 106, t.toNext(exp[1] - exp[0]));
      else if (exp === null) gauge(t.exp, [1, 1], c.accent, TOP + 106, uiText.battle.max);
      let y = TOP + 144;
      store.stats(who).forEach((s, i) => {
        const half = LW / 2, x = LX + (i % 2) * (half + 10), yy = y + Math.floor(i / 2) * 27;
        line(s.label, c.soft, 16, x, yy);
        const v = line(String(s.value), c.text, 17, x + half - 48, yy, true);
        if (s.bonus) line(`${s.bonus > 0 ? '+' : ''}${s.bonus}`, s.bonus > 0 ? c.good : c.bad, 13, v.x + 6, yy + 3);
      });
      y += Math.ceil(store.stats(who).length / 2) * 27 + 12;
      (store.worn?.(who) ?? []).forEach((w, i) => {
        const yy = y + i * 36;
        dyn.add(scene.add.graphics().fillStyle(f.track, 0.8).fillRoundedRect(LX, yy, 30, 30, 6));
        const ic = w.item ? store.icon?.(w.item, LX + 15, yy + 15, 1) : null;
        if (ic) dyn.add(ic);
        line(w.slot, c.faint, 14, LX + 42, yy + 7);
        kit.fit(line(w.item ? store.itemName?.(w.item) ?? w.item : t.nothing, w.item ? store.itemColor ?? c.text : c.dim, 17, LX + 140, yy + 5), LW - 140, 17);
      });

      // Derecha: las habilidades y qué hace la resaltada.
      line(t.skills, c.accent, 20, RX, TOP - 2);
      if (!skills.length) line(t.noSkills, c.dim, 17, RX, TOP + 34);
      sel = Math.min(sel, Math.max(0, skills.length - 1));
      top = scrollTop(sel, top, visible);
      const listY = TOP + 32;
      skills.slice(top, top + visible).forEach((s, i) => {
        const yy = listY + i * ROW, on = top + i === sel;
        if (on) dyn.add(scene.add.graphics().fillStyle(f.select, 1).fillRoundedRect(RX - 8, yy, RW + 16, ROW - 2, 7).lineStyle(2, accent, 1).strokeRoundedRect(RX - 8, yy, RW + 16, ROW - 2, 7));
        const cost = line(s.cost ?? '', s.costColor ?? magicColor, 15, RX + RW, yy + 6, true);
        // Los costos van en columna: las etiquetas parten a la misma distancia del borde salvo que uno sea más ancho.
        let x = RX + RW - Math.max(84, cost.width + 12);
        for (const [text, color] of s.tags ?? []) x -= tagLabel(kit, dyn, text, color, x, yy + 6, true) + 5;
        const room = x - RX - (s.fresh ? 62 : 4);
        const name = line(s.name, c.text, 18, RX, yy + 4);
        kit.fit(name, room, 18);
        if (s.fresh) tagLabel(kit, dyn, t.fresh, c.good, RX + name.width + 8, yy + 6);
      });
      line(scrollHint(top, visible, skills.length), c.hint, 15, RX + RW, TOP + 2, true);
      const dy = listY + visible * ROW + 10;
      if (skills[sel]) {
        dyn.add(scene.add.graphics().lineStyle(1.5, f.line, 1).lineBetween(RX - 8, dy - 4, RX + RW + 8, dy - 4));
        dyn.add(kit.rich(skills[sel].desc, RX, dy + 4, { width: RW, size: 16, lineH: 22, color: c.body, status: true, maxH: PH - 40 - dy }).box);
      }
      dyn.add(kit.keyLabel(members.length > 1 ? t.hint : t.hintAlone, c.hint, 16, PW - 24, PH - 30, 'right'));

      const key = await kit.key();
      if (key === 'cancel') { kit.sound('cancel'); store.seen?.(who); return who; }
      if ((key === 'left' || key === 'right') && members.length > 1) {
        store.seen?.(who);
        mi = (mi + (key === 'left' ? members.length - 1 : 1)) % members.length;
        start(); kit.sound('cursor');
      } else if ((key === 'up' || key === 'down') && skills.length > 1) {
        sel = (sel + (key === 'up' ? skills.length - 1 : 1)) % skills.length; kit.sound('cursor');
      }
    }
  } finally { dyn.destroy(); root.destroy(); shade.destroy(); }
}
