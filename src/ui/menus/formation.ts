// Formación: arriba las tarjetas del equipo activo (los que pelean) y abajo las de la reserva, con cara, nivel, lo que
// llevan puesto, Vida y Magia. Se elige una tarjeta con {ok} y después otra para cambiarlas de lugar: entre activo y
// reserva entra uno y sale el otro; dentro de una misma fila cambia el orden. Los cambios se hacen sobre las listas
// reales de la partida (`party` y `reserve`), también si alguien está escondido (`hidden`). Con `sheet`, al elegir una
// tarjeta se pregunta si cambiar de lugar o ver la ficha (ui/menus/member).
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';
import { hex } from './common';
import { tagLabel } from './member';

export interface FormationStore {
  /** Las listas de la partida (se cambian aquí mismo). */
  party: string[];
  reserve: string[];
  /** Integrantes activos a la vez. */
  maxActive: number;
  /** No sale en las filas (por ejemplo, está a la vista en el mapa como personaje). */
  hidden?(id: string): boolean;
  /** No se puede mover (el protagonista). */
  fixed?(id: string): boolean;
  name(id: string): string;
  level(id: string): number;
  /** Rol bajo el nombre, en las tarjetas grandes. */
  role?(id: string): string;
  /** Vida y Magia actuales y máximas. */
  life(id: string): [number, number];
  magic(id: string): [number, number];
  /** Lo que lleva puesto, un objeto (o nada) por espacio. */
  worn?(id: string): (string | null | undefined)[];
  /** Estadísticas en una línea, abajo (para la tarjeta resaltada). */
  statsLine?(id: string): string;
  /** Abre la ficha de un integrante (`memberSheet`). Sin esto, elegir una tarjeta la toma de una vez para cambiarla. */
  sheet?(id: string): Promise<unknown>;
  /** Tiene habilidades nuevas sin ver: su tarjeta lleva la etiqueta. */
  fresh?(id: string): boolean;
  /** Cara en un cuadro de `size` con la esquina en (x, y). */
  face?(id: string, x: number, y: number, size: number): Phaser.GameObjects.GameObject | null;
  icon?(id: string, x: number, y: number, scale: number): Phaser.GameObjects.GameObject | null;
  /** Colores de Vida y Magia. */
  lifeColor?: string;
  magicColor?: string;
}

type Spot = { z: 'a' | 'r'; i: number };

/** Índice de la tarjeta de la otra fila más cercana a `x` (por su centro). */
export function nearestCard(x: number, n: number, center: (i: number) => number) {
  let best = 0;
  for (let i = 1; i < n; i++) if (Math.abs(center(i) - x) < Math.abs(center(best) - x)) best = i;
  return best;
}

/**
 * Cambia de lugar a dos integrantes de la formación: `a` es el elegido primero (siempre hay alguien) y `b` el segundo
 * (puede ser un lugar vacío del equipo activo). Devuelve si cambió algo.
 */
export function formationSwap(party: string[], reserve: string[], a: { z: 'a' | 'r'; id: string }, b: { z: 'a' | 'r'; id?: string }): boolean {
  if (a.z === b.z) {
    const arr = a.z === 'a' ? party : reserve;
    if (!b.id) { arr.splice(arr.indexOf(a.id), 1); arr.push(a.id); return true; }
    const ia = arr.indexOf(a.id), ib = arr.indexOf(b.id);
    arr[ia] = b.id; arr[ib] = a.id;
    return true;
  }
  const out = a.z === 'a' ? a.id : b.id, inn = a.z === 'a' ? b.id : a.id;
  if (!inn) return false;
  if (!out) { reserve.splice(reserve.indexOf(inn), 1); party.push(inn); return true; }
  const i = party.indexOf(out), j = reserve.indexOf(inn);
  if (i < 0 || j < 0) return false;
  party[i] = inn; reserve[j] = out;
  return true;
}

export async function formationMenu(kit: UiKit, store: FormationStore) {
  const { theme } = kit, c = theme.colors, f = theme.fill, scene = kit.scene, t = uiText.formation;
  if (store.party.length + store.reserve.length < 2) {
    // Sin nadie con quien cambiar, lo único que hay para ver es la ficha.
    if (store.sheet && store.party.length) await store.sheet(store.party[0]); else await kit.toast(t.alone);
    return;
  }
  const W = kit.width, H = kit.height, accent = hex(c.accent);
  const PW = W - 80, PH = H - 80, AX = 30, AY = 44, AH = 196, AG = 12, RY = 300, RW = 160, RH = 128, RG = 12;
  // Las tarjetas del equipo activo se angostan si no caben todas (hasta 245 de ancho).
  const AW = Math.min(245, Math.floor((PW - AX - 20 - (store.maxActive - 1) * AG) / store.maxActive));
  const shown = (id: string) => !store.hidden?.(id);
  const party = () => store.party.filter(shown), reserve = () => store.reserve.filter(shown);
  const slots = store.maxActive - store.party.filter(id => !shown(id)).length;
  const idAt = (p: Spot) => (p.z === 'a' ? party()[p.i] : reserve()[p.i]);
  const count = (z: 'a' | 'r') => (z === 'a' ? slots : reserve().length);
  const posX = (p: Spot) => (p.z === 'a' ? AX + p.i * (AW + AG) + AW / 2 : AX + p.i * (RW + RG) + RW / 2);
  const lifeColor = store.lifeColor ?? '#7be37b', magicColor = store.magicColor ?? '#7fc8ff';
  let cur: Spot = { z: 'a', i: Math.min(1, party().length - 1) }, picked: Spot | null = null;
  const shade = kit.shade();
  const root = kit.panel(40, 40, PW, PH);
  const dyn = scene.add.container(40, 40);
  const card = (p: Spot) => {
    const big = p.z === 'a', w = big ? AW : RW, h = big ? AH : RH, id = idAt(p);
    const on = cur.z === p.z && cur.i === p.i, isPicked = picked?.z === p.z && picked.i === p.i;
    const x = big ? AX + p.i * (AW + AG) : AX + p.i * (RW + RG), y = (big ? AY : RY) - (isPicked ? 10 : 0);
    const box = scene.add.container(x, y), g = scene.add.graphics();
    g.fillStyle(on ? f.select : f.card, 1).fillRoundedRect(0, 0, w, h, 12);
    let edge = f.line;
    if (isPicked) edge = f.info;
    else if (on) edge = accent;
    g.lineStyle(on || isPicked ? 3 : 1.5, edge, 1).strokeRoundedRect(0, 0, w, h, 12);
    box.add(g);
    if (!id) { box.add(kit.label(t.empty, c.dim, 18).setPosition(w / 2, h / 2).setOrigin(0.5)); dyn.add(box); return; }
    const fs = big ? 76 : 56;
    const face = store.face?.(id, 12, 12, fs);
    if (face) box.add(face);
    const tx = 12 + fs + 12;
    box.add(kit.label(uiText.level(store.level(id)), c.soft, big ? 16 : 14).setPosition(tx, big ? 44 : 14));
    (store.worn?.(id) ?? []).forEach((item, k) => {
      const ix = tx + 12 + k * (big ? 32 : 24), iy = big ? 82 : 50;
      box.add(scene.add.graphics().fillStyle(f.track, 0.8).fillRoundedRect(ix - (big ? 14 : 11), iy - (big ? 14 : 11), big ? 28 : 22, big ? 28 : 22, 5));
      if (item) { const ic = store.icon?.(item, ix, iy, big ? 1 : 0.75); if (ic) box.add(ic); }
    });
    if (big) {
      // Un nombre largo se achica para no salirse de la tarjeta.
      const name = kit.label(store.name(id), c.text, 22).setPosition(tx, 12);
      if (name.width > w - tx - 12) name.setScale((w - tx - 12) / name.width);
      box.add(name);
      if (store.role) box.add(kit.para(store.role(id), 12, 104, w - 24, c.hint, 15).setLineSpacing(-2));
    } else box.add(kit.label(store.name(id), c.text, 17).setPosition(12, 72));
    const by = big ? 148 : 98, bw = w - 24;
    ([[uiText.life, store.life(id), lifeColor], [uiText.magic, store.magic(id), magicColor]] as const).forEach(([label, [v, m], color], n) => {
      const yy = by + n * (big ? 22 : 14);
      if (big) {
        box.add(kit.label(label, color, 14).setPosition(12, yy - 3));
        box.add(kit.label(`${v}/${m}`, c.body, 14).setPosition(w - 12, yy - 3).setOrigin(1, 0));
        box.add(kit.bar(64, yy + 2, w - 150, 9, v / m, color));
      } else box.add(kit.bar(12, yy, bw, 7, v / m, color));
    });
    // En la línea del nivel, no en la del nombre (con un nombre largo se pisaban).
    if (store.fixed?.(id)) box.add(kit.label(t.always, c.faint, 12).setPosition(w - 10, big ? 48 : 16).setOrigin(1, 0));
    if (store.fresh?.(id)) tagLabel(kit, box, uiText.member.fresh, c.good, w - 10, -9, true);
    if (isPicked) box.add(kit.label(t.pickedTag, c.info, 13).setPosition(w - 10, h - 20).setOrigin(1, 0));
    dyn.add(box);
  };
  try {
    for (;;) {
      dyn.removeAll(true);
      dyn.add(kit.label(t.active, c.accent, 20).setPosition(AX, 12));
      dyn.add(kit.label(t.activeNote, c.faint, 15).setPosition(AX + 150, 16));
      for (let i = 0; i < slots; i++) card({ z: 'a', i });
      dyn.add(kit.label(t.reserve, c.accent, 20).setPosition(AX, RY - 34));
      if (reserve().length) reserve().forEach((_, i) => card({ z: 'r', i }));
      else dyn.add(kit.label(t.noReserve, c.dim, 18).setPosition(AX, RY + 10));
      const id = idAt(cur);
      if (id && store.statsLine) dyn.add(kit.label(`${store.name(id)}:     ${store.statsLine(id)}`, c.soft, 17).setPosition(AX, RY + RH + 22));
      dyn.add(kit.keyLabel(picked ? t.hintPicked(store.name(idAt(picked)))  : store.sheet ? t.hintSheet : t.hint, c.hint, 16, PW - 24, PH - 30, 'right'));

      const key = await kit.key();
      if (key === 'cancel') { kit.sound('cancel'); if (picked) { picked = null; continue; } return; }
      if (key === 'left' || key === 'right') {
        const n = count(cur.z);
        cur = { z: cur.z, i: (cur.i + (key === 'left' ? n - 1 : 1)) % n }; kit.sound('cursor');
      } else if (key === 'up' || key === 'down') {
        const z = key === 'up' ? 'a' : 'r';
        if (z === cur.z || !count(z)) continue;
        // A la tarjeta de la otra fila que queda más cerca por encima o por debajo.
        cur = { z, i: nearestCard(posX(cur), count(z), i => posX({ z, i })) }; kit.sound('cursor');
      } else if (key === 'ok') {
        const a = idAt(cur);
        if (a && !picked && store.sheet) {
          // Quien no se mueve va directo a su ficha.
          let what = 1;
          if (store.fixed?.(a)) kit.sound('ok');
          else what = await kit.list([...t.actions], { x: (W - 300) / 2, bottom: H / 2 + 70, width: 300, cancel: 2 });
          if (what === 1) {
            root.setVisible(false); dyn.setVisible(false);
            await store.sheet(a);
            root.setVisible(true); dyn.setVisible(true);
          }
          if (what !== 0) continue;
          picked = cur; continue;
        }
        if (a && store.fixed?.(a)) { kit.sound('error'); await kit.toast(t.fixed); continue; }
        if (!picked) {
          if (!a) { kit.sound('error'); continue; }
          picked = cur; kit.sound('ok'); continue;
        }
        if (picked.z === cur.z && picked.i === cur.i) { picked = null; kit.sound('cancel'); continue; }
        formationSwap(store.party, store.reserve, { z: picked.z, id: idAt(picked) }, { z: cur.z, id: a });
        picked = null; kit.sound('done');
        if (cur.z === 'r' && cur.i >= reserve().length) cur = reserve().length ? { z: 'r', i: reserve().length - 1 } : { z: 'a', i: 0 };
      }
    }
  } finally { dyn.destroy(); root.destroy(); shade.destroy(); }
}
