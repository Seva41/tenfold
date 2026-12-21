// Componentes de interfaz para una escena de Phaser: paneles, diálogos por cuadros (con cara, nombre y botones
// dibujados), listas con cursor y desplazamiento, elecciones, preguntas de sí o no y avisos. Cada uno espera al jugador
// (devuelve una promesa) y deja la escena como estaba al terminar. El aspecto sale del tema (ui/theme.ts) y las teclas
// de un `MenuInput` (ui/keys.ts).
import type Phaser from 'phaser';
import { keyText } from '../input/gamepad';
import { drawRun, glyphMeasure, keyLine, keyMarks } from '../render/glyphs';
import { cachedMeasure, richText, richTextConfig, type RichOpts } from '../render/richtext';
import { uiText } from '../text/locale';
import { wrap, type ParsedText, type Span } from '../text/markup';
import { MenuInput } from './keys';
import { pages, resolveTheme, scrollHint, scrollTop, type ThemePatch, type UiTheme } from './theme';

type GameObject = Phaser.GameObjects.GameObject;

export interface UiKitOptions {
  theme?: ThemePatch;
  /** Teclas de los menús; por defecto, unas nuevas sobre la escena. */
  input?: MenuInput;
  /** Nombre del protagonista para `\N[1]` (se pregunta en cada texto). */
  hero?: () => string;
  /** Lector de los textos (por defecto, el de `richTextConfig`). */
  parse?: (raw: string, hero: string, color: string, opts: { status?: boolean }) => ParsedText;
  /** Tamaño de la pantalla (por defecto, el del juego). */
  width?: number;
  height?: number;
}

export interface MessageOptions {
  /** Texto con códigos (`\C[n]`, `\N[1]`, `<br>`, `<center>`) y marcas de botones (`{ok}`). */
  text: string;
  /** Nombre de quien habla, en una etiqueta sobre el cuadro. */
  who?: string;
  /** Dibuja la cara de quien habla; recibe el centro de su espacio dentro del cuadro. */
  face?: (x: number, y: number) => GameObject;
  /** Dónde va el cuadro (por defecto, abajo). */
  pos?: 'top' | 'middle' | 'bottom';
  /** Oscurece la pantalla detrás. */
  dim?: boolean;
  /** El último cuadro no espera tecla y queda a la vista hasta la elección siguiente (`choice`). */
  hold?: boolean;
}

/** Lo más que `list` (y `fit`) achica la letra de una línea larga para que quepa (fracción del tamaño de la letra). */
export const LIST_MIN_SCALE = 0.7;

export interface ListOptions {
  /** Esquina izquierda e inferior de la lista: crece hacia arriba desde `bottom`. */
  x: number;
  bottom: number;
  width: number;
  /** Índice que se devuelve al cancelar (por ejemplo, la opción «Volver»). */
  cancel?: number;
  /** Sin `cancel`: cancelar devuelve -1. Sin ninguno de los dos, cancelar no hace nada. */
  allowCancel?: boolean;
  /** Opciones apagadas (se ven en otro color pero se pueden elegir: el juego decide qué pasa). */
  dim?: boolean[];
  /** Avisa del índice resaltado cada vez que cambia (para mostrar una descripción, por ejemplo). */
  onMove?: (i: number) => void;
  /** Opción resaltada al abrir. */
  initial?: number;
}

export class UiKit {
  readonly theme: UiTheme;
  readonly input: MenuInput;
  readonly width: number;
  readonly height: number;
  /** Ancho de un texto con la letra de los diálogos (con caché). */
  readonly measure: (s: string) => number;
  private readonly glyphWidth: (s: string) => number;
  /** El último cuadro de un diálogo que da paso a una elección (`hold`): se borra al elegir. */
  private held: GameObject[] = [];

  constructor(readonly scene: Phaser.Scene, private readonly opts: UiKitOptions = {}) {
    this.theme = resolveTheme(opts.theme);
    this.input = opts.input ?? new MenuInput(scene);
    this.width = opts.width ?? scene.scale.width;
    this.height = opts.height ?? scene.scale.height;
    const text = scene.add.text(0, -100, '', { fontFamily: this.font, fontSize: this.theme.size }).setVisible(false);
    this.measure = cachedMeasure(text);
    this.glyphWidth = glyphMeasure(this.theme.size, this.measure);
  }

  get font() { return this.theme.font ?? richTextConfig.font; }
  /** Nombre del protagonista (para `\N[1]`). */
  get hero() { return this.opts.hero?.() ?? ''; }
  private parse(raw: string): ParsedText { return (this.opts.parse ?? richTextConfig.parse)(raw, this.hero, this.theme.colors.text, {}); }
  /** Toca el sonido de un momento de la interfaz (los menús propios del juego también lo usan). */
  sound(id: Parameters<NonNullable<UiTheme['sound']>>[0]) { this.theme.sound?.(id); }

  /** Próxima tecla de los menús. */
  key() { return this.input.next(); }

  /** Espera aceptar o cancelar (para cerrar una vista); devuelve cuál fue. */
  okOrCancel() { return this.input.confirmOrCancel(); }

  /** Espera en el reloj de la escena. */
  wait(ms: number): Promise<void> { return new Promise(res => this.scene.time.delayedCall(ms, res)); }

  /** Oscurece la pantalla entera (detrás de un menú). */
  shade(alpha = this.theme.shade) {
    return this.scene.add.rectangle(this.width / 2, this.height / 2, this.width, this.height, 0x000000, alpha);
  }

  /**
   * Línea con teclas o botones dibujados (`{ok}`, `{cancel}`, `{lr}`…: render/glyphs.ts). Con `align: 'right'`, (x, y)
   * es la esquina superior derecha.
   */
  keyLabel(text: string, color = this.theme.colors.hint, size = this.theme.size, x = 0, y = 0, align: 'left' | 'right' = 'left') {
    return keyLine(this.scene, text, x, y, { font: this.font, size, color, align });
  }

  /** Texto con color y botones, partido en líneas a lo ancho (render/richtext.ts); el nombre del protagonista es el del kit. */
  rich(text: string, x: number, y: number, o: RichOpts) { return richText(this.scene, text, x, y, { hero: this.hero, ...o }); }

  /** Texto de varias líneas que se parte a lo ancho, con la letra de la interfaz. */
  para(text: string, x: number, y: number, width: number, color = this.theme.colors.text, size = this.theme.size, style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
    return this.scene.add.text(x, y, text, { fontFamily: this.font, fontSize: size, color, wordWrap: { width }, ...style });
  }

  /** Barra redondeada (vida, magia, avance) que se llena `frac`, sobre el fondo de las barras del tema. */
  bar(x: number, y: number, w: number, h: number, frac: number, color: number | string, g = this.scene.add.graphics()) {
    const c = typeof color === 'string' ? Number.parseInt(color.replace('#', ''), 16) : color;
    g.fillStyle(this.theme.fill.track, 1).fillRoundedRect(x, y, w, h, h / 2);
    if (frac > 0) g.fillStyle(c, 1).fillRoundedRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    return g;
  }

  /** Panel con fondo y borde redondeados; lo que se le agregue se dibuja relativo a su esquina. */
  panel(x: number, y: number, w: number, h: number): Phaser.GameObjects.Container {
    const p = this.theme.panel;
    const g = this.scene.add.graphics();
    g.fillStyle(p.fill, p.alpha).fillRoundedRect(0, 0, w, h, p.radius);
    g.lineStyle(p.strokeWidth, p.stroke, 1).strokeRoundedRect(p.strokeWidth / 2, p.strokeWidth / 2, w - p.strokeWidth, h - p.strokeWidth, p.radius);
    return this.scene.add.container(x, y, [g]);
  }

  /** Texto de una línea con la letra de la interfaz. */
  label(text: string, color = this.theme.colors.text, size = this.theme.size) {
    return this.scene.add.text(0, 0, text, { fontFamily: this.font, fontSize: size, color });
  }

  /**
   * Achica la letra de un texto de una línea hasta que mida `maxW` o menos, sin bajar de `minScale` de `size` (si aun así
   * no cabe, queda en ese mínimo). Devuelve el tamaño con que quedó.
   */
  fit(text: Phaser.GameObjects.Text, maxW: number, size = this.theme.size, minScale = LIST_MIN_SCALE) {
    const min = Math.ceil(size * minScale);
    text.setFontSize(size);
    while (text.width > maxW && size > min) text.setFontSize(--size);
    return size;
  }

  /** Dibuja líneas con tramos de color (y botones) dentro de un contenedor. */
  drawSpans(c: Phaser.GameObjects.Container, lines: Span[][], x: number, y: number, width: number, center = false) {
    const { size, lineH } = this.theme;
    lines.forEach((line, i) => {
      const total = line.reduce((a, s) => a + this.glyphWidth(s.text), 0);
      let cx = center ? x + (width - total) / 2 : x;
      for (const s of line) cx += drawRun(this.scene, c, s.text, cx, y + i * lineH, { font: this.font, size, color: s.color });
    });
  }

  /** Borra el cuadro que quedó a la vista con `hold`. */
  dropHeld() { this.held.forEach(o => o.destroy()); this.held = []; }

  /**
   * Muestra un diálogo y espera a que el jugador lo pase. El texto se parte en líneas según el ancho y, si no cabe en un
   * cuadro, sigue en los siguientes.
   */
  async say(m: MessageOptions): Promise<void> {
    this.dropHeld();
    const { scene, theme, width: W, height: H } = this;
    const d = theme.dialog, side = 40;
    const parsed = this.parse(keyMarks(m.text));
    const faceW = m.face ? d.faceWidth : 0;
    const boxW = W - side * 2, textW = boxW - faceW - 60;
    const all = wrap(parsed.lines, textW, this.glyphWidth);
    const list = pages(all, d.lines);
    for (let p = 0; p < list.length; p++) {
      const h = d.height;
      let y = H - h - d.margin;
      if (m.pos === 'top') y = d.margin;
      else if (m.pos === 'middle') y = (H - h) / 2;
      const objs: GameObject[] = [];
      if (m.dim) objs.push(scene.add.rectangle(W / 2, H / 2, W, H, 0x000000, d.shade));
      const box = this.panel(side, y, boxW, h);
      objs.push(box);
      if (m.face) box.add(m.face(faceW / 2 + 11, h / 2));
      this.drawSpans(box, list[p], 30 + faceW, 18, textW, parsed.center);
      if (m.who) {
        const tag = this.label(m.who, theme.colors.accent);
        const tagBox = this.panel(side + 24, y - 40, tag.width + 36, 46);
        tagBox.add(tag.setPosition(18, 8));
        objs.push(tagBox);
      }
      if (m.hold && p === list.length - 1) { this.held = objs; return; }
      const arrow = this.label(theme.more, theme.colors.text, 20).setPosition(boxW - 50, h - 34);
      box.add(arrow);
      scene.tweens.add({ targets: arrow, y: h - 28, duration: 400, yoyo: true, repeat: -1 });
      await this.input.confirmOrCancel();
      this.sound('advance');
      // Un tween no se detiene al destruir su objeto: sin esto, cada cuadro dejaría una flecha animándose para siempre.
      scene.tweens.killTweensOf(arrow);
      objs.forEach(o => o.destroy());
    }
  }

  /**
   * Lista vertical con cursor y desplazamiento. Devuelve el índice elegido, o lo que diga cancelar (`cancel`, -1 con
   * `allowCancel`).
   */
  async list(options: string[], o: ListOptions): Promise<number> {
    const { theme } = this, L = theme.lineH, c = theme.colors;
    const visible = Math.min(options.length, theme.list.rows);
    const h = visible * L + 32;
    const box = this.panel(o.x, o.bottom - h, o.width, h);
    const cursor = this.label(theme.cursor, c.accent);
    box.add(cursor);
    const rows = Array.from({ length: visible }, (_, i) => this.label('').setPosition(56, 16 + i * L));
    box.add(rows);
    // Una fila que no cabe en el ancho achica su letra (hasta LIST_MIN_SCALE) en vez de salirse del cuadro, centrada en
    // su línea.
    const maxW = o.width - 56 - 24;
    const fitRow = (r: Phaser.GameObjects.Text, i: number) => r.setY(16 + i * L + Math.round((theme.size - this.fit(r, maxW)) / 2));
    const more = this.label('', c.hint, 18).setPosition(o.width - 40, h - 26);
    box.add(more);
    const dim = o.dim ?? [];
    let sel = Math.min(o.initial ?? 0, options.length - 1), top = 0;
    try {
      for (;;) {
        top = scrollTop(sel, top, visible);
        rows.forEach((r, i) => fitRow(r.setText(options[top + i]).setColor(dim[top + i] ? c.dim : c.text), i));
        more.setText(scrollHint(top, visible, options.length));
        cursor.setPosition(20, 16 + (sel - top) * L);
        o.onMove?.(sel);
        const k = await this.input.next();
        if (k === 'up') { sel = (sel + options.length - 1) % options.length; this.sound('cursor'); }
        else if (k === 'down') { sel = (sel + 1) % options.length; this.sound('cursor'); }
        else if (k === 'ok') { this.sound('ok'); return sel; }
        else if (k === 'cancel') {
          if (o.cancel !== undefined) { this.sound('cancel'); return o.cancel; }
          if (o.allowCancel) { this.sound('cancel'); return -1; }
        }
      }
    } finally { box.destroy(); }
  }

  /** Elección sobre el cuadro de diálogo, a la derecha (las opciones pueden traer códigos y marcas de botones). */
  choice(options: string[], cancel?: number): Promise<number> {
    const { theme, width: W, height: H } = this;
    const plain = options.map(o => this.parse(keyText(o)).lines[0].map(s => s.text).join(''));
    const w = Math.max(theme.list.minWidth, ...plain.map(o => this.measure(o) + 96));
    const bottom = H - theme.dialog.margin - theme.dialog.height - 12;
    return this.list(plain, { x: W - 40 - w, bottom, width: w, cancel }).finally(() => this.dropHeld());
  }

  /** Pregunta de sí o no. «No» queda resaltado al abrir y cancelar también es «No». */
  async confirm(question: string, yes = uiText.yes, no = uiText.no): Promise<boolean> {
    const { width: W, height: H } = this;
    const shade = this.shade();
    const t = this.label(question, this.theme.colors.text, 24);
    const w = Math.max(480, t.width + 60);
    const box = this.panel((W - w) / 2, H / 2 - 110, w, 70);
    box.add(t.setPosition(30, 20));
    const i = await this.list([no, yes], { x: (W - 240) / 2, bottom: H / 2 + 76, width: 240, cancel: 0 });
    box.destroy(); shade.destroy();
    return i === 1;
  }

  /**
   * Pregunta con varias respuestas (por ejemplo «Guardar», «Salir sin guardar», «Cancelar»): la pregunta arriba al
   * centro y la lista debajo. Devuelve el índice elegido; cancelar devuelve `cancel`.
   */
  async ask(question: string, options: string[], cancel = options.length - 1, width = 300): Promise<number> {
    const { width: W, height: H } = this, L = this.theme.lineH;
    const shade = this.shade();
    const t = this.label(question, this.theme.colors.text, 24);
    const w = Math.max(480, t.width + 60);
    const box = this.panel((W - w) / 2, H / 2 - 130, w, 70);
    box.add(t.setPosition(30, 20));
    const i = await this.list(options, { x: (W - width) / 2, bottom: H / 2 + 56 + (options.length - 2) * L, width, cancel });
    box.destroy(); shade.destroy();
    return i;
  }

  /** Aviso arriba al centro que se va solo. */
  async toast(msg: string): Promise<void> {
    const t = this.label(msg);
    const box = this.panel((this.width - t.width - 60) / 2, 40, t.width + 60, 60);
    box.add(t.setPosition(30, 14));
    await new Promise(res => this.scene.time.delayedCall(this.theme.toastMs, res));
    box.destroy();
  }
}
