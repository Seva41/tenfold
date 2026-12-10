// Nombre de la zona arriba a la izquierda al entrar a otra: entra deslizándose, se queda unos segundos y se va. Si un
// combate empieza con el nombre a la vista, `hide` lo quita de una vez.
import type Phaser from 'phaser';
import type { UiKit } from './kit';

export class ZoneBanner {
  private box: Phaser.GameObjects.Container | null = null;

  constructor(private readonly kit: UiKit, private readonly o: { stayMs?: number; size?: number } = {}) {}

  show(name: string) {
    this.hide();
    const { kit } = this, scene = kit.scene, th = kit.theme;
    const t = kit.label(name, th.colors.text, this.o.size ?? 24).setPosition(26, 9);
    const w = t.width + 46, h = 48;
    const g = scene.add.graphics();
    g.fillStyle(th.panel.fill, 0.88).fillRoundedRect(0, 0, w, h, 10);
    g.lineStyle(2, th.panel.stroke, 0.9).strokeRoundedRect(1, 1, w - 2, h - 2, 10);
    g.fillStyle(Number.parseInt(th.colors.accent.slice(1), 16), 1).fillRoundedRect(11, 12, 4, h - 24, 2);
    const box = scene.add.container(-w - 10, 24, [g, t]);
    this.box = box;
    scene.tweens.add({ targets: box, x: 24, duration: 320, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: box, alpha: 0, delay: this.o.stayMs ?? 2800, duration: 600, onComplete: () => { box.destroy(); if (this.box === box) this.box = null; } });
  }

  hide() {
    if (!this.box) return;
    this.kit.scene.tweens.killTweensOf(this.box);
    this.box.destroy();
    this.box = null;
  }
}
