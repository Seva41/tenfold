// Música y efectos con Web Audio: un canal general, uno de música y uno de efectos, cada uno con su volumen. La música
// se agrupa en zonas (una o varias pistas en loop que se turnan); al volver a una zona dejada hace poco sigue donde
// iba. Decodificada, una pista ocupa decenas de MB: se guardan las últimas hasta un tope. Si falta un archivo, se
// sintetiza en el momento (efectos cortos y una melodía generada a partir del nombre de la zona).

export type Track = { url: string; gain: number; loopStart?: number; loopEnd?: number };

/** Volúmenes de 0 a 10 y silencio: los ajustes del jugador (platform/settings.ts). */
export interface SoundSettings {
  readonly data: { master: number; music: number; sfx: number; mute: boolean };
  set(k: 'mute', v: boolean): void;
  onChange(f: () => void): void;
}

export interface SoundConfig {
  /** Pistas por id. */
  music: Record<string, Track>;
  /** Efectos: nombre → URL. */
  sfx: Record<string, string>;
  /** Zona → ids de sus pistas (se turnan de una vez a la siguiente). Una zona que no está aquí es una pista suelta. */
  zones: Record<string, string[]>;
  /** Otros nombres de las zonas (por ejemplo, los del prototipo) → zona. */
  zoneAliases?: Record<string, string>;
  /** Nombres de efectos que usan los eventos → efecto de `sfx`. */
  sfxAliases?: [RegExp, string][];
  /** Zonas cuya música se decodifica de antemano y no se suelta (las que tienen que sonar al instante). */
  preloadZones?: string[];
  settings: SoundSettings;
  /** Volumen de la música y del canal general al máximo (por defecto 0,45 y 0,78). */
  musicVol?: number;
  masterVol?: number;
  /** Una zona dejada hace menos de esto sigue donde iba al volver (ms; por defecto 4 minutos). */
  resumeMs?: number;
  /** Tope de música decodificada en memoria (bytes de PCM; por defecto 360 MB). */
  musicBudget?: number;
}

type Mood = { scale: number[]; tempo: number; root: number; wave: OscillatorType; busy: number };

const MOODS: [RegExp, Mood][] = [
  [/battle/i, { scale: [0, 2, 3, 5, 7, 8, 10], tempo: 150, root: 45, wave: 'square', busy: 0.8 }],
  [/dungeon|castle/i, { scale: [0, 2, 3, 5, 7, 8, 11], tempo: 84, root: 41, wave: 'triangle', busy: 0.45 }],
  [/town/i, { scale: [0, 2, 4, 5, 7, 9, 11], tempo: 104, root: 48, wave: 'triangle', busy: 0.6 }],
  [/theme|scene/i, { scale: [0, 2, 4, 7, 9], tempo: 76, root: 46, wave: 'sine', busy: 0.4 }],
  [/./, { scale: [0, 2, 4, 5, 7, 9, 10], tempo: 96, root: 43, wave: 'triangle', busy: 0.55 }],
];

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class SoundEngine {
  private readonly music: Record<string, Track>;
  private readonly sfx: Record<string, string>;
  private readonly musicVol: number;
  private readonly masterVol: number;
  private readonly resumeMs: number;
  private readonly budget: number;

  constructor(private readonly cfg: SoundConfig) {
    this.music = cfg.music; this.sfx = cfg.sfx;
    this.musicVol = cfg.musicVol ?? 0.45; this.masterVol = cfg.masterVol ?? 0.78;
    this.resumeMs = cfg.resumeMs ?? 4 * 60 * 1000; this.budget = cfg.musicBudget ?? 360 * 1024 * 1024;
  }

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Canales de música y de efectos, cada uno con su volumen (`settings`), sobre el general. */
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private current = '';
  private saved = '';
  /** Efectos decodificados (son pocos y cortos: se guardan todos). */
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  /** Música decodificada, de la menos a la más reciente (ver `musicBudget`). */
  private songs = new Map<string, { p: Promise<AudioBuffer | null>; bytes: number }>();
  private pinned = new Set<string>();
  private preloaded = false;
  /** Pista sonando: pos0 es la posición (sin envolver los loops) en el instante t0 del AudioContext. */
  private playing: { src: AudioBufferSourceNode; gain: GainNode; idx: number; t0: number; pos0: number; url: string } | null = null;
  private token = 0;
  /** La pista de la zona se está decodificando: `unlock` (cada tecla) no la vuelve a pedir. */
  private starting = false;
  /** Dónde quedó cada zona (para volver a ella) y qué pista le toca la próxima vez que empiece de cero (solo los combates tienen más de una). */
  private memo = new Map<string, { idx: number; pos: number; at: number }>();
  private nextIdx = new Map<string, number>();

  private decode(url: string): Promise<AudioBuffer | null> {
    return fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url))))
      .then(b => this.ctx!.decodeAudioData(b)).catch(() => null);
  }

  private buffer(url: string): Promise<AudioBuffer | null> {
    const had = this.buffers.get(url);
    if (had) return had;
    const p = this.decode(url);
    this.buffers.set(url, p);
    // Uno que falló no se guarda: se vuelve a intentar la próxima vez.
    void p.then(b => { if (!b && this.buffers.get(url) === p) this.buffers.delete(url); });
    return p;
  }

  /** Una pista de música decodificada; queda como la más reciente y, si se pasa del tope, se sueltan las más viejas. */
  private song(url: string): Promise<AudioBuffer | null> {
    const had = this.songs.get(url);
    if (had) { this.songs.delete(url); this.songs.set(url, had); return had.p; }
    const entry = { p: this.decode(url), bytes: 0 };
    this.songs.set(url, entry);
    void entry.p.then(b => {
      // Una que falló no se guarda: se vuelve a intentar la próxima vez.
      if (!b) { if (this.songs.get(url) === entry) this.songs.delete(url); return; }
      entry.bytes = b.length * b.numberOfChannels * 4;
      this.trimSongs();
    });
    return entry.p;
  }

  /**
   * Suelta las pistas más viejas hasta quedar bajo el tope. Corre al terminar de decodificar una y cada vez que cambia
   * la que suena: la que sonaba no se podía soltar mientras sonaba, y sin esto quedaba retenida hasta la próxima
   * decodificación (con varias zonas seguidas ya decodificadas, eso podía no pasar nunca).
   */
  private trimSongs() {
    let total = 0;
    for (const e of this.songs.values()) total += e.bytes;
    const playing = this.playing?.url;
    for (const [url, e] of this.songs) {
      if (total <= this.budget) break;
      if (url === playing || this.pinned.has(url) || !e.bytes) continue;
      this.songs.delete(url);
      total -= e.bytes;
    }
  }

  /**
   * Decodifica de antemano, de a uno y sin apuro, los efectos y la música de los combates comunes: así el primer
   * cursor, el primer golpe y el primer combate suenan de inmediato (antes esperaban a bajarse y decodificarse).
   */
  private preload() {
    if (this.preloaded || !this.ctx) return;
    this.preloaded = true;
    const songs = (this.cfg.preloadZones ?? []).flatMap(z => this.tracks(z)).map(id => this.music[id].url);
    songs.forEach(u => this.pinned.add(u));
    const queue: (() => Promise<unknown>)[] = [...songs.map(u => () => this.song(u)), ...[...new Set(Object.values(this.sfx))].map(u => () => this.buffer(u))];
    const idle = (f: () => void) => ((window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((g: () => void) => setTimeout(g, 50)))(f);
    const next = () => { const job = queue.shift(); if (job) idle(() => void job().then(next)); };
    next();
  }

  private playBuffer(buf: AudioBuffer, gain: number) {
    const src = this.ctx!.createBufferSource(), g = this.ctx!.createGain();
    src.buffer = buf; g.gain.value = gain;
    src.connect(g).connect(this.sfxBus!);
    src.start();
  }

  /** Aplica los volúmenes de las opciones (también al cambiarlos en el menú). */
  applyVolumes() {
    if (!this.ctx || !this.master || !this.musicBus || !this.sfxBus) return;
    const o = this.cfg.settings.data, t = this.ctx.currentTime;
    // Curva cuadrática: los pasos bajos del control se oyen parejos.
    const lv = (v: number) => (v / 10) ** 2;
    this.master.gain.setTargetAtTime(o.mute ? 0 : this.masterVol * lv(o.master), t, 0.03);
    this.musicBus.gain.setTargetAtTime(lv(o.music), t, 0.03);
    this.sfxBus.gain.setTargetAtTime(lv(o.sfx), t, 0.03);
  }

  /**
   * Abre el sonido. Conviene llamarlo al llegar al título y con cada tecla o clic: una app de escritorio puede dejar
   * sonar sin esperar (en Electron, con `autoplayPolicy`); el navegador lo deja en pausa hasta la
   * primera acción del usuario.
   */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
        this.applyVolumes();
        this.cfg.settings.onChange(() => this.applyVolumes());
        // En el navegador un clic también cuenta como gesto (las teclas las avisa el juego, llamando a `unlock`).
        window.addEventListener('pointerdown', () => this.unlock());
      } catch { return; }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.current && !this.timer && !this.playing && !this.starting) this.startZone(this.current, 'auto');
    this.preload();
  }

  get muted() { return this.cfg.settings.data.mute; }
  toggleMute() {
    this.cfg.settings.set('mute', !this.muted);
    return this.muted;
  }

  private tone(f: number, start: number, dur: number, wave: OscillatorType, gain: number, slideTo?: number, bus = this.sfxBus) {
    if (!this.ctx || !bus) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(f, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(bus);
    o.start(start); o.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, gain: number) {
    if (!this.ctx || !this.sfxBus) return;
    const len = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buf; g.gain.value = gain;
    src.connect(g).connect(this.sfxBus);
    src.start(start);
  }

  /** Efecto corto: un nombre de `sfx` o de `sfxAliases`; si no hay archivo, se sintetiza según el nombre (cursor, ok, hit...). */
  se(name: string) {
    if (!this.ctx) return;
    const n = name.toLowerCase();
    const key = this.sfx[n] ? n : this.cfg.sfxAliases?.find(([re]) => re.test(n))?.[1];
    if (key && this.sfx[key]) {
      void this.buffer(this.sfx[key]).then(b => { if (b) this.playBuffer(b, 0.7); else this.synthSe(n); });
      return;
    }
    this.synthSe(n);
  }

  private synthSe(n: string) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const arp = (notes: number[], step: number, wave: OscillatorType, gain = 0.12) => notes.forEach((m, i) => this.tone(freq(m), t + i * step, step * 1.6, wave, gain));
    if (/^cursor/.test(n)) this.tone(880, t, 0.04, 'square', 0.05);
    else if (/^(ok|decision)/.test(n)) arp([76, 83], 0.05, 'square', 0.06);
    else if (/^(cancel|buzzer)/.test(n)) this.tone(160, t, 0.16, 'square', 0.08, 110);
    else if (/chest|item|coin|chime|recover|heal|descanso/.test(n)) arp([72, 76, 79, 84], 0.06, 'triangle');
    else if (/fanfare|refresh|victory|level/.test(n)) arp([67, 72, 76, 79, 84, 88], 0.09, 'square', 0.09);
    else if (/open|door|move|switch|step|puerta|carpa|pasos/.test(n)) this.tone(220, t, 0.18, 'triangle', 0.12, 440);
    else if (/crit/.test(n)) { this.noise(t, 0.2, 0.25); this.tone(300, t, 0.2, 'sawtooth', 0.1, 90); }
    else if (/hit|blow|damage|attack/.test(n)) { this.noise(t, 0.1, 0.16); this.tone(200, t, 0.1, 'square', 0.07, 90); }
    else if (/fire|collapse|earth|quake|flash|absorb|explos/.test(n)) { this.noise(t, 0.5, 0.2); this.tone(120, t, 0.5, 'sawtooth', 0.08, 50); }
    else if (/lose|defeat|gameover/.test(n)) arp([64, 60, 57, 52], 0.18, 'triangle', 0.1);
    else this.tone(520, t, 0.08, 'triangle', 0.08);
  }

  /**
   * Música de fondo: una zona, uno de sus otros nombres o una pista suelta.
   * 'auto' retoma la zona si se dejó hace poco; 'fresh' empieza de cero; 'resume' retoma siempre.
   */
  bgm(name: string, mode: 'auto' | 'fresh' | 'resume' = 'auto') {
    const zone = this.cfg.zones[name] ? name : this.cfg.zoneAliases?.[name] ?? name;
    if (zone === this.current) return;
    this.stop();
    this.current = zone;
    if (zone && this.ctx) this.startZone(zone, mode);
  }

  /** Guarda la música actual para volver a ella (por ejemplo, tras un combate). */
  push(name: string) { this.saved = this.current; this.bgm(name, 'fresh'); }
  pop() { this.bgm(this.saved, 'resume'); }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.token++; this.starting = false;
    if (this.playing && this.ctx) {
      const { src, gain, idx, t0, pos0 } = this.playing, t = this.ctx.currentTime;
      this.memo.set(this.current, { idx, pos: pos0 + Math.max(0, t - t0), at: Date.now() });
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0.0001, t + 0.4);
      src.stop(t + 0.45);
      // Desconectada al terminar el fundido: el nodo (y con él la pista decodificada) ya no queda en el grafo.
      src.onended = () => { src.disconnect(); gain.disconnect(); };
    }
    this.playing = null;
    this.current = '';
  }

  private tracks(zone: string) { return (this.cfg.zones[zone] ?? [zone]).filter(id => this.music[id]); }

  private startZone(zone: string, mode: 'auto' | 'fresh' | 'resume') {
    const list = this.tracks(zone);
    if (!list.length) { this.synthLoop(zone); return; }
    const m = this.memo.get(zone);
    if (m && mode !== 'fresh' && (mode === 'resume' || Date.now() - m.at < this.resumeMs)) { this.playTrack(zone, m.idx % list.length, m.pos, true); return; }
    const idx = (this.nextIdx.get(zone) ?? 0) % list.length;
    this.nextIdx.set(zone, idx + 1);
    this.playTrack(zone, idx, 0, false);
  }

  /** Toca una pista de la zona en loop desde la posición pos (en segundos, contando cada vuelta del loop). */
  private playTrack(zone: string, idx: number, pos: number, fadeIn: boolean) {
    const list = this.tracks(zone), id = list[idx], track = this.music[id], token = ++this.token;
    this.starting = true;
    void this.song(track.url).then(b => {
      if (token === this.token) this.starting = false;
      if (!this.ctx || token !== this.token || this.current !== zone || this.playing) return;
      if (!b) { this.synthLoop(zone); return; }
      const ls = track.loopStart ?? 0, le = Math.min(track.loopEnd ?? b.duration, b.duration), len = le - ls;
      const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), t = this.ctx.currentTime;
      src.buffer = b; src.loop = true; src.loopStart = ls; src.loopEnd = le;
      const vol = this.musicVol * (track.gain ?? 1);
      if (fadeIn) { gain.gain.setValueAtTime(0.0001, t); gain.gain.linearRampToValueAtTime(vol, t + 1.2); } else gain.gain.value = vol;
      src.connect(gain).connect(this.musicBus!);
      src.start(t, pos < le ? pos : ls + ((pos - ls) % len));
      this.playing = { src, gain, idx, t0: t, pos0: pos, url: track.url };
      this.trimSongs();
    });
  }

  private synthLoop(name: string) {
    if (!this.ctx || this.timer) return;
    const mood = MOODS.find(([re]) => re.test(name))![1];
    let seed = hash(name);
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const note = (deg: number, oct = 0) => mood.root + oct * 12 + mood.scale[((deg % mood.scale.length) + mood.scale.length) % mood.scale.length] + Math.floor(deg / mood.scale.length) * 12;
    // Cuatro compases de ocho pasos: progresión de acordes y una melodía que camina por la escala.
    const chords = [0, [3, 4, 5][Math.floor(rnd() * 3)], [5, 3, 1][Math.floor(rnd() * 3)], 4];
    const melody: (number | null)[] = [];
    let deg = 2;
    for (let i = 0; i < 32; i++) {
      if (rnd() > mood.busy && i % 8) { melody.push(null); continue; }
      deg += Math.floor(rnd() * 5) - 2;
      deg = Math.max(-1, Math.min(8, deg));
      if (i % 8 === 0) deg = chords[i / 8] + [0, 2, 4][Math.floor(rnd() * 3)];
      melody.push(deg);
    }
    const stepDur = 60 / mood.tempo / 2;
    let step = 0, next = this.ctx.currentTime + 0.1;
    const schedule = () => {
      if (!this.ctx) return;
      while (next < this.ctx.currentTime + 0.3) {
        const i = step % 32, chord = chords[Math.floor(i / 8)];
        const bus = this.musicBus;
        if (i % 4 === 0) this.tone(freq(note(chord, -1)), next, stepDur * 3.2, 'triangle', 0.09, undefined, bus);
        if (i % 2 === 0) this.tone(freq(note(chord + (i % 4 === 0 ? 2 : 4))), next, stepDur * 0.9, 'sine', 0.035, undefined, bus);
        const m = melody[i];
        if (m !== null) this.tone(freq(note(m, 1)), next, stepDur * 1.5, mood.wave, mood.wave === 'square' ? 0.035 : 0.06, undefined, bus);
        next += stepDur; step++;
      }
    };
    schedule();
    this.timer = setInterval(schedule, 100);
  }
}
