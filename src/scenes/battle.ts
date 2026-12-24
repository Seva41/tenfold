// Escena de combate por turnos lista para extender: enemigos a la izquierda y el equipo a la derecha, tarjetas del
// equipo con barras que bajan de a poco, placas de los enemigos con escudo y debilidades (un signo de pregunta hasta
// descubrirlas), barra de jefe con marcas de fase, orden de turnos (lo que queda de la ronda y el comienzo de la
// siguiente), barra de comandos con íconos, listas de habilidades y objetos con etiquetas (★ DÉBIL, QUIEBRE…), ficha
// del objetivo, pantalla de estado, presentación de jefes, efectos, rupturas, fases, refuerzos, cambios desde la banca
// y la pantalla de victoria. La lógica es la de battle/battle.ts; aquí solo se dibuja y se pide la acción.
//
// Un juego la extiende y pone su arte con ganchos (métodos protegidos que se sobrescriben): `foeArt`, `heroArt`,
// `cardFace`, `turnIcon`, `iconFrame`, `drawBackground`… Sin ellos, cada combatiente es un rectángulo y no hay íconos:
// se juega igual. Los efectos son animaciones `fx_<nombre>` sobre la textura `fx_<nombre>` (las que existan); los
// sonidos pasan por `sfx`; los textos, por `uiText.battle` (text/locale.ts).
import Phaser from 'phaser';
import { battleRules, rankOf, runBattle, stackMult, statusName, type Action, type Battle, type BEvent, type BuffStat, type Combatant } from '../battle/battle';
import type { Element, ItemDef, Rank, SkillDef, StatKey, TargetKind } from '../battle/types';
import { keyLine } from '../render/glyphs';
import { richText, richTextConfig } from '../render/richtext';
import { STAT_KEYS } from '../rpg/progress';
import type { Victory } from '../rpg/state';
import { uiText } from '../text/locale';
import { MenuInput, type MenuKey } from '../ui/keys';

export type BattleResultKind = 'win' | 'lose' | 'escape';

export interface BattleSceneData {
  battle: Battle;
  /** Se llama al terminar, con el fundido ya hecho. */
  done: (result: BattleResultKind) => void;
  /**
   * Se llama si la escena falla (un error al armarla o a mitad del combate), en vez de `done`. Sin esto, el error queda en
   * la consola y quien espera el resultado espera para siempre, con el mapa en pausa.
   */
  fail?: (err: unknown) => void;
  /** Aplica las recompensas al ganar (las muestra la propia pantalla de combate). Sin esto, no hay pantalla de recompensas. */
  rewards?: () => Victory;
}

/** Un enemigo dibujado: la textura y el cuadro con que empieza, su animación y su tamaño en píxeles. */
export interface FoeArt {
  key: string;
  frame?: string | number;
  /** Animación que repite (empieza en un cuadro distinto para cada uno). */
  anim?: string;
  frames?: number;
  w: number;
  h: number;
  /** Escala fija (si no, sale del rango: `rankHeight`). */
  scale?: number;
}

/** Sonidos que pide la escena. Los de los efectos (`fxFor`) también pasan por `sfx`. */
export type BattleSound = 'cursor' | 'ok' | 'cancel' | 'error' | 'advance' | 'done' | 'whoosh' | 'hit' | 'crit' | 'heal' | 'ko' | 'boom'
  | 'break' | 'guard' | 'charge' | 'summon' | 'phase' | 'boss' | 'defeat' | 'flee' | 'level' | (string & {});

/** Lecciones que la escena ofrece la primera vez que pasa algo (`lesson`). */
export type BattleLesson = 'battle' | 'boss' | 'break' | 'weakness' | 'charge' | 'buffs' | 'fallen' | `status_${string}`;

export interface BattleSceneConfig {
  /** Fuente de los textos. */
  font: string;
  /** Colores. */
  colors: {
    panel: number; panel2: number; line: number; accent: number; hp: number; hpMid: number; hpLow: number; mp: number;
    shield: number; broken: number; charge: number; select: number;
  };
  /** Color de cada elemento (para etiquetas, auras y textos). */
  elementColor: Record<string, number>;
  /** Color de cada estado en las tarjetas. */
  statusColor: Record<string, number>;
  /** Alto en pantalla de un enemigo según su rango (se escala por enteros para que el píxel se mantenga). */
  rankHeight: { common: number; mini: number; boss: number; final: number };
  /** Dónde pisa cada integrante. */
  partyFeet: [number, number][];
  /** Tarjetas del equipo: arriba, alto y ancho, y para cuántas hay lugar (se alinean a la derecha). */
  cardY: number; cardH: number; cardW: number; cardSlots: number;
  /** Ancho de la placa de vida de un enemigo común. */
  plateW: number;
  /** Escala del sprite de un integrante. */
  heroScale: number;
}

/** La configuración de fábrica, para una pantalla de 1152×648 (se escala a otros tamaños con `scaleConfig`). */
export const DEFAULT_BATTLE_CONFIG: Readonly<BattleSceneConfig> = {
  font: '"Trebuchet MS", Verdana, sans-serif',
  colors: { panel: 0x0b1222, panel2: 0x141f38, line: 0x3a4d78, accent: 0xffd25e, hp: 0x5ee38a, hpMid: 0xffc94a, hpLow: 0xff5a5a, mp: 0x5cc8ff, shield: 0xd2dcf0, broken: 0xff8a3a, charge: 0xff4a4a, select: 0x2a3f6e },
  elementColor: { phys: 0xdfe4ee, fire: 0xff7a3a, ice: 0x7fdcff, bolt: 0xffe14a, dark: 0xb57cff },
  statusColor: { poison: 0x7ed957, sleep: 0x9aa8ff, mute: 0xc9a0ff, stun: 0xffd25e },
  rankHeight: { common: 84, mini: 150, boss: 220, final: 250 },
  partyFeet: [[846, 384], [908, 430], [970, 476], [1032, 522]],
  cardY: 546, cardH: 94, cardW: 196, cardSlots: 4,
  plateW: 96,
  heroScale: 4,
};

/** Destello: la silueta del sprite en blanco. */
const flash = (s: Phaser.GameObjects.Sprite) => s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
/**
 * Tiñe el sprite multiplicando su color. En Phaser 4, `setTint` solo cambia el color y deja el modo como estaba: tras un
 * destello (`flash`), un enemigo roto quedaba como una silueta. Aquí el modo vuelve siempre al normal.
 */
const tint = (s: Phaser.GameObjects.Sprite, color: number) => s.setTint(color).setTintMode(Phaser.TintModes.MULTIPLY);

interface View {
  c: Combatant;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  baseScale: number;
  shadow: Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse;
  /** Placa con vida, escudo y debilidades (enemigos comunes). */
  plate?: Phaser.GameObjects.Container;
  /** La barra de vida dentro de la placa: es lo único que cambia mientras baja. */
  plateBar?: Phaser.GameObjects.Graphics;
  chargeTag?: Phaser.GameObjects.Container;
  idle?: Phaser.Tweens.Tween;
  aura?: Phaser.GameObjects.Image;
  shownHp: number;
}
interface Card { c: Combatant; box: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Graphics; hp: Phaser.GameObjects.Graphics; mp: Phaser.GameObjects.Graphics; hpText: Phaser.GameObjects.Text; mpText: Phaser.GameObjects.Text; tags: Phaser.GameObjects.Container; face: Phaser.GameObjects.GameObject | null; shownHp: number; shownMp: number; active: boolean }

type DmgEvent = Extract<BEvent, { t: 'dmg' }>;
type UseEvent = Extract<BEvent, { t: 'use' }>;

/** Color del número de un golpe: débil, resistido, al equipo o común. */
export function hitColor(e: DmgEvent): string {
  if (e.weak) return '#ffd24a';
  if (e.resist) return '#a8b0c0';
  return e.target.side === 'party' ? '#ff7a7a' : '#ffffff';
}

/** Etiqueta bajo el número de un golpe (la más importante si hay varias). */
export function hitTag(e: DmgEvent): [string, string] | undefined {
  const t = uiText.battle;
  if (e.weak) return [t.weakHit, '#ffd24a'];
  if (e.crit) return [t.critHit, '#ff9a5a'];
  if (e.resist) return [t.resistHit, '#a8b0c0'];
  if (e.broken) return [t.brokenHit, '#ffb070'];
  return undefined;
}

/** Lecciones que dejan unos eventos (cada una, una vez). `bench`: hay banca (el caído no se levanta solo). */
export function lessonsOf(events: BEvent[], b: Battle): BattleLesson[] {
  const out = new Set<BattleLesson>();
  for (const e of events) {
    if (e.t === 'break' && e.target.side === 'enemy') out.add('break');
    if (e.t === 'reveal' && e.weak) out.add('weakness');
    if (e.t === 'charge') out.add('charge');
    if (e.t === 'buff') out.add('buffs');
    if (e.t === 'status' && e.on) out.add(`status_${e.id}`);
    if (e.t === 'ko' && e.target.side === 'party' && b.living('party').length && !b.bench) out.add('fallen');
  }
  return [...out];
}

/** Ícono de una habilidad según lo que hace. */
export function skillIcon(skill?: SkillDef): string {
  if (!skill) return 'skill';
  if (skill.id === 'attack') return 'attack';
  const dmg = skill.effects.find(e => e.e === 'dmg');
  if (dmg?.e === 'dmg') return dmg.element ?? (skill.breaks ? 'break' : 'phys');
  if (skill.itemCost) return 'special';
  if (skill.effects.some(e => e.e === 'revive')) return 'revive';
  if (skill.effects.some(e => e.e === 'heal' || e.e === 'mp' || e.e === 'cure')) return 'heal';
  if (skill.effects.some(e => e.e === 'scan')) return 'scan';
  if (skill.effects.some(e => e.e === 'taunt')) return 'defense';
  if (skill.effects.some(e => e.e === 'buff' && e.mult > 1)) return skill.effects.some(e => e.e === 'buff' && e.stat === 'def') ? 'defense' : 'buff';
  if (skill.effects.some(e => e.e === 'buff' || e.e === 'status')) return 'debuff';
  return 'skill';
}

export class TurnBattleScene extends Phaser.Scene {
  protected battle!: Battle;
  protected data0!: BattleSceneData;
  protected readonly views = new Map<string, View>();
  private readonly cards = new Map<string, Card>();
  private bossBar: Phaser.GameObjects.Container | null = null;
  private bossView: View | null = null;
  private bossHpBar!: Phaser.GameObjects.Graphics;
  private bossInfo!: Phaser.GameObjects.Container;
  private turnBar!: Phaser.GameObjects.Container;
  private banner: Phaser.GameObjects.Container | null = null;
  protected current: Combatant | null = null;
  private lastUse: UseEvent | null = null;
  private readonly fxDone = new Set<string>();
  private menuInput: MenuInput | null = null;
  protected W = 1152;
  protected H = 648;

  constructor(key = 'battle') { super(key); }

  // ---------- Configuración y ganchos (se sobrescriben) ----------

  /** Medidas y colores. Sobrescríbelo como getter (para otro tamaño, escala desde `this.layout`). */
  protected get battleConfig(): BattleSceneConfig { return scaleConfig(DEFAULT_BATTLE_CONFIG, this.layout.width, this.layout.height); }
  /**
   * Lo mínimo que necesita el dibujo del combate (960×540). En una pantalla más chica en algún sentido, o vertical, la
   * escena se dibuja en un área más grande y la cámara la achica para que entre: nada se encima.
   */
  protected get minLayout(): [number, number] { return [960, 540]; }
  /**
   * El área en que se dibuja la escena y el zoom de la cámara. Con una pantalla de al menos `minLayout`, es la
   * pantalla sin zoom; si no, el área crece hasta cubrir `minLayout` con la forma de la pantalla.
   */
  protected get layout(): { width: number; height: number; zoom: number } {
    const w = this.scale.width, h = this.scale.height, [mw, mh] = this.minLayout;
    const zoom = Math.min(1, w / mw, h / mh);
    return { width: Math.round(w / zoom), height: Math.round(h / zoom), zoom };
  }
  /** Carga lo que el combate necesita (fondo, atlas de enemigos, efectos). */
  protected preloadArt(): void { /* nada */ }
  /** Arma animaciones y texturas antes de dibujar (se llama en cada combate; lo ya hecho se salta). */
  protected prepareArt(): void { /* nada */ }
  /** Fondo y partículas. Por defecto, un degradado. */
  protected drawBackground(): void {
    this.add.graphics().fillGradientStyle(0x1b2440, 0x1b2440, 0x3a2d4f, 0x3a2d4f, 1).fillRect(0, 0, this.W, this.H);
  }
  /** Dibujo de un enemigo (null: un rectángulo). */
  protected foeArt(_c: Combatant): FoeArt | null { return null; }
  /** Dibujo de un integrante: textura, cuadro (mirando a la izquierda) y escala. */
  protected heroArt(_c: Combatant): { key: string; frame?: string | number; scale?: number } | null { return null; }
  /** Sombra bajo un integrante. */
  protected heroShadow(_c: Combatant, x: number, y: number): Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse {
    return this.add.ellipse(x, y - 2, 44, 12, 0x000000, 0.35);
  }
  /** Cara en la tarjeta de un integrante, centrada en (x, y). */
  protected cardFace(_c: Combatant, _x: number, _y: number): Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | null { return null; }
  /** Retrato en el orden de turnos, centrado en (x, y), de `size` píxeles. */
  protected turnIcon(_c: Combatant, _x: number, _y: number, _size: number): Phaser.GameObjects.GameObject | null { return null; }
  /** Cara de un integrante (también de la reserva) en la tabla de quienes suben de nivel, centrada en (x, y). */
  protected memberIcon(_id: string, _x: number, _y: number, _size: number): Phaser.GameObjects.GameObject | null { return null; }
  /** Textura y cuadro de un ícono (comandos, elementos, habilidades); null: sin ícono. */
  protected iconFrame(_name: string): { key: string; frame: string | number } | null { return null; }
  /** Nivel que se muestra (por si el juego lleva otra escala). */
  protected shownLevel(c: Combatant): number { return c.level; }
  /** Nombre de un elemento y su color. */
  protected elementName(el: string): string { return uiText.elements[el] ?? el; }
  protected elementColor(el: string): number { return this.battleConfig.elementColor[el] ?? 0xffffff; }
  /** Toca un sonido. */
  protected sfx(_id: BattleSound): void { /* sin sonido */ }
  /** Música al ganar (antes de las recompensas). */
  protected victoryMusic(): void { /* sin música */ }
  /** Sacude la cámara (para respetar una opción de accesibilidad, por ejemplo). */
  protected shake(ms: number, intensity: number): void { this.cameras.main.shake(ms, intensity); }
  /** La próxima tecla de los menús. */
  protected key(): Promise<MenuKey> { return (this.menuInput ??= new MenuInput(this)).next(); }
  /** Lección la primera vez que pasa algo (el juego decide si ya se vio). */
  protected async lesson(_id: BattleLesson): Promise<void> { /* sin lecciones */ }
  /** Recorrido de la barra de comandos: título y líneas (la barra entera y después una por comando), o null si no toca. */
  protected commandTour(): { title: string; lines: string[] } | null { return null; }
  /** Rótulo de la ronda sobre el orden de turnos. */
  protected roundLabel(round: number): string { return uiText.battle.round(round); }
  /** Nombre de un integrante en la pantalla de victoria. */
  protected memberName(id: string): string { return this.battle.party.find(c => c.id === id)?.name ?? id; }
  /** Efecto y sonido de una acción. Los nombres son los de las animaciones `fx_<nombre>`. */
  protected fxFor(use: UseEvent): { name: string; tint?: number; sound: string } {
    const skill = use.skill ? this.battle.catalog.skills[use.skill] : undefined;
    const item = use.item ? this.battle.catalog.item(use.item) : undefined;
    const effects = skill?.effects ?? item?.effects ?? [];
    const dmg = effects.find(e => e.e === 'dmg');
    if (dmg?.e === 'dmg') {
      const el = dmg.element ?? (dmg.stat === 'atk' ? use.who.attackElement : undefined) ?? 'phys';
      if (el === 'fire') return { name: (dmg.power >= 1.4 || use.targets.length > 1) ? 'explosion' : 'fire', sound: 'fire2' };
      if (el === 'ice') return { name: 'ice', sound: 'ice' };
      if (el === 'bolt') return { name: 'bolt', tint: 0xffffa0, sound: 'bolt' };
      if (el === 'dark') return { name: 'dark', tint: 0xb070ff, sound: 'dark' };
      if (use.who.side === 'enemy') return { name: 'claw', sound: 'hit' };
      if ((dmg.hits ?? 1) > 1 || dmg.random) return { name: 'multi', sound: 'slash' };
      if (skill?.breaks || dmg.power >= 1.6) return { name: 'bigslash', sound: 'slash2' };
      return { name: 'slash', sound: 'slash' };
    }
    if (effects.some(e => e.e === 'revive')) return { name: 'burst', tint: 0xfff0a0, sound: 'heal' };
    if (effects.some(e => e.e === 'heal' || e.e === 'mp' || e.e === 'cure')) return { name: 'heal', tint: 0x9affb0, sound: 'heal' };
    if (effects.some(e => e.e === 'scan')) return { name: 'circle', tint: 0x7fdcff, sound: 'magic' };
    if (effects.some(e => e.e === 'summon')) return { name: 'smoke', sound: 'summon' };
    if (effects.some(e => e.e === 'buff' && e.mult >= 1)) return { name: 'spark', sound: 'buff' };
    return { name: 'smoke', tint: 0xb090ff, sound: 'debuff' };
  }
  /** Algo más al usar una habilidad (un destello de la pantalla, por ejemplo). */
  protected onUse(_use: UseEvent): void { /* nada */ }
  /** Ícono de una habilidad. */
  protected skillIcon(skill?: SkillDef): string { return skillIcon(skill); }

  // ---------- Ciclo de la escena ----------

  init(data: BattleSceneData) {
    this.battle = data.battle; this.data0 = data; this.views.clear(); this.cards.clear();
    this.bossBar = null; this.bossView = null; this.banner = null; this.current = null;
    // La escena se reutiliza: sin esto, una curación antes de la primera acción repetía el efecto del combate anterior.
    this.lastUse = null; this.fxDone.clear();
    this.menuInput = null;
  }

  preload() { this.preloadArt(); }

  create() {
    const { fail } = this.data0;
    if (!fail) { void this.build(); return; }
    try { this.build().catch(fail); } catch (err) { fail(err); }
  }

  /** Dibuja la escena y empieza el combate; la promesa termina con él. */
  private build(): Promise<void> {
    const lay = this.layout;
    this.W = lay.width; this.H = lay.height;
    // Con zoom desde la esquina de arriba a la izquierda: el área de dibujo (0..W, 0..H) cubre la pantalla.
    this.cameras.main.setBackgroundColor(0x000000).setOrigin(0, 0).setZoom(lay.zoom);
    if (!this.textures.exists('softglow')) {
      // Brillo radial suave para las auras de los jefes.
      const cv = this.textures.createCanvas('softglow', 128, 128)!, ctx = cv.getContext();
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); cv.refresh();
    }
    this.prepareArt();
    this.drawBackground();
    const boss = this.battle.enemies.find(e => rankOf(e.enemy));
    this.battle.enemies.forEach((c, i) => this.addFoe(c, i, !!boss));
    this.battle.party.forEach((c, i) => this.addHero(c, i));
    this.turnBar = this.add.container(16, 14).setDepth(30);
    if (boss) this.makeBossBar(this.views.get(boss.key)!);
    this.refreshAll(true);
    this.cameras.main.fadeIn(250);
    return this.loop(boss ?? null);
  }

  private text(x: number, y: number, s: string, size = 20, color = '#eef2fa', bold = false) {
    return this.add.text(x, y, s, { fontFamily: this.battleConfig.font, fontSize: size, color, fontStyle: bold ? 'bold' : 'normal' });
  }
  private icon(name: string, x: number, y: number) {
    const f = this.iconFrame(name);
    return f ? this.add.image(x, y, f.key, f.frame) : null;
  }
  private get cardX0() { const c = this.battleConfig; return this.W - 16 - c.cardSlots * c.cardW - (c.cardSlots - 1) * 8; }

  // ---------- Combatientes ----------
  protected foeSlots(n: number, boss: boolean): [number, number][] {
    const sx = this.W / 1152, sy = this.H / 648, at = (l: [number, number][]) => l.map(([x, y]) => [Math.round(x * sx), Math.round(y * sy)] as [number, number]);
    if (boss) return at([[300, 500], [120, 432], [470, 448], [150, 540], [470, 540]]);
    const all: [number, number][][] = [[], [[300, 470]], [[230, 440], [400, 500]], [[200, 420], [380, 470], [220, 525]],
      [[180, 420], [370, 430], [210, 520], [410, 528]], [[160, 410], [350, 420], [470, 480], [190, 520], [380, 532]]];
    return at(all[Math.min(5, n)].length >= n ? all[Math.min(5, n)] : all[5]);
  }

  private foeScale(c: Combatant, art: FoeArt | null, h: number) {
    if (art?.scale) return art.scale;
    const rank = rankOf(c.enemy) ?? 'common';
    return Phaser.Math.Clamp(Math.round(this.battleConfig.rankHeight[rank] / h), 1, 8);
  }

  private addFoe(c: Combatant, i: number, boss: boolean, slot?: [number, number]) {
    const [x, y] = slot ?? this.foeSlots(this.battle.enemies.length, boss)[i] ?? [150 + i * 60, 470];
    const art = this.foeArt(c);
    const sprite = this.add.sprite(x, y, art ? art.key : '__WHITE', art?.frame).setOrigin(0.5, 1);
    const h = art ? art.h : 16;
    const scale = this.foeScale(c, art, h);
    sprite.setScale(scale).setDepth(5 + y / 1000);
    if (art?.anim && this.anims.exists(art.anim)) sprite.play({ key: art.anim, startFrame: i % (art.frames ?? 1) });
    const w = (art ? art.w : 16) * scale;
    const shadow = this.add.ellipse(x, y - 2, w * 0.8, Math.max(10, w * 0.16), 0x000000, 0.35).setDepth(4);
    const v: View = { c, x, y, sprite, baseScale: scale, shadow, shownHp: c.hp };
    // Respiración: los comunes rebotan, los jefes flotan o se inflan.
    const rank = rankOf(c.enemy);
    v.idle = this.tweens.add({ targets: sprite, scaleY: scale * (rank ? 1.025 : 1.05), scaleX: scale * (rank ? 0.99 : 0.97), duration: rank ? 1400 : 600 + (i % 3) * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (rank && rank !== 'mini') {
      const col = c.weak?.[0] ? this.elementColor(c.weak[0]) : 0xff5050, ah = h * scale;
      v.aura = this.add.image(x, y - ah / 2, 'softglow').setDepth(4).setBlendMode(Phaser.BlendModes.ADD).setTint(col).setDisplaySize(w * 1.6, ah * 1.35).setAlpha(0.5);
      this.tweens.add({ targets: v.aura, alpha: { from: 0.35, to: 0.7 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (!rank || c.summoned) v.plate = this.add.container(x, y + 8).setDepth(20);
    this.views.set(c.key, v);
    return v;
  }

  private addHero(c: Combatant, i: number) {
    const cfg = this.battleConfig;
    const [x, y] = cfg.partyFeet[i] ?? [858 + i * 46, 392 + i * 40];
    const art = this.heroArt(c), scale = art?.scale ?? (art ? cfg.heroScale : 8);
    const shadow = this.heroShadow(c, x, y).setDepth(4);
    const sprite = this.add.sprite(x, y, art?.key ?? '__WHITE', art?.frame).setOrigin(0.5, 1).setScale(scale).setDepth(6 + i / 10);
    const v: View = { c, x, y, sprite, baseScale: scale, shadow, shownHp: c.hp };
    v.idle = this.tweens.add({ targets: sprite, scaleY: scale * 1.03, duration: 700 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.views.set(c.key, v);
    this.makeCard(c, i);
  }

  private makeCard(c: Combatant, i: number) {
    const cfg = this.battleConfig, t = uiText.battle, W = cfg.cardW, H = cfg.cardH;
    const box = this.add.container(this.cardX0 + i * (W + 8), cfg.cardY).setDepth(30);
    const bg = this.add.graphics();
    const face = this.cardFace(c, 42, H / 2);
    const name = this.text(86, 8, c.name, 18, '#ffffff', true);
    const lv = this.text(W - 10, H - 20, t.level(this.shownLevel(c)), 12, '#9fb0d0').setOrigin(1, 0);
    if (name.width > W - 96) name.setFontSize(15);
    const hp = this.add.graphics(), mp = this.add.graphics();
    const hpText = this.text(W - 10, 33, '', 15, '#ffffff', true).setOrigin(1, 0);
    const mpText = this.text(W - 10, 58, '', 13, '#bfe6ff').setOrigin(1, 0);
    const labels = [this.text(86, 34, t.life, 11, '#9fe0a0', true), this.text(86, 58, t.magic, 11, '#8fd8ff', true)];
    const tags = this.add.container(86, 76);
    box.add([bg, ...(face ? [face] : []), name, lv, hp, mp, hpText, mpText, ...labels, tags]);
    this.cards.set(c.key, { c, box, bg, hp, mp, hpText, mpText, tags, face, shownHp: c.hp, shownMp: c.mp, active: false });
  }

  // ---------- Dibujo del estado ----------
  private bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, frac: number, color: number, trail = frac) {
    g.fillStyle(0x000000, 0.55).fillRoundedRect(x - 1, y - 1, w + 2, h + 2, (h + 2) / 2);
    if (trail > frac) g.fillStyle(0xffffff, 0.75).fillRoundedRect(x, y, Math.max(h, w * trail), h, h / 2);
    if (frac > 0) {
      g.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(h, w * frac), h, h / 2);
      g.fillStyle(0xffffff, 0.28).fillRect(x + h / 2, y + 1, Math.max(0, w * frac - h), Math.max(1, h / 3));
    }
  }
  private hpColor(f: number) {
    const col = this.battleConfig.colors;
    if (f > 0.5) return col.hp;
    return f > 0.25 ? col.hpMid : col.hpLow;
  }

  /**
   * Lo que cambia mientras la vida y la magia bajan de a poco: las barras y los números. Va aparte de refreshCard,
   * que rehace también las etiquetas (cada texto nuevo es un canvas que se sube a la GPU): en cada cuadro de la
   * animación solo se redibuja esto.
   */
  private cardBars(card: Card) {
    const c = card.c, f = c.hp / c.stats.hp, W = this.battleConfig.cardW;
    card.hp.clear(); this.bar(card.hp, 121, 39, W - 131 - 40, 7, card.shownHp / c.stats.hp, this.hpColor(card.shownHp / c.stats.hp), Math.max(card.shownHp, c.hp) / c.stats.hp);
    card.mp.clear(); this.bar(card.mp, 121, 63, W - 131 - 40, 5, c.stats.mp ? card.shownMp / c.stats.mp : 0, this.battleConfig.colors.mp);
    let hpCol = '#ffffff';
    if (c.hp <= 0) hpCol = '#ff6a6a';
    else if (f < 0.25) hpCol = '#ffb0a0';
    // setText solo vuelve a dibujar el canvas si el texto cambió.
    card.hpText.setText(`${Math.round(card.shownHp)}`).setColor(hpCol);
    card.mpText.setText(`${Math.round(card.shownMp)}`);
  }

  private refreshCard(card: Card) {
    const c = card.c, f = c.hp / c.stats.hp, cfg = this.battleConfig, col = cfg.colors, W = cfg.cardW, H = cfg.cardH, t = uiText.battle;
    const g = card.bg.clear();
    g.fillStyle(card.active ? col.panel2 : col.panel, card.active ? 0.97 : 0.88).fillRoundedRect(0, 0, W, H, 12);
    if (card.active) { g.lineStyle(3, col.accent, 1).strokeRoundedRect(1.5, 1.5, W - 3, H - 3, 12); g.fillStyle(col.accent, 1).fillRoundedRect(10, H - 5, W - 20, 3, 1.5); }
    else g.lineStyle(1.5, c.hp <= 0 ? 0x5a2a2a : col.line, 1).strokeRoundedRect(0.75, 0.75, W - 1.5, H - 1.5, 12);
    if (c.hp > 0 && f < 0.25) g.fillStyle(0xff3030, 0.12).fillRoundedRect(0, 0, W, H, 12);
    this.cardBars(card);
    const face = card.face as (Phaser.GameObjects.Sprite & Phaser.GameObjects.Components.Alpha) | null;
    if (face) { face.setAlpha(c.hp > 0 ? 1 : 0.35); face.setTint?.(c.hp > 0 ? 0xffffff : 0x8a6a6a); }
    card.tags.removeAll(true);
    let tx = 0;
    const tag = (s: string, color: number) => {
      const l = this.text(tx + 5, 1, s, 11, '#0b1222', true);
      const bgc = this.add.graphics().fillStyle(color, 1).fillRoundedRect(tx, 0, l.width + 10, 15, 4);
      card.tags.add([bgc, l]); tx += l.width + 14;
    };
    if (c.hp <= 0) {
      // Con banca no se levanta solo: si nadie lo revive, sale al empezar esa ronda.
      const r = this.battle.reviveRound(c), out = this.battle.leaveRound(c);
      let ko = t.ko;
      if (r) ko = t.koBack(r);
      else if (out && this.battle.bench?.length) ko = t.koLeaves(out);
      tag(ko, 0xff6a6a);
    }
    if (c.charging && c.hp > 0) tag(t.charging, 0xffd25e);
    for (const s of c.statuses) tag(t.statusTag[s.id] ?? s.id.slice(0, 3).toUpperCase(), cfg.statusColor[s.id] ?? 0xd2dcf0);
    const up = c.buffs.filter(b => b.mult > 1).length, down = c.buffs.filter(b => b.mult < 1).length;
    if (up) tag(`▲${up}`, 0x7fd4ff);
    if (down) tag(`▼${down}`, 0xff9a5a);
    if (c.guard) tag(t.guarding, 0xd2dcf0);
  }

  /** Íconos de debilidad: los descubiertos con su elemento; los que faltan, con un signo de pregunta. */
  private weakRow(c: Combatant, x: number, y: number, into: Phaser.GameObjects.Container, size = 1) {
    const weak = c.weak ?? [], known = weak.filter(el => this.battle.knows(c, el)), unknown = weak.length - known.length;
    let dx = 0;
    for (const el of known) {
      const ic = this.icon(el, x + dx, y);
      if (ic) into.add(ic.setOrigin(0, 0.5).setScale(size));
      dx += 24 * size + 2;
    }
    for (let k = 0; k < unknown; k++) {
      const g = this.add.graphics().fillStyle(0x0b1222, 0.85).fillRoundedRect(x + dx, y - 11 * size, 22 * size, 22 * size, 5).lineStyle(1.5, 0x8a9abd, 1).strokeRoundedRect(x + dx, y - 11 * size, 22 * size, 22 * size, 5);
      into.add([g, this.text(x + dx + 11 * size, y, '?', 15 * size, '#c8d4ea', true).setOrigin(0.5)]);
      dx += 24 * size + 2;
    }
    return dx;
  }

  private shieldBadge(c: Combatant, x: number, y: number, into: Phaser.GameObjects.Container, big = false) {
    const col = this.battleConfig.colors, broken = this.battle.isBroken(c), r = big ? 15 : 12;
    const g = this.add.graphics();
    const pts = [[0, -r], [r * 0.9, -r * 0.55], [r * 0.8, r * 0.45], [0, r], [-r * 0.8, r * 0.45], [-r * 0.9, -r * 0.55]].map(([px, py]) => new Phaser.Math.Vector2(x + px, y + py));
    g.fillStyle(broken ? col.broken : 0x2a3a5c, 1).fillPoints(pts, true).lineStyle(2, broken ? 0xffe0b0 : col.shield, 1).strokePoints(pts, true);
    into.add([g, this.text(x, y + 1, broken ? '!' : `${c.shield ?? 0}`, big ? 16 : 13, '#ffffff', true).setOrigin(0.5)]);
  }

  /** La barra de vida de la placa de un enemigo (lo único que cambia mientras baja). */
  private plateBar(v: View) {
    const g = v.plateBar, c = v.c, w = this.battleConfig.plateW;
    if (!g?.active) return;
    g.clear();
    this.bar(g, -w / 2 + 14, 0, w - 14, 6, v.shownHp / c.stats.hp, this.hpColor(v.shownHp / c.stats.hp), Math.max(v.shownHp, c.hp) / c.stats.hp);
  }

  private refreshPlate(v: View) {
    if (!v.plate) return;
    v.plate.removeAll(true);
    v.plateBar = undefined;
    const c = v.c;
    if (c.hp <= 0) return;
    v.plateBar = this.add.graphics();
    this.plateBar(v);
    v.plate.add(v.plateBar);
    const w = this.battleConfig.plateW;
    this.shieldBadge(c, -w / 2 + 2, 3, v.plate);
    const row = this.add.container(0, 0);
    const span = this.weakRow(c, 0, 24, row);
    row.x = -span / 2;
    v.plate.add(row);
    if (this.battle.isBroken(c)) v.plate.add(this.text(0, -16, uiText.battle.broken, 14, '#ffb070', true).setOrigin(0.5).setStroke('#000000', 4));
    for (const [k, s] of c.statuses.entries()) v.plate.add(this.text(w / 2 + 6, -2 + k * 14, uiText.battle.statusTag[s.id] ?? s.id.slice(0, 3).toUpperCase(), 11, '#ffffff', true).setBackgroundColor('#00000088'));
  }

  private makeBossBar(v: View) {
    this.bossView = v;
    const c = v.c, rank = rankOf(c.enemy) ?? 'boss', col = this.battleConfig.colors;
    const bw = this.W - 384;
    const box = this.add.container(368, 12).setDepth(30);
    const bg = this.add.graphics().fillStyle(col.panel, 0.88).fillRoundedRect(0, 0, bw, 64, 12).lineStyle(1.5, rank === 'final' ? 0xff60c0 : col.line, 1).strokeRoundedRect(0.75, 0.75, bw - 1.5, 62.5, 12);
    const label = this.text(14, 7, uiText.battle.rank[rank], 12, rank === 'mini' ? '#9fd0ff' : '#ff9a8a', true);
    const name = this.text(14 + label.width + 10, 3, c.name, 20, '#ffffff', true);
    const title = this.text(name.x + name.width + 10, 8, c.enemy?.title ?? '', 14, '#b8c4dc');
    title.setFontStyle('italic');
    this.bossHpBar = this.add.graphics();
    this.bossInfo = this.add.container(0, 0);
    box.add([bg, label, name, title, this.bossHpBar, this.bossInfo]);
    this.bossBar = box;
  }

  /** Ancho de la barra de vida del jefe: deja lugar a su derecha para el escudo y las debilidades. */
  private get bossHpW() { return this.W - 384 - 208; }

  /** La barra de vida del jefe con sus marcas de fase (lo único que cambia mientras baja). */
  private bossHp() {
    const v = this.bossView;
    if (!v || !this.bossBar) return;
    const c = v.c, f = v.shownHp / c.stats.hp;
    this.bossHpBar.clear();
    let color: number = 0xff4a5a;
    if (c.hp <= 0) color = 0x555555;
    else if (this.battle.isBroken(c)) color = this.battleConfig.colors.broken;
    const hw = this.bossHpW;
    this.bar(this.bossHpBar, 14, 36, hw, 12, f, color, Math.max(v.shownHp, c.hp) / c.stats.hp);
    // Marcas de fase sobre la barra.
    for (const p of c.enemy?.phases ?? []) this.bossHpBar.fillStyle(0xffffff, 0.8).fillRect(14 + hw * p.below - 1, 33, 2, 18);
  }

  private refreshBoss() {
    const v = this.bossView;
    if (!v || !this.bossBar) return;
    const c = v.c;
    this.bossHp();
    this.bossInfo.removeAll(true);
    const sx = 14 + this.bossHpW + 26;
    this.shieldBadge(c, sx, 42, this.bossInfo, true);
    this.weakRow(c, sx + 24, 42, this.bossInfo);
    // Sin guardia y el ataque que carga cuelgan bajo la barra, a la derecha: en la fila del nombre chocaban con los
    // títulos largos.
    const tags: [string, number][] = [];
    if (c.charging) tags.push([`⚠ ${this.battle.catalog.skills[c.charging]?.name ?? c.charging}`, 0xb01c2c]);
    if (this.battle.isBroken(c)) tags.push([uiText.battle.noGuard, 0xb8561a]);
    let right = this.W - 384 - 10;
    for (const [label, color] of tags) {
      const l = this.text(0, 0, label, 13, '#ffffff', true).setOrigin(1, 0.5);
      const w = l.width + 20;
      const g = this.add.graphics().fillStyle(color, 0.94).fillRoundedRect(right - w, 66, w, 22, 11);
      this.bossInfo.add([g, l.setPosition(right - 10, 77)]);
      right -= w + 6;
    }
  }

  /**
   * Orden de turnos, arriba a la izquierda: lo que queda de la ronda, una raya que marca su fin y, más chicos y
   * apagados, los primeros de la ronda siguiente (Battle.nextOrder). Son 8 casillas en total, así que de la siguiente
   * se ve más a medida que avanza la actual.
   */
  protected refreshTurns() {
    this.turnBar.removeAll(true);
    const b = this.battle, col = this.battleConfig.colors;
    const label = this.text(0, 0, this.roundLabel(Math.max(1, b.round)), 12, '#c8d4ea', true).setStroke('#000000', 4);
    this.turnBar.add(label);
    const SLOTS = 8, cy = 39;
    const icon = (c: Combatant, x: number, size: number, now: boolean, alpha: number) => {
      const g = this.add.graphics();
      const enemy = c.side === 'enemy';
      g.fillStyle(enemy ? 0x3a1420 : 0x14284a, 0.92).fillRoundedRect(x, cy - size / 2, size, size, 8);
      const sideCol = enemy ? 0xff6a7a : 0x6aa0ff;
      g.lineStyle(now ? 2.5 : 1.5, now ? col.accent : sideCol, 1).strokeRoundedRect(x, cy - size / 2, size, size, 8);
      const parts: Phaser.GameObjects.GameObject[] = [g];
      const pic = this.turnIcon(c, x + size / 2, cy, size);
      if (pic) parts.push(pic);
      if (enemy && c.charging) parts.push(this.text(x + size - 4, cy - size / 2 - 4, '!', 14, '#ff6a6a', true).setStroke('#000000', 4));
      for (const o of parts) (o as unknown as Phaser.GameObjects.Components.Alpha).setAlpha(alpha);
      this.turnBar.add(parts);
    };
    // Lo que queda de esta ronda (el que actúa, más grande y con borde dorado).
    const idx = this.current ? b.queue.indexOf(this.current) : -1;
    const now = b.queue.slice(Math.max(0, idx)).filter(c => c.hp > 0);
    let x = 0, shown = 0;
    for (const [i, c] of now.entries()) {
      const first = i === 0 && !!this.current, slot = first ? 42 : 36;
      if (shown === SLOTS) break;
      icon(c, x, first ? 38 : 32, first, 1);
      x += slot; shown++;
    }
    // Si la ronda no cabe entera, su fin no está a la vista: no se marca.
    if (shown < now.length) { this.turnBar.add(this.text(x + 4, cy - 10, '…', 18, '#c8d4ea', true).setStroke('#000000', 4)); return; }
    if (!b.queue.length) return;
    // Fin de la ronda: una raya dorada y, después, la siguiente.
    const sep = x + 3;
    this.turnBar.add(this.add.graphics().fillStyle(col.accent, 0.95).fillRoundedRect(sep, cy - 21, 3, 42, 1.5));
    x = sep + 9;
    const nextLabel = this.text(0, 0, uiText.battle.round(b.round + 1), 12, '#8e9ab4', true).setStroke('#000000', 4);
    const upcoming = b.nextOrder().slice(0, SLOTS - shown);
    if (upcoming.length && x >= label.width + 12) this.turnBar.add(nextLabel.setPosition(x, 0)); else nextLabel.destroy();
    for (const c of upcoming) {
      icon(c, x, 26, false, 0.5);
      x += 30;
    }
  }

  protected refreshAll(instant = false) {
    for (const v of this.views.values()) {
      if (instant) v.shownHp = v.c.hp;
      this.refreshPlate(v);
      const broken = this.battle.isBroken(v.c);
      if (v.c.side === 'enemy' && v.c.hp > 0) tint(v.sprite, broken ? 0x9aa8c8 : 0xffffff);
      if (v.c.side === 'party') {
        tint(v.sprite, v.c.hp > 0 ? 0xffffff : 0x8a8a9a).setAngle(v.c.hp > 0 ? 0 : -90).setAlpha(v.c.hp > 0 ? 1 : 0.75);
        if (v.c.hp <= 0) v.idle?.pause(); else v.idle?.resume();
      }
      this.chargeTag(v);
    }
    for (const card of this.cards.values()) { if (instant) { card.shownHp = card.c.hp; card.shownMp = card.c.mp; } this.refreshCard(card); }
    this.refreshBoss();
    this.refreshTurns();
  }

  /**
   * Las barras bajan de a poco, dejando ver cuánto se perdió. Etiquetas, escudo y debilidades se rehacen una vez al
   * empezar; en cada cuadro solo se redibujan las barras y los números.
   */
  private animateBars() {
    for (const card of this.cards.values()) {
      this.refreshCard(card);
      if (card.shownHp === card.c.hp && card.shownMp === card.c.mp) continue;
      this.tweens.addCounter({ from: 0, to: 1, duration: 380, ease: 'Cubic.easeOut', onUpdate: tw => {
        const t = tw.getValue() ?? 1;
        card.shownHp += (card.c.hp - card.shownHp) * t; card.shownMp += (card.c.mp - card.shownMp) * t;
        this.cardBars(card);
      }, onComplete: () => { card.shownHp = card.c.hp; card.shownMp = card.c.mp; this.cardBars(card); } });
    }
    for (const v of this.views.values()) {
      if (v.c.side !== 'enemy' || v.shownHp === v.c.hp) continue;
      this.refreshPlate(v);
      if (v === this.bossView) this.refreshBoss();
      this.tweens.addCounter({ from: v.shownHp, to: v.c.hp, duration: 420, ease: 'Cubic.easeOut', onUpdate: tw => { v.shownHp = tw.getValue() ?? v.c.hp; this.plateBar(v); if (v === this.bossView) this.bossHp(); } });
    }
  }

  /** Quita la etiqueta de ataque cargado y su vaivén (un tween no se detiene solo al destruir su objeto). */
  private dropChargeTag(v: View) {
    if (v.chargeTag) { this.tweens.killTweensOf(v.chargeTag); v.chargeTag.destroy(); }
    v.chargeTag = undefined;
  }

  private chargeTag(v: View) {
    const charging = v.c.charging && v.c.hp > 0;
    if (!charging) { this.dropChargeTag(v); return; }
    if (v.chargeTag) return;
    const top = v.y - v.sprite.displayHeight - 18;
    const ally = v.c.side === 'party';
    const l = this.text(0, 0, `${ally ? '✦' : '⚠'} ${this.battle.catalog.skills[v.c.charging!]?.name ?? v.c.charging}`, 15, ally ? '#0b1222' : '#ffffff', true).setOrigin(0.5);
    const g = this.add.graphics().fillStyle(ally ? 0xffd25e : 0xb01c2c, 0.92).fillRoundedRect(-l.width / 2 - 10, -13, l.width + 20, 26, 13);
    v.chargeTag = this.add.container(v.x, top, [g, l]).setDepth(25);
    this.tweens.add({ targets: v.chargeTag, y: top - 6, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---------- Animación de eventos ----------
  protected wait(ms: number) { return new Promise<void>(res => this.time.delayedCall(ms, res)); }

  /** Cinta arriba al centro con un texto (y un ícono); con `ms`, se va sola. */
  protected showBanner(label: string, opts: { icon?: string; color?: number; sub?: string; ms?: number } = {}) {
    this.banner?.destroy();
    const col = this.battleConfig.colors;
    const l = this.text(0, 0, label, 22, '#ffffff', true).setOrigin(0.5);
    const ic = opts.icon ? this.icon(opts.icon, 0, 0) : null;
    const iconW = ic ? 30 : 0;
    const w = l.width + 44 + iconW, y = this.bossBar ? 104 : 46;
    const g = this.add.graphics().fillStyle(col.panel, 0.92).fillRoundedRect(-w / 2, -20, w, 40, 20).lineStyle(2, opts.color ?? col.line, 1).strokeRoundedRect(-w / 2, -20, w, 40, 20);
    const parts: Phaser.GameObjects.GameObject[] = [g, l];
    l.x = iconW / 2;
    if (ic) parts.push(ic.setPosition(-w / 2 + 30, 0));
    if (opts.sub) parts.push(this.text(0, 30, opts.sub, 15, '#c8d4ea').setOrigin(0.5).setStroke('#000000', 4));
    const box = this.add.container(this.W / 2, y, parts).setDepth(40).setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, y: { from: y - 8, to: y }, duration: 140 });
    this.banner = box;
    if (opts.ms) this.time.delayedCall(opts.ms, () => { if (this.banner === box) { this.tweens.add({ targets: box, alpha: 0, duration: 200, onComplete: () => box.destroy() }); this.banner = null; } });
  }

  private dropBanner() { this.banner?.destroy(); this.banner = null; }

  private float(v: View, s: string, color: string, size = 34, tag?: [string, string], dy = 0) {
    const top = v.y - v.sprite.displayHeight * (v.c.side === 'party' ? 0.9 : 0.6) + dy;
    const x = v.x + Phaser.Math.Between(-14, 14);
    const l = this.text(x, top, s, size, color, true).setOrigin(0.5).setStroke('#0b0b14', 6).setDepth(50).setScale(1.5);
    this.tweens.add({ targets: l, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: l, y: top - 44, alpha: 0, delay: 520, duration: 520, onComplete: () => l.destroy() });
    if (tag) {
      const tt = this.text(x, top - size * 0.8, tag[0], 15, tag[1], true).setOrigin(0.5).setStroke('#0b0b14', 5).setDepth(50);
      this.tweens.add({ targets: tt, y: tt.y - 40, alpha: 0, delay: 520, duration: 520, onComplete: () => tt.destroy() });
    }
  }

  /** Efecto sobre un combatiente (la animación `fx_<nombre>`, si existe). */
  protected playFx(name: string, v: { x: number; y: number; sprite: Phaser.GameObjects.Sprite }, opts: { tint?: number; scale?: number; at?: 'center' | 'feet'; flipX?: boolean } = {}) {
    if (!this.anims.exists(`fx_${name}`)) return;
    const y = opts.at === 'feet' ? v.y - 10 : v.y - v.sprite.displayHeight * 0.5;
    const s = this.add.sprite(v.x, y, `fx_${name}`).setScale(opts.scale ?? 3).setDepth(45).setFlipX(!!opts.flipX);
    if (opts.tint !== undefined) s.setTint(opts.tint);
    s.play(`fx_${name}`);
    s.once('animationcomplete', () => s.destroy());
  }

  private async lunge(v: View, magic: boolean) {
    const dir = v.c.side === 'party' ? -1 : 1;
    if (magic) {
      this.playFx('circle', v, { at: 'feet', scale: 3, tint: 0xa0d0ff });
      this.tweens.add({ targets: v.sprite, y: v.y - 6, duration: 160, yoyo: true });
      await this.wait(220);
      return;
    }
    this.sfx('whoosh');
    await new Promise<void>(res => this.tweens.add({ targets: v.sprite, x: v.x + dir * 36, duration: 120, ease: 'Quad.easeOut', yoyo: true, hold: 60, onComplete: () => res() }));
  }

  private hitReact(v: View, big: boolean) {
    this.tweens.killTweensOf(v.sprite);
    v.sprite.x = v.x;
    flash(v.sprite);
    this.time.delayedCall(70, () => {
      if (v.c.hp <= 0) return;
      v.sprite.clearTint();
      if (this.battle.isBroken(v.c)) tint(v.sprite, 0x9aa8c8);
    });
    this.tweens.add({ targets: v.sprite, x: v.x + (v.c.side === 'party' ? 8 : -8), duration: 45, yoyo: true, repeat: big ? 3 : 1, onComplete: () => { v.sprite.x = v.x; this.restartIdle(v); } });
    if (big) this.shake(140, 0.006);
  }
  private restartIdle(v: View) {
    if (v.c.hp <= 0) return;
    v.idle?.remove();
    const rank = rankOf(v.c.enemy), s = v.baseScale;
    v.sprite.setScale(s);
    // Respira: el equipo poco, los jefes algo más y los comunes más.
    let sy = 1.05, sx = 0.97;
    if (v.c.side === 'party') { sy = 1.03; sx = 1; }
    else if (rank) { sy = 1.025; sx = 0.99; }
    v.idle = this.tweens.add({ targets: v.sprite, scaleY: s * sy, scaleX: s * sx, duration: rank ? 1400 : 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private async koFoe(v: View) {
    v.idle?.remove();
    this.sfx('ko');
    this.dropChargeTag(v);
    const rank = rankOf(v.c.enemy);
    if (rank && !v.c.summoned) {
      // Un jefe cae con fuerza: destellos, temblor y se deshace en luz.
      this.shake(700, 0.01);
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 110, () => { this.playFx('explosion', { ...v, x: v.x + Phaser.Math.Between(-60, 60), y: v.y - Phaser.Math.Between(0, 80) }, { scale: 3 }); this.sfx('boom'); });
      this.tweens.add({ targets: v.sprite, alpha: 0, duration: 1100, delay: 300, onUpdate: () => flash(v.sprite) });
      this.tweens.add({ targets: [v.aura, v.shadow].filter(Boolean), alpha: 0, duration: 900 });
      await this.wait(900);
    } else {
      flash(v.sprite);
      this.tweens.add({ targets: v.sprite, alpha: 0, scaleY: v.baseScale * 0.2, scaleX: v.baseScale * 1.4, duration: 320, ease: 'Quad.easeIn' });
      this.tweens.add({ targets: v.shadow, alpha: 0, duration: 320 });
      this.playFx('smoke', v, { scale: 2, at: 'feet' });
    }
    v.plate?.removeAll(true);
  }

  private async breakFx(v: View) {
    this.sfx('break');
    this.shake(260, 0.012);
    this.cameras.main.flash(120, 255, 220, 160);
    this.playFx('cutx', v, { scale: 5, tint: 0xffd0a0 });
    // Esquirlas del escudo.
    for (let k = 0; k < 14; k++) {
      const r = this.add.rectangle(v.x, v.y - v.sprite.displayHeight * 0.5, 6, 6, k % 2 ? 0xd2dcf0 : 0xffb070).setDepth(46);
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2), d = Phaser.Math.Between(60, 140);
      this.tweens.add({ targets: r, x: r.x + Math.cos(a) * d, y: r.y + Math.sin(a) * d + 30, angle: 360, alpha: 0, duration: 650, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
    }
    const l = this.text(v.x, v.y - v.sprite.displayHeight - 10, uiText.battle.breakBanner, 30, '#ffd060', true).setOrigin(0.5).setStroke('#3a1000', 7).setDepth(52).setScale(0.4);
    this.tweens.add({ targets: l, scale: 1.1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: l, alpha: 0, y: l.y - 30, delay: 900, duration: 400, onComplete: () => l.destroy() });
    await this.wait(550);
  }

  /** Lección la primera vez que pasa algo: quita la cinta y llama al gancho. */
  private async teach(id: BattleLesson) {
    this.dropBanner();
    await this.lesson(id);
  }

  private async show(events: BEvent[]) {
    // Las lecciones se muestran al terminar de mostrar lo ocurrido, no a mitad de una animación.
    const lessons = lessonsOf(events, this.battle);
    await this.showEvents(events);
    for (const id of lessons) await this.teach(id);
  }

  private async showEvents(events: BEvent[]) {
    const t = uiText.battle, col = this.battleConfig.colors;
    for (const e of events) {
      switch (e.t) {
        case 'use': {
          this.lastUse = e; this.fxDone.clear();
          const fx = this.fxFor(e);
          const skill = e.skill ? this.battle.catalog.skills[e.skill] : undefined;
          const icon = e.item ? 'item' : this.skillIcon(skill);
          this.showBanner(e.skill === 'attack' ? `${e.who.name}` : `${e.who.name} · ${e.name}`, { icon, color: e.who.side === 'enemy' ? 0xff6a7a : col.accent, ms: 1200 });
          const v = this.views.get(e.who.key);
          if (v) await this.lunge(v, !!skill?.magic || !!e.item || !skill?.effects.some(x => x.e === 'dmg' && x.stat === 'atk'));
          // Efectos que no dejan otro evento visible (mejoras, curas totales): se muestran sobre cada objetivo ahora.
          const visibleLater = (skill?.effects ?? (e.item ? this.battle.catalog.item(e.item).effects : undefined) ?? []).some(x => x.e === 'dmg' || x.e === 'heal');
          if (!visibleLater) for (const tg of e.targets) { const tv = this.views.get(tg.key); if (tv) this.playFx(fx.name, tv, { tint: fx.tint }); }
          if (!visibleLater) this.sfx(fx.sound);
          this.onUse(e);
          break;
        }
        case 'msg': this.showBanner(e.text, { ms: Math.max(1100, e.text.length * 40) }); await this.wait(Math.max(650, e.text.length * 30)); break;
        case 'dmg': {
          const v = this.views.get(e.target.key);
          if (!v) break;
          if (this.lastUse && e.source && !this.fxDone.has(e.target.key)) {
            const fx = this.fxFor(this.lastUse);
            this.playFx(fx.name, v, { tint: fx.tint, flipX: e.source.side === 'party' });
            this.sfx(fx.sound);
          }
          this.fxDone.add(e.target.key);
          this.sfx(e.crit ? 'crit' : 'hit');
          this.float(v, `${e.n}`, hitColor(e), e.crit || e.weak ? 40 : 34, hitTag(e));
          this.hitReact(v, e.crit || e.weak);
          this.animateBars();
          await this.wait(e.weak || e.crit ? 360 : 260);
          break;
        }
        case 'heal': {
          const v = this.views.get(e.target.key);
          if (!v) break;
          if (this.lastUse && !this.fxDone.has(e.target.key)) { const fx = this.fxFor(this.lastUse); this.playFx(fx.name, v, { tint: fx.tint }); this.sfx('heal'); }
          this.fxDone.add(e.target.key);
          this.float(v, `+${e.n}`, '#7bf09a');
          this.animateBars();
          await this.wait(260);
          break;
        }
        case 'mp': {
          const v = this.views.get(e.target.key);
          if (v) this.float(v, `+${e.n} ${t.magic}`, '#8fd8ff', 26);
          this.animateBars();
          await this.wait(220);
          break;
        }
        case 'status': {
          const v = this.views.get(e.target.key);
          if (v && e.on) { this.float(v, statusName(e.id, this.battle.catalog).toUpperCase(), '#d8b0ff', 22); this.playFx('smoke', v, { tint: this.battleConfig.statusColor[e.id] ?? 0xd8b0ff, scale: 2 }); }
          this.refreshAll();
          await this.wait(e.on ? 380 : 160);
          break;
        }
        case 'buff': {
          const v = this.views.get(e.target.key);
          if (v) this.float(v, `${(e.up ? '▲' : '▼').repeat(e.stacks)} ${t.statShort[e.stat] ?? e.stat}${e.stacks >= battleRules(this.battle.catalog).maxStacks ? ` ${t.max}` : ''}`, e.up ? '#8fd8ff' : '#ff9a5a', 22);
          this.refreshAll();
          await this.wait(150);
          break;
        }
        case 'ko': {
          const v = this.views.get(e.target.key);
          if (v && e.target.side === 'enemy') await this.koFoe(v);
          else if (v) { this.sfx('ko'); this.showBanner(t.falls(e.target.name), { color: 0xff6a6a, ms: 900 }); }
          this.refreshAll();
          await this.wait(260);
          break;
        }
        case 'revive': { const v = this.views.get(e.target.key); if (v) { this.playFx('burst', v, { tint: 0xfff0a0 }); this.float(v, t.standUp, '#fff0a0', 24); } this.refreshAll(); if (v) this.restartIdle(v); await this.wait(420); break; }
        case 'guard': {
          const v = this.views.get(e.who.key);
          this.sfx('guard');
          if (v) this.playFx('shield', v, { scale: 3, at: 'feet' });
          this.showBanner(t.guards(e.who.name), { icon: 'guard', ms: 900 });
          this.refreshAll();
          await this.wait(380);
          break;
        }
        case 'shield': { this.refreshAll(); break; }
        case 'break': {
          const v = this.views.get(e.target.key);
          if (v) await this.breakFx(v);
          this.refreshAll();
          break;
        }
        case 'recover': {
          const v = this.views.get(e.target.key);
          if (v) { v.sprite.clearTint(); this.playFx('shield', v, { scale: 4 }); }
          this.showBanner(t.recovers(e.target.name), { ms: 1000 });
          this.refreshAll();
          await this.wait(500);
          break;
        }
        case 'reveal': {
          const v = this.views.get(e.target.key);
          if (v) this.float(v, e.weak ? t.weakTo(this.elementName(e.el)) : t.resists(this.elementName(e.el)), e.weak ? '#ffd24a' : '#a8b0c0', 20, undefined, Math.min(90, v.sprite.displayHeight * 0.45));
          this.refreshAll();
          await this.wait(320);
          break;
        }
        case 'charge': {
          const v = this.views.get(e.who.key);
          this.sfx('charge');
          const ally = e.who.side === 'party';
          this.showBanner(t.prepares(e.who.name, e.name), ally ? { color: col.accent, sub: t.chargeAlly, ms: 2000 } : { color: col.charge, sub: t.chargeFoe, ms: 2000 });
          if (v) {
            this.tweens.add({ targets: v.sprite, scale: v.baseScale * 1.12, duration: 200, yoyo: true, repeat: 1, onStart: () => tint(v.sprite, ally ? 0xffe080 : 0xff8080), onComplete: () => { v.sprite.clearTint(); this.restartIdle(v); } });
            this.playFx('aura', v, { scale: 6, tint: ally ? 0xffd040 : 0xff4040 });
          }
          this.refreshAll();
          await this.wait(1000);
          break;
        }
        case 'cancel': {
          const v = this.views.get(e.who.key);
          if (v) this.float(v, t.interrupted, '#ffd060', 24);
          this.sfx('break');
          this.refreshAll();
          await this.wait(500);
          break;
        }
        case 'phase': await this.phase(e.who, e.text); break;
        case 'swap': {
          // Banca: el caído se desvanece y en su lugar (misma posición, misma tarjeta) entra el siguiente.
          const old = this.views.get(e.out.key), card = this.cards.get(e.out.key);
          if (old) { old.idle?.stop(); this.tweens.add({ targets: [old.sprite, old.shadow], alpha: 0, duration: 300, onComplete: () => { old.sprite.destroy(); old.shadow.destroy(); } }); }
          card?.box.destroy();
          await this.wait(320);
          this.addHero(e.in, this.battle.party.indexOf(e.in));
          const v = this.views.get(e.in.key)!;
          v.sprite.setAlpha(0);
          this.tweens.add({ targets: v.sprite, alpha: 1, duration: 350 });
          this.playFx('burst', v, { tint: 0xfff0a0 });
          this.float(v, t.enters, '#fff0a0', 24);
          this.sfx('summon');
          this.refreshAll();
          await this.wait(500);
          break;
        }
        case 'summon': {
          this.sfx('summon');
          const boss = !!this.bossView;
          const used = new Set([...this.views.values()].filter(v => v.c.side === 'enemy' && v.c.hp > 0).map(v => `${v.x},${v.y}`));
          for (const c of e.added) {
            const slot = this.foeSlots(5, boss).find(s => !used.has(`${s[0]},${s[1]}`)) ?? [160 + Math.random() * 300, 440 + Math.random() * 80] as [number, number];
            used.add(`${slot[0]},${slot[1]}`);
            const v = this.addFoe(c, this.battle.enemies.indexOf(c), boss, slot);
            v.sprite.setAlpha(0);
            this.playFx('smoke', v, { scale: 4, at: 'feet' });
            this.tweens.add({ targets: v.sprite, alpha: 1, duration: 400 });
          }
          this.showBanner(t.arrive(e.added.map(a => a.name)), { ms: 1300 });
          this.refreshAll();
          await this.wait(700);
          break;
        }
      }
    }
    this.refreshAll();
  }

  private async phase(c: Combatant, line: string) {
    const v = this.views.get(c.key);
    this.sfx('phase');
    this.cameras.main.flash(300, 255, 255, 255);
    this.shake(500, 0.012);
    if (v) {
      flash(v.sprite);
      this.tweens.add({ targets: v.sprite, scale: v.baseScale * 1.15, duration: 250, yoyo: true, onComplete: () => { v.sprite.clearTint(); this.restartIdle(v); } });
      this.playFx('explosion', v, { scale: 5 });
    }
    // La frase del jefe, en un cuadro propio.
    const l = this.text(0, 0, line, 20, '#ffffff').setWordWrapWidth(760).setOrigin(0.5);
    const w = Math.min(820, l.width + 60), h = l.height + 36;
    const g = this.add.graphics().fillStyle(0x12060c, 0.95).fillRoundedRect(-w / 2, -h / 2, w, h, 14).lineStyle(2, 0xff6a7a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    const box = this.add.container(this.W / 2, 196, [g, l]).setDepth(60).setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 200 });
    await this.okKey(2600);
    box.destroy();
    this.refreshAll();
  }

  /**
   * Espera {ok} o {cancel}, con un tope de ms si se da. Si se apretó, suena el paso de diálogo; al vencer el tope, la
   * espera de la tecla se suelta (si no, la tecla siguiente sonaría dos veces).
   */
  protected async okKey(ms?: number) {
    let open = true;
    const key = (async () => {
      for (;;) {
        const k = await this.key();
        if (!open) return;
        if (k === 'ok' || k === 'cancel') { this.sfx('advance'); return; }
      }
    })();
    await (ms === undefined ? key : Promise.race([this.wait(ms), key]));
    open = false;
  }

  // ---------- Elección de acciones ----------
  private setActive(c: Combatant | null) {
    const cfg = this.battleConfig;
    for (const card of this.cards.values()) {
      const on = card.c === c;
      if (card.active !== on) { card.active = on; this.tweens.add({ targets: card.box, y: cfg.cardY - (on ? 10 : 0), duration: 140 }); }
      this.refreshCard(card);
    }
    for (const v of this.views.values()) if (v.c.side === 'party') {
      const on = v.c === c;
      this.tweens.add({ targets: v.sprite, x: v.x - (on ? 28 : 0), duration: 160 });
    }
  }

  /**
   * Ayuda de un comando de la barra (0 atacar, 1 habilidad, 2 objeto, 3 defender, 4 huir, 5 estado) para quien elige
   * (`this.current`). Un juego puede dar una más precisa; por ejemplo, cuánta magia recupera al defender (`b.guardMp`).
   */
  protected commandHelp(i: number, b: Battle): string {
    const t = uiText.battle;
    return i === 4 && !b.canEscape ? t.noEscape : t.help[i];
  }

  /** Barra de comandos horizontal: seis botones con ícono y el nombre del elegido encima. */
  private async commandBar(b: Battle): Promise<number> {
    const t = uiText.battle, cfg = this.battleConfig, col = cfg.colors;
    const names = t.commands, icons = ['attack', 'skill', 'item', 'guard', 'flee', 'status'];
    const help = names.map((_, i) => this.commandHelp(i, b));
    const disabled = [false, false, false, false, !b.canEscape, false];
    const n = names.length;
    this.dropBanner();
    const box = this.add.container(16, cfg.cardY - 10).setDepth(35);
    const step = 47, size = 44, bw = 28 + n * step - (step - size), bh = cfg.cardH + 10;
    const bg = this.add.graphics().fillStyle(col.panel, 0.94).fillRoundedRect(0, 0, bw, bh, 14).lineStyle(2, col.accent, 0.9).strokeRoundedRect(1, 1, bw - 2, bh - 2, 14);
    const title = this.text(14, 8, '', 18, '#ffffff', true);
    const hint = this.text(bw - 12, 11, t.turnOf(this.current?.name ?? ''), 12, '#9fb0d0').setOrigin(1, 0);
    const btns = this.add.graphics();
    box.add([bg, btns, title, hint]);
    icons.forEach((ic, i) => {
      const x = 14 + i * step + size / 2;
      // Sin arte de íconos, la inicial del comando.
      const img = this.icon(ic, x, 66) ?? this.text(x, 66, names[i].slice(0, 1).toUpperCase(), 20, '#dfe6f5', true).setOrigin(0.5);
      box.add(img.setAlpha(disabled[i] ? 0.35 : 1));
    });
    const helpBox = this.add.container(this.W / 2, this.bossBar ? 104 : 46).setDepth(35);
    let sel = 0;
    const paint = () => {
      btns.clear();
      icons.forEach((_, i) => {
        const x = 14 + i * step, on = i === sel;
        btns.fillStyle(on ? col.select : col.panel2, 1).fillRoundedRect(x, 42, size, 48, 10);
        btns.lineStyle(on ? 2.5 : 1, on ? col.accent : col.line, 1).strokeRoundedRect(x, 42, size, 48, 10);
      });
      title.setText(names[sel]).setColor(disabled[sel] ? '#7d89a6' : '#ffffff');
      helpBox.removeAll(true);
      const ht = this.text(0, 0, help[sel], 15, '#dfe6f5').setOrigin(0.5);
      helpBox.add([this.add.graphics().fillStyle(col.panel, 0.85).fillRoundedRect(-ht.width / 2 - 16, -16, ht.width + 32, 32, 16).lineStyle(1.5, col.line, 1).strokeRoundedRect(-ht.width / 2 - 16, -16, ht.width + 32, 32, 16), ht]);
      // Si en una pantalla angosta pisaría el orden de turnos, baja bajo él.
      const turns = this.turnBar.getBounds();
      helpBox.setY(this.bossBar ? 104 : this.W / 2 - ht.width / 2 - 16 < turns.right + 8 ? Math.round(turns.bottom + 24) : 46);
    };
    try {
      // La primera vez que se elige qué hacer: un recorrido que señala cada comando de la barra.
      const tour = this.commandTour();
      if (tour) {
        helpBox.setVisible(false);
        await this.tourBar(box, i => { sel = i; paint(); }, [...names], tour, { bw, bh, step, size });
        sel = 0;
        helpBox.setVisible(true);
      }
      for (;;) {
        paint();
        const k = await this.key();
        if (k === 'left' || k === 'up') { sel = (sel + n - 1) % n; this.sfx('cursor'); }
        else if (k === 'right' || k === 'down') { sel = (sel + 1) % n; this.sfx('cursor'); }
        else if (k === 'ok') { if (disabled[sel]) { this.sfx('error'); continue; } this.sfx('ok'); return sel; }
      }
    } finally { box.destroy(); helpBox.destroy(); }
  }

  /**
   * Recorrido por la barra de comandos: oscurece lo demás, enmarca un comando a la vez y explica en un globo qué hace
   * (la barra entera y después un comando por línea). {ok} o derecha avanzan, izquierda retrocede y {cancel} lo salta.
   */
  private async tourBar(bar: Phaser.GameObjects.Container, select: (i: number) => void, names: string[], tour: { title: string; lines: string[] }, m: { bw: number; bh: number; step: number; size: number }) {
    const t = uiText.battle, col = this.battleConfig.colors, font = this.battleConfig.font, steps = names.length + 1, W = this.W;
    const dimmer = this.add.rectangle(0, 0, W, this.H, 0x000000, 0.55).setOrigin(0).setDepth(34);
    const ring = this.add.graphics().setDepth(36);
    const tip = this.add.container(0, 0).setDepth(37), float = this.add.container(0, 0);
    tip.add(float);
    const pulse = this.tweens.add({ targets: ring, alpha: 0.3, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const bob = this.tweens.add({ targets: float, y: -5, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.sfx('done');
    let k = 0;
    try {
      for (;;) {
        const cmd = k - 1;
        select(Math.max(0, cmd));
        // Marco que late: la barra entera en el primer paso, después el botón del comando.
        const [fx, fy, fw, fh] = cmd < 0 ? [bar.x - 5, bar.y - 5, m.bw + 10, m.bh + 10] : [bar.x + 14 + cmd * m.step - 5, bar.y + 37, m.size + 10, 58];
        ring.clear().lineStyle(3, col.accent, 1).strokeRoundedRect(fx, fy, fw, fh, 12);
        // Globo sobre la barra con la punta hacia lo enmarcado.
        float.removeAll(true);
        const w = 500, pad = 18;
        const chip = this.text(pad, pad + 5, uiText.tutorial.chip, 12, '#0b1222', true).setBackgroundColor(`#${col.accent.toString(16).padStart(6, '0')}`).setPadding(8, 3, 8, 3);
        const head = this.text(pad + chip.width + 10, pad, cmd < 0 ? tour.title : names[cmd], 22, '#ffffff', true);
        const body = richText(this, tour.lines[k] ?? '', pad, pad + 38, { width: w - pad * 2, size: 17, lineH: 24, color: '#dfe6f5', status: true, hero: this.heroName() });
        const fy0 = pad + 38 + body.height + 12;
        const count = this.text(pad, fy0, t.tourStep(k + 1, steps), 13, '#9fb0d0');
        const foot = keyLine(this, k === steps - 1 ? t.tourLast : t.tourNext(k === 0), w - pad, fy0 - 1, { font, size: 14, color: '#9fb0d0', align: 'right' });
        const h = fy0 + 18 + pad - 4;
        // Siempre sobre la barra (no tapa el nombre del comando): la punta baja hasta su borde, encima del botón.
        const cx = fx + fw / 2, x = Phaser.Math.Clamp(cx - w / 2, 16, W - 16 - w), y = bar.y - 20 - h, tx = Phaser.Math.Clamp(cx - x, 24, w - 24);
        const bg = this.add.graphics().fillStyle(col.panel, 0.98).fillRoundedRect(0, 0, w, h, 14)
          .fillTriangle(tx - 11, h - 1, tx + 11, h - 1, tx, h + 14)
          .lineStyle(2.5, col.accent, 1).strokeRoundedRect(1, 1, w - 2, h - 2, 14)
          .lineBetween(tx - 11, h, tx, h + 14).lineBetween(tx + 11, h, tx, h + 14);
        float.add([bg, chip, head, body.box, count, foot]);
        tip.setPosition(x, y);
        const key = await this.key();
        if (key === 'ok' || key === 'right' || key === 'down') { if (k === steps - 1) { this.sfx('ok'); return; } k++; this.sfx('cursor'); }
        else if ((key === 'left' || key === 'up') && k > 0) { k--; this.sfx('cursor'); }
        else if (key === 'cancel') { this.sfx('cancel'); return; }
      }
    } finally { pulse.remove(); bob.remove(); ring.destroy(); tip.destroy(); dimmer.destroy(); }
  }

  /** Nombre del protagonista para `\N[1]` en los textos del recorrido. */
  protected heroName(): string { return ''; }

  /** Lista de habilidades u objetos con ícono, costo, etiquetas y descripción arriba. */
  private async pickFromList(title: string, rows: { label: string; cost: string; costColor?: string; icon: string; desc: string; dim: boolean; tags: [string, number][] }[]): Promise<number> {
    const col = this.battleConfig.colors;
    const x = 16, y = 128, w = 560, rowH = 40, visible = Math.min(rows.length, 8), h = 104 + visible * rowH;
    const dimmer = this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.35).setOrigin(0).setDepth(33);
    const box = this.add.container(x, y).setDepth(36);
    box.add(this.add.graphics().fillStyle(col.panel, 0.96).fillRoundedRect(0, 0, w, h, 14).lineStyle(2, col.line, 1).strokeRoundedRect(1, 1, w - 2, h - 2, 14));
    box.add(this.text(16, 10, title, 18, '#ffd25e', true));
    const desc = this.text(16, 38, '', 15, '#dfe6f5').setWordWrapWidth(w - 32);
    box.add(desc);
    box.add(this.add.graphics().fillStyle(col.line, 1).fillRect(16, 86, w - 32, 1));
    const list = this.add.container(0, 94);
    box.add(list);
    const more = this.text(w - 20, h - 22, '', 14, '#9fb0d0').setOrigin(1, 0);
    box.add(more);
    let sel = rows.findIndex(r => !r.dim); if (sel < 0) sel = 0;
    let top = 0;
    // Cada fila se arma una vez (resaltada o no) y después solo se mueve y se muestra.
    const built = new Map<string, Phaser.GameObjects.Container>();
    const rowOf = (j: number, on: boolean) => {
      const key = `${j}:${on ? 1 : 0}`, had = built.get(key);
      if (had) return had;
      const r = rows[j], c = this.add.container(0, 0);
      if (on) c.add(this.add.graphics().fillStyle(col.select, 1).fillRoundedRect(10, 0, w - 20, rowH - 4, 8).lineStyle(2, col.accent, 1).strokeRoundedRect(10, 0, w - 20, rowH - 4, 8));
      const ic = this.icon(r.icon, 34, rowH / 2 - 2);
      if (ic) c.add(ic.setAlpha(r.dim ? 0.4 : 1));
      c.add(this.text(56, 8, r.label, 19, r.dim ? '#6f7a90' : '#ffffff', on));
      let tx = w - 110;
      for (const [tag, color] of r.tags) {
        const l = this.text(0, 11, tag, 11, '#0b1222', true);
        tx -= l.width + 14; l.x = tx + 5;
        c.add([this.add.graphics().fillStyle(color, r.dim ? 0.4 : 1).fillRoundedRect(tx, 9, l.width + 10, 18, 5), l]);
      }
      c.add(this.text(w - 24, 9, r.cost, 17, r.dim ? '#6f7a90' : r.costColor ?? '#8fd8ff', true).setOrigin(1, 0));
      list.add(c);
      built.set(key, c);
      return c;
    };
    try {
      for (;;) {
        if (sel < top) top = sel;
        if (sel >= top + visible) top = sel - visible + 1;
        list.each((c: Phaser.GameObjects.Container) => c.setVisible(false));
        for (let i = 0; i < visible; i++) rowOf(top + i, top + i === sel).setY(i * rowH).setVisible(true);
        desc.setText(rows[sel]?.desc ?? '');
        let moreText = '';
        if (top + visible < rows.length) moreText = uiText.battle.more;
        else if (top > 0) moreText = '▲';
        more.setText(moreText);
        const k = await this.key();
        if (k === 'up') { sel = (sel + rows.length - 1) % rows.length; this.sfx('cursor'); }
        else if (k === 'down') { sel = (sel + 1) % rows.length; this.sfx('cursor'); }
        else if (k === 'left') { sel = Math.max(0, sel - visible); this.sfx('cursor'); }
        else if (k === 'right') { sel = Math.min(rows.length - 1, sel + visible); this.sfx('cursor'); }
        else if (k === 'ok') { if (rows[sel].dim) { this.sfx('error'); continue; } this.sfx('ok'); return sel; }
        else if (k === 'cancel') { this.sfx('cancel'); return -1; }
      }
    } finally { box.destroy(); dimmer.destroy(); }
  }

  /** Elige un objetivo con el cursor; con objetivos múltiples, solo confirma. Devuelve null si se cancela. */
  private async pickTarget(list: Combatant[], all = false, el?: Element): Promise<Combatant | null> {
    if (!list.length) return null;
    const t = uiText.battle, cfg = this.battleConfig, col = cfg.colors;
    let i = 0;
    if (list[0].side === 'enemy') { const b = list.findIndex(c => this.battle.isBroken(c) || c.charging); if (b >= 0) i = b; }
    const marks: Phaser.GameObjects.GameObject[] = [];
    const info = this.add.container(0, 0).setDepth(55);
    const draw = () => {
      marks.forEach(m => { this.tweens.killTweensOf(m); m.destroy(); }); marks.length = 0; info.removeAll(true);
      const targets = all ? list : [list[i]];
      for (const c of targets) {
        const v = this.views.get(c.key)!;
        // Un enemigo muy alto tiene la cabeza bajo la ficha del objetivo: la flecha baja hasta quedar debajo.
        const top = Math.max(v.y - v.sprite.displayHeight - 14, (this.bossBar ? 84 : 16) + 124 + 34);
        const arrow = this.text(v.x, top, '▼', 30, '#ffd25e', true).setOrigin(0.5, 1).setStroke('#000000', 5).setDepth(55);
        this.tweens.add({ targets: arrow, y: top - 8, duration: 300, yoyo: true, repeat: -1 });
        marks.push(arrow);
        if (c.side === 'party') { const card = this.cards.get(c.key); if (card) { const g = this.add.graphics().lineStyle(3, 0x7fdcff, 1).strokeRoundedRect(card.box.x - 3, card.box.y - 3, cfg.cardW + 6, cfg.cardH + 6, 14).setDepth(34); marks.push(g); } }
      }
      // Ficha del objetivo: nombre, nivel, vida, escudo y lo que se sabe de él.
      const c = list[i];
      const lines: Phaser.GameObjects.GameObject[] = [];
      let noteRows = 0;
      const name = this.text(14, 10, all ? (c.side === 'enemy' ? t.allEnemies : t.allParty) : c.name, 18, '#ffffff', true);
      lines.push(name);
      if (!all && c.side === 'enemy') {
        lines.push(this.text(name.x + name.width + 8, 14, t.level(this.shownLevel(c)), 13, '#9fb0d0'));
        const g = this.add.graphics(); this.bar(g, 14, 40, 200, 8, c.hp / c.stats.hp, this.hpColor(c.hp / c.stats.hp)); lines.push(g);
        const row = this.add.container(0, 0); this.shieldBadge(c, 240, 44, row); const span = this.weakRow(c, 262, 44, row); lines.push(row);
        const resist = (c.resist ?? []).filter(r => this.battle.knows(c, r));
        if (resist.length) lines.push(this.text(268 + span, 36, t.resistsList(resist.map(r => this.elementName(r).toLowerCase()).join(', ')), 13, '#a8b0c0'));
        // Las notas van una debajo de otra (antes compartían la línea y se superponían).
        const notes: [string, string][] = [];
        if (el && this.battle.knows(c, el) && c.weak?.includes(el)) notes.push([t.isWeak(this.elementName(el)), '#ffd24a']);
        if (this.battle.isBroken(c)) notes.push([t.brokenNote, '#ffb070']);
        notes.forEach(([s, color], k) => lines.push(this.text(14, 58 + k * 20, s, 14, color, true)));
        noteRows = notes.length;
      }
      const w = Math.max(340, ...lines.map(l => ((l as Phaser.GameObjects.Text).x ?? 0) + ((l as Phaser.GameObjects.Text).width ?? 0) + 16));
      const hh = c.side === 'enemy' && !all ? 64 + Math.max(1, noteRows) * 20 : 42;
      info.add(this.add.graphics().fillStyle(col.panel, 0.95).fillRoundedRect(0, 0, w, hh, 12).lineStyle(2, col.accent, 1).strokeRoundedRect(1, 1, w - 2, hh - 2, 12));
      info.add(lines);
      info.setPosition(16, this.bossBar ? 84 : 16);
    };
    try {
      for (;;) {
        draw();
        const k = await this.key();
        if (k === 'ok') { this.sfx('ok'); return list[i]; }
        if (k === 'cancel') { this.sfx('cancel'); return null; }
        if (all) continue;
        if (k === 'up' || k === 'left') { i = (i + list.length - 1) % list.length; this.sfx('cursor'); }
        if (k === 'down' || k === 'right') { i = (i + 1) % list.length; this.sfx('cursor'); }
      }
    } finally { marks.forEach(m => { this.tweens.killTweensOf(m); m.destroy(); }); info.destroy(); }
  }

  private async targetFor(kind: TargetKind, b: Battle, el?: Element): Promise<Combatant | null | undefined> {
    switch (kind) {
      case 'enemy': return this.pickTarget(this.sortedFoes(b), false, el);
      case 'enemies': return (await this.pickTarget(this.sortedFoes(b), true)) ? undefined : null;
      case 'ally': return this.pickTarget(b.living('party'));
      case 'allies': return (await this.pickTarget(b.living('party'), true)) ? undefined : null;
      case 'self': return undefined;
      case 'fallen': {
        const fallen = b.party.filter(c => c.hp <= 0);
        if (!fallen.length) { this.showBanner(uiText.battle.nobodyFallen, { ms: 900 }); await this.wait(500); return null; }
        return this.pickTarget(fallen);
      }
    }
  }
  /** Enemigos de izquierda a derecha y de arriba abajo, como se ven. */
  private sortedFoes(b: Battle) { return [...b.living('enemy')].sort((p, q) => { const a = this.views.get(p.key)!, c = this.views.get(q.key)!; return a.y - c.y || a.x - c.x; }); }

  private elementOf(effects: { e: string; element?: Element; stat?: string }[], actor: Combatant): Element | undefined {
    const d = effects.find(e => e.e === 'dmg');
    if (!d) return undefined;
    return d.element ?? (d.stat === 'atk' ? actor.attackElement : undefined) ?? 'phys';
  }

  /** Ícono de un objeto en la lista de Objetos: su elemento, revivir, curar o el genérico. */
  private itemIcon(effects: { e: string }[], el: Element | undefined): string {
    if (el) return el;
    if (effects.some(e => e.e === 'revive')) return 'revive';
    return effects.some(e => e.e === 'heal' || e.e === 'mp' || e.e === 'cure') ? 'heal' : 'item';
  }

  private async choose(actor: Combatant, b: Battle): Promise<Action> {
    const t = uiText.battle;
    this.setActive(actor);
    try {
      for (;;) {
        if (b.outcome()) return { kind: 'guard' };
        const cmd = await this.commandBar(b);
        if (cmd === 0) {
          const tg = await this.pickTarget(this.sortedFoes(b), false, actor.attackElement ?? 'phys');
          if (tg) return { kind: 'skill', skill: 'attack', target: tg };
        } else if (cmd === 1) {
          const skills = actor.skills.filter(s => s !== 'attack').map(s => b.catalog.skills[s]).filter(Boolean);
          if (!skills.length) { this.showBanner(t.noSkills, { ms: 900 }); await this.wait(500); continue; }
          const foes = b.living('enemy');
          const rows = skills.map(s => {
            const el = this.elementOf(s.effects, actor);
            const tags: [string, number][] = [];
            if (el && el !== 'phys') tags.push([this.elementName(el), this.elementColor(el)]);
            if (el && foes.some(f => f.weak?.includes(el) && b.knows(f, el))) tags.unshift([t.weakTag, 0xffd24a]);
            if (s.breaks) tags.push([t.breakTag, 0xffb070]);
            if (s.charge) tags.push([t.chargeTag, 0xff9ad0]);
            if (s.target === 'enemies' || s.target === 'allies') tags.push([t.allTag, 0x9fb0d0]);
            return { label: s.name, cost: s.itemCost ? b.catalog.item(s.itemCost).name : t.mpCost(s.mp), costColor: s.itemCost ? '#ffd25e' : undefined, icon: this.skillIcon(s), desc: s.desc, dim: !b.canUse(actor, s), tags };
          });
          const pick = await this.pickFromList(t.skillsOf(actor.name, actor.mp, actor.stats.mp), rows);
          if (pick < 0) continue;
          const s = skills[pick];
          const tg = await this.targetFor(s.target, b, this.elementOf(s.effects, actor));
          if (tg !== null) return { kind: 'skill', skill: s.id, target: tg };
        } else if (cmd === 2) {
          const usable = Object.keys(b.items).map(id => b.catalog.item(id)).filter((d): d is ItemDef & Required<Pick<ItemDef, 'effects' | 'target'>> => !!(d?.effects && d.target));
          if (!usable.length) { this.showBanner(t.noItems, { ms: 900 }); await this.wait(500); continue; }
          const rows = usable.map(d => {
            const el = this.elementOf(d.effects, actor);
            const tags: [string, number][] = el && el !== 'phys' ? [[this.elementName(el), this.elementColor(el)]] : [];
            if (el && b.living('enemy').some(f => f.weak?.includes(el) && b.knows(f, el))) tags.unshift([t.weakTag, 0xffd24a]);
            return { label: d.name, cost: `x${b.items[d.id]}`, costColor: '#ffffff', icon: this.itemIcon(d.effects, el), desc: d.desc, dim: false, tags };
          });
          const pick = await this.pickFromList(t.items, rows);
          if (pick < 0) continue;
          const d = usable[pick];
          const tg = await this.targetFor(d.target, b, this.elementOf(d.effects, actor));
          if (tg !== null) return { kind: 'item', item: d.id, target: tg };
        } else if (cmd === 3) return { kind: 'guard' };
        else if (cmd === 4) return { kind: 'escape' };
        else if (cmd === 5) await this.statusScreen(b, actor);
      }
    } finally { this.setActive(null); }
  }

  /**
   * Estado del combate: a la izquierda, todos los que pelean; a la derecha, la ficha del elegido con vida, estadísticas
   * (con sus mejoras y empeoramientos por capas), estados alterados y, de los enemigos, escudo, ataque cargado y lo que
   * el bestiario sabe de ellos. No gasta el turno.
   */
  private async statusScreen(b: Battle, actor: Combatant) {
    const t = uiText.battle, col = this.battleConfig.colors;
    const list = [...b.party, ...this.sortedFoes(b)];
    let i = Math.max(0, list.indexOf(actor));
    const dimmer = this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.55).setOrigin(0).setDepth(40);
    const box = this.add.container(16, 16).setDepth(41);
    const pw = this.W - 32, ph = this.H - 32, lw = 250;
    try {
      for (;;) {
        box.removeAll(true);
        box.add(this.add.graphics().fillStyle(col.panel, 0.97).fillRoundedRect(0, 0, pw, ph, 16).lineStyle(2, col.line, 1).strokeRoundedRect(1, 1, pw - 2, ph - 2, 16)
          .fillStyle(col.line, 1).fillRect(lw, 18, 1, ph - 36));
        box.add(this.text(18, 14, t.statusTitle, 16, '#ffd25e', true));
        box.add(keyLine(this, t.statusHint(Math.max(1, b.round)), 18, ph - 31, { font: this.battleConfig.font, size: 14, color: '#9fb0d0' }));
        list.forEach((c, k) => {
          const y = 46 + k * 34 + (c.side === 'enemy' ? 14 : 0), on = k === i;
          if (k === b.party.length) box.add(this.text(18, y - 18, t.enemies, 11, '#ff8a8a', true));
          if (on) box.add(this.add.graphics().fillStyle(col.select, 1).fillRoundedRect(10, y - 4, lw - 20, 30, 8).lineStyle(2, col.accent, 1).strokeRoundedRect(10, y - 4, lw - 20, 30, 8));
          let color = '#ffffff';
          if (c.hp <= 0) color = '#6f7a90';
          else if (c.side === 'enemy') color = '#ffd0d0';
          box.add(this.text(22, y + 1, c.name, 16, color, on));
          const ups = c.buffs.filter(x => x.mult >= 1).length, downs = c.buffs.filter(x => x.mult < 1).length;
          const marks = [ups ? `▲${ups}` : '', downs ? `▼${downs}` : '', c.statuses.length ? '●' : ''].filter(Boolean).join(' ');
          if (marks) box.add(this.text(lw - 22, y + 3, marks, 12, '#9fd8ff').setOrigin(1, 0));
        });
        this.statusDetail(b, list[i], box, lw + 24, 18, pw - lw - 42);
        const k = await this.key();
        if (k === 'cancel' || k === 'ok') { this.sfx('cancel'); return; }
        if (k === 'up' || k === 'left') { i = (i + list.length - 1) % list.length; this.sfx('cursor'); }
        if (k === 'down' || k === 'right') { i = (i + 1) % list.length; this.sfx('cursor'); }
      }
    } finally { box.destroy(); dimmer.destroy(); }
  }

  /** Ficha de un combatiente para la pantalla de estado. */
  private statusDetail(b: Battle, c: Combatant, into: Phaser.GameObjects.Container, x: number, y: number, w: number) {
    const t = uiText.battle, enemy = c.side === 'enemy', rank: Rank | null = rankOf(c.enemy), maxStacks = battleRules(b.catalog).maxStacks;
    let cy = y;
    const line = (s: string, color = '#dfe6f5', size = 15, bold = false, dx = 0) => { const l = this.text(x + dx, cy, s, size, color, bold).setWordWrapWidth(w - dx); into.add(l); cy += l.height + 6; return l; };
    const head = this.text(x, cy, c.name, 24, '#ffffff', true);
    into.add(head);
    const rankText = rank ? `  ·  ${t.rank[rank]}` : '';
    const titleText = c.enemy?.title ? `  ·  ${c.enemy.title}` : '';
    into.add(this.text(x + head.width + 12, cy + 7, `${t.level(this.shownLevel(c))}${rankText}${titleText}`, 14, '#9fb0d0'));
    cy += 38;
    // Vida y magia (de los enemigos solo se ve la barra).
    const g = this.add.graphics();
    this.bar(g, x, cy + 6, 260, 10, c.hp / c.stats.hp, this.hpColor(c.hp / c.stats.hp));
    into.add(g);
    into.add(this.text(x + 274, cy, enemy ? t.lifePct(Math.ceil((c.hp / c.stats.hp) * 100)) : `${t.life} ${c.hp}/${c.stats.hp}`, 15, '#ffffff', true));
    if (!enemy) into.add(this.text(x + 420, cy, `${t.magic} ${c.mp}/${c.stats.mp}`, 15, '#bfe6ff', true));
    cy += 30;
    if (c.hp <= 0) {
      const r = this.battle.reviveRound(c);
      line(r ? t.out(r) : t.outNow, '#ff8a8a', 16, true);
      return;
    }
    // Estadísticas: base y efectiva, con las capas de cada mejora.
    line(t.stats, '#ffd25e', 12, true);
    const stats: BuffStat[] = ['atk', 'def', 'mag', 'res', 'agi'];
    const turns = (q: { turns: number }) => (q.turns >= 90 ? t.fixedTurns : t.turns(q.turns));
    for (const st of stats) {
      const ups = c.buffs.filter(q => q.stat === st && q.mult >= 1), downs = c.buffs.filter(q => q.stat === st && q.mult < 1);
      const m = stackMult(c.buffs, st, battleRules(b.catalog)), eff = Math.round(c.stats[st] * m);
      let color = '#dfe6f5';
      if (m > 1.001) color = '#8fd8ff';
      else if (m < 0.999) color = '#ff9a5a';
      into.add(this.text(x, cy, t.statLong[st] ?? st, 15, '#c8d4ea'));
      // De los enemigos no se ven los números, solo cuánto cambiaron.
      let value: string;
      if (enemy) value = m === 1 ? t.normal : `x${m.toFixed(2)}`;
      else value = m === 1 ? `${c.stats[st]}` : `${c.stats[st]} → ${eff}`;
      into.add(this.text(x + 130, cy, value, 15, enemy && m === 1 ? '#7d89a6' : color, !(enemy && m === 1)));
      const layers = [...ups.map(q => `▲ ${turns(q)}`), ...downs.map(q => `▼ ${turns(q)}`)];
      if (layers.length) into.add(this.text(x + 250, cy, `${layers.join('   ')}${ups.length >= maxStacks || downs.length >= maxStacks ? t.maxed : ''}`, 13, color));
      cy += 22;
    }
    cy += 6;
    // Estados alterados y situaciones del turno.
    const now: string[] = [];
    for (const st of c.statuses) now.push(`${statusName(st.id, b.catalog)} (${st.turns} t)`);
    if (c.guard) now.push(t.defending);
    if (c.taunt > 0) now.push(t.taunting(c.taunt));
    if (c.charging) now.push(t.chargingSkill(b.catalog.skills[c.charging]?.name ?? c.charging));
    if (enemy && b.isBroken(c)) now.push(t.brokenState);
    line(t.state, '#ffd25e', 12, true);
    line(now.length ? now.map(n => n[0].toUpperCase() + n.slice(1)).join('  ·  ') : t.plain, now.length ? '#ffe0a0' : '#dfe6f5');
    if (!enemy) {
      const skills = c.skills.filter(sk => sk !== 'attack').length;
      const atk = c.attackElement && c.attackElement !== 'phys' ? t.attackOf(this.elementName(c.attackElement)) : '';
      line(t.skillCount(skills, atk), '#9fb0d0', 13);
      return;
    }
    // Lo descubierto: debilidades, resistencias y escudo.
    cy += 4;
    line(t.discovered, '#ffd25e', 12, true);
    const weak = c.weak ?? [], resist = c.resist ?? [];
    const kw = weak.filter(el => b.knows(c, el)), kr = resist.filter(el => b.knows(c, el));
    const unknown = weak.length - kw.length + resist.length - kr.length;
    line(t.shield(b.isBroken(c) ? t.shieldBroken : t.shieldOf(c.shield ?? 0, c.shieldMax ?? 0)), '#dfe6f5', 14);
    line(t.weakList(kw.length ? kw.map(el => this.elementName(el)).join(', ') : '—'), kw.length ? '#ffd24a' : '#9fb0d0', 15, !!kw.length);
    line(t.resistList(kr.length ? kr.map(el => this.elementName(el)).join(', ') : '—'), '#a8b0c0');
    if (c.enemy?.immune?.length) line(t.immuneList(c.enemy.immune.map(id => statusName(id, b.catalog)).join(', ')), '#a8b0c0');
    let hint = t.noElements;
    if (unknown) hint = t.missing(unknown);
    else if (weak.length || resist.length) hint = t.allKnown;
    line(hint, '#9fb0d0', 13);
    const phases = c.enemy?.phases?.length ?? 0;
    if (phases) line(t.phases(phases, c.phase ?? 0), '#9fb0d0', 13);
  }

  // ---------- Inicio y final ----------
  private async intro(boss: Combatant | null) {
    // Los enemigos entran desde la izquierda.
    for (const v of this.views.values()) if (v.c.side === 'enemy') {
      const x = v.sprite.x;
      v.sprite.x = x - 260; v.sprite.setAlpha(0);
      this.tweens.add({ targets: v.sprite, x, alpha: 1, duration: 420, ease: 'Cubic.easeOut' });
    }
    if (!boss) { await this.wait(450); this.showBanner(this.encounterName(), { ms: 1300 }); await this.wait(500); return; }
    const v = this.views.get(boss.key)!, rank = rankOf(boss.enemy) ?? 'boss';
    const veil = this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.75).setOrigin(0).setDepth(58);
    v.sprite.setDepth(59);
    await this.wait(450);
    this.sfx('boss');
    this.cameras.main.flash(300, 255, 255, 255);
    this.shake(500, rank === 'mini' ? 0.006 : 0.012);
    this.tweens.add({ targets: v.sprite, scale: v.baseScale * 1.12, duration: 300, yoyo: true, ease: 'Quad.easeOut' });
    let col = '#ff8a8a';
    if (rank === 'final') col = '#ff70d0';
    else if (rank === 'mini') col = '#9fd0ff';
    const tag = this.text(0, -46, uiText.battle.rank[rank], 18, col, true).setOrigin(0, 0.5).setLetterSpacing(6);
    const name = this.text(0, 0, boss.name, 52, '#ffffff', true).setOrigin(0, 0.5).setStroke('#000000', 8);
    const title = this.text(4, 44, boss.enemy?.title ?? '', 22, '#d8e0f0').setOrigin(0, 0.5).setStroke('#000000', 6);
    title.setFontStyle('italic');
    // Los nombres largos se achican para caber entre el jefe y el borde.
    const cardX = Math.round(this.W * 560 / 1152), fit = this.W - cardX - 28;
    for (const l of [name, title]) if (l.width > fit) l.setScale(fit / l.width);
    const rule = this.add.graphics().fillStyle(Phaser.Display.Color.HexStringToColor(col).color, 1).fillRect(0, 24, Math.min(fit + 20, Math.max(name.displayWidth, title.displayWidth) + 40), 3);
    const card = this.add.container(-700, Math.round(this.H * 300 / 648), [rule, tag, name, title]).setDepth(60);
    this.tweens.add({ targets: card, x: cardX, duration: 380, ease: 'Cubic.easeOut' });
    await this.okKey(1900);
    this.tweens.add({ targets: card, x: this.W + 80, alpha: 0, duration: 300, ease: 'Cubic.easeIn', onComplete: () => card.destroy() });
    this.tweens.add({ targets: veil, alpha: 0, duration: 400, onComplete: () => veil.destroy() });
    v.sprite.setDepth(5 + v.y / 1000);
    await this.wait(400);
  }

  private encounterName() {
    const names = [...new Set(this.battle.enemies.map(e => e.enemy?.name ?? e.name))];
    return uiText.battle.encounter(names, this.battle.enemies.length);
  }

  private async victoryScreen(r: Victory) {
    const t = uiText.battle, col = this.battleConfig.colors;
    // La música del combate se apaga y suena la de victoria mientras se miran las recompensas.
    this.victoryMusic();
    for (const v of this.views.values()) if (v.c.side === 'party' && v.c.hp > 0) {
      v.idle?.remove();
      this.tweens.add({ targets: v.sprite, y: v.y - 22, duration: 180, yoyo: true, repeat: 2, ease: 'Quad.easeOut', delay: Math.random() * 120 });
    }
    const ups = r.levelUps.length > 0;
    const title = this.text(this.W / 2, ups ? 76 : 150, t.victory, 64, '#ffd25e', true).setOrigin(0.5).setStroke('#2a1600', 10).setDepth(60).setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 360, ease: 'Back.easeOut' });
    await this.wait(700);
    if (ups) { await this.levelUpScreen(r); title.destroy(); return; }
    // Recompensas: experiencia, oro y botín.
    const lines: [string, string, number][] = [[t.exp(r.exp), '#ffffff', 22], [t.gold(r.gold), '#ffd25e', 22]];
    for (const d of r.drops) lines.push([t.obtain(this.battle.catalog.item(d).name), '#8fd8ff', 20]);
    for (let start = 0; start < lines.length; start += 8) {
      const page = lines.slice(start, start + 8), w = 520, h = page.length * 32 + 56;
      const box = this.add.container((this.W - w) / 2, 210).setDepth(60);
      box.add(this.add.graphics().fillStyle(col.panel, 0.95).fillRoundedRect(0, 0, w, h, 16).lineStyle(2, col.accent, 1).strokeRoundedRect(1, 1, w - 2, h - 2, 16));
      page.forEach(([s, c, size], i) => box.add(this.text(28, 22 + i * 32, s, size, c, true)));
      box.add(keyLine(this, '{ok} ▸', w - 20, h - 26, { font: this.battleConfig.font, size: 14, color: '#9fb0d0', align: 'right' }));
      box.setAlpha(0); this.tweens.add({ targets: box, alpha: 1, duration: 200 });
      await this.okKey();
      box.destroy();
    }
    title.destroy();
  }

  /**
   * Recompensas cuando alguien sube de nivel, todo en una pantalla: arriba experiencia, oro y botín; debajo, una fila por
   * integrante con su nivel, cada estadística y cuánto subió, y lo que aprendió. Si no caben todos, sigue en otra.
   */
  private async levelUpScreen(r: Victory) {
    const t = uiText.battle, col = this.battleConfig.colors, accent = `#${col.accent.toString(16).padStart(6, '0')}`;
    const w = Math.min(1080, this.W - 40), x0 = (this.W - w) / 2, y0 = 128, rowH = 34;
    const drops = r.drops.map(d => this.battle.catalog.item(d).name);
    const head = drops.length ? 116 : 88;
    const rows = Math.max(1, Math.floor((this.H - y0 - head - 44) / rowH));
    // Columnas: cara y nombre, nivel, siete estadísticas y lo aprendido, a lo ancho de la caja.
    const cName = 52, cLevel = Math.round(w * 0.16), cStats = Math.round(w * 0.27), sw = Math.round(w * 0.071), cLearn = cStats + sw * 7 + 8;
    const label = (k: StatKey) => (k === 'hp' ? t.life : k === 'mp' ? t.magic : t.statShort[k] ?? k);
    /** Achica un texto de una línea para que no se salga de su columna. */
    const fit = (l: Phaser.GameObjects.Text, max: number) => (l.width > max ? l.setScale(max / l.width) : l);
    this.sfx('level');
    for (let start = 0; start < r.levelUps.length; start += rows) {
      const page = r.levelUps.slice(start, start + rows), h = head + page.length * rowH + 40;
      const box = this.add.container(x0, y0).setDepth(60);
      box.add(this.add.graphics().fillStyle(col.panel, 0.99).fillRoundedRect(0, 0, w, h, 16).lineStyle(2, col.accent, 1).strokeRoundedRect(1, 1, w - 2, h - 2, 16));
      const exp = this.text(24, 16, t.exp(r.exp), 20, '#ffffff', true);
      box.add([exp, this.text(24 + exp.width + 36, 16, t.gold(r.gold), 20, '#ffd25e', true)]);
      if (drops.length) box.add(fit(this.text(24, 44, t.obtain(drops.join(', ')), 18, '#8fd8ff', true), w - 48));
      const hy = head - 28;
      box.add(this.text(24, hy, t.levelUps(r.levelUps.length), 15, accent, true));
      STAT_KEYS.forEach((k, i) => box.add(this.text(cStats + sw * i, hy + 2, label(k), 13, '#9fb0d0', true)));
      box.add(this.add.graphics().fillStyle(col.line, 1).fillRect(20, head - 5, w - 40, 1));
      page.forEach((l, i) => {
        const active = this.battle.party.some(c => c.id === l.id), row = this.add.container(0, head + i * rowH);
        const face = this.memberIcon(l.id, 34, rowH / 2, rowH - 4);
        if (face) row.add(face);
        row.add(fit(this.text(cName, 6, this.memberName(l.id), 18, active ? '#ffffff' : '#a8b4cc', true), cLevel - cName - 8));
        row.add(fit(this.text(cLevel, 8, t.levelRange(l.from ?? l.level - 1, l.level), 15, '#7bf09a', true), cStats - cLevel - 8));
        if (l.stats) STAT_KEYS.forEach((k, n) => {
          const gain = l.gains?.[k] ?? 0, v = this.text(cStats + sw * n, 7, String(l.stats![k]), 16, gain ? '#ffffff' : '#7d89a6');
          row.add(v);
          if (gain) row.add(this.text(v.x + v.width + 4, 9, `${gain > 0 ? '+' : ''}${gain}`, 14, gain > 0 ? '#7bf09a' : '#ff9a5a', true));
        });
        if (l.learned.length) row.add(fit(this.text(cLearn, 8, t.learned(l.learned.map(s => this.battle.catalog.skills[s]?.name ?? s)), 15, '#ffd25e', true), w - cLearn - 16));
        box.add(row.setAlpha(0));
        this.tweens.add({ targets: row, alpha: 1, duration: 160, delay: 80 + i * 45 });
      });
      box.add(keyLine(this, '{ok} ▸', w - 20, h - 26, { font: this.battleConfig.font, size: 14, color: '#9fb0d0', align: 'right' }));
      box.setAlpha(0); this.tweens.add({ targets: box, alpha: 1, duration: 200 });
      await this.okKey();
      box.destroy();
    }
  }

  /** Para las herramientas de capturas: termina el combate al instante. */
  debugEnd() { for (const e of this.battle.enemies) e.hp = 0; }

  private async loop(boss: Combatant | null) {
    await this.intro(boss);
    await this.teach('battle');
    if (boss) await this.teach('boss');
    const result = await runBattle(this.battle, {
      choose: (a, b) => this.choose(a, b),
      show: ev => this.show(ev),
      round: async () => { this.current = null; this.refreshTurns(); },
      turn: async c => {
        this.current = c; this.refreshTurns();
        const v = this.views.get(c.key);
        if (v && c.side === 'enemy' && c.hp > 0) { flash(v.sprite); this.time.delayedCall(80, () => { if (c.hp > 0) v.sprite.clearTint(); }); await this.wait(220); }
      },
    });
    this.dropBanner();
    if (result === 'win') {
      const r = this.data0.rewards?.();
      if (r) await this.victoryScreen(r); else { this.victoryMusic(); await this.wait(800); }
    } else if (result === 'lose') {
      this.sfx('defeat');
      this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.6).setOrigin(0).setDepth(58);
      this.text(this.W / 2, this.H / 2, uiText.battle.defeat(this.battle.party.length <= 1), 40, '#ff8a8a', true).setOrigin(0.5).setDepth(60).setStroke('#000000', 8);
      await this.wait(1600);
    } else { this.sfx('flee'); await this.wait(200); }
    this.cameras.main.fadeOut(260);
    await this.wait(280);
    this.data0.done(result);
  }
}

/**
 * La configuración llevada a otro tamaño de pantalla: los pies del equipo se escalan y las tarjetas quedan a la misma
 * distancia del borde de abajo (sus medidas no cambian).
 */
export function scaleConfig(c: Readonly<BattleSceneConfig>, width: number, height: number): BattleSceneConfig {
  const sx = width / 1152, sy = height / 648;
  if (sx === 1 && sy === 1) return c as BattleSceneConfig;
  return {
    ...c,
    partyFeet: c.partyFeet.map(([x, y]) => [Math.round(x * sx), Math.round(y * sy)] as [number, number]),
    cardY: height - (648 - c.cardY),
  };
}

/** Fuente de los textos de la escena si el juego no la cambia: la misma de los textos con color. */
export const battleFont = () => richTextConfig.font;
