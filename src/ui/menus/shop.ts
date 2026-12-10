// Tienda: la lista de lo que se vende con su precio y cuántos se tienen, el oro arriba a la derecha y, arriba, qué hace
// lo resaltado. Tras comprar, el cursor sigue en lo comprado (para llevar varios).
import type Phaser from 'phaser';
import { uiText } from '../../text/locale';
import type { UiKit } from '../kit';

export interface ShopGood { id: string; price: number }

export interface ShopStore {
  gold(): number;
  name(id: string): string;
  /** Cuántos tiene el grupo. */
  owned(id: string): number;
  /** Qué hace (texto con color y botones). */
  detail(id: string): string;
  /** Compra uno: el juego descuenta el oro y lo agrega. */
  buy(id: string, price: number): void;
}

export async function shopMenu(kit: UiKit, goods: ShopGood[], store: ShopStore) {
  const t = uiText.shop, W = kit.width, H = kit.height, c = kit.theme.colors;
  let last = 0;
  for (;;) {
    const gold = kit.label(uiText.goldAmount(store.gold()), c.accent);
    const goldBox = kit.panel(W - 300, 40, 260, 60);
    goldBox.add(gold.setPosition(24, 14));
    const options = goods.map(g => `${store.name(g.id)}   ${g.price}   ${t.owned(store.owned(g.id))}`).concat(t.leave);
    const descBox = kit.panel(40, 40, W - 380, 132);
    let desc: Phaser.GameObjects.Container | null = null;
    const show = (n: number) => {
      desc?.destroy();
      desc = kit.rich(n < goods.length ? store.detail(goods[n].id) : t.leaveHelp, 22, 16, { width: W - 380 - 44, size: 20, lineH: 26, color: c.body, status: true, maxH: 132 - 28 }).box;
      descBox.add(desc);
    };
    show(last);
    const i = await kit.list(options, { x: 40, bottom: H - 40, width: 620, cancel: options.length - 1, onMove: show, initial: last });
    last = i;
    goldBox.destroy(); descBox.destroy();
    if (i === options.length - 1) return;
    const g = goods[i];
    if (store.gold() < g.price) await kit.toast(t.noGold);
    else store.buy(g.id, g.price);
  }
}
