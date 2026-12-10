// Arreglador y render de música compuesta por código. Una canción trae melodía (16 semicorcheas por compás), acordes y
// estilo por sección; el bajo, la batería, los arpegios, los colchones y los golpes de acorde salen del estilo. Un
// "kit" elige el timbre de cada parte, así que el mismo tema puede sonar en 8 bits, en alta definición o con más voces.
// Lo que suena después del fin del loop se suma al comienzo: el loop no tiene costura.
import { SR, Voice, note, drum, reverb, pingpong, crush, noteMidi, Drum, SVF } from './synth';

export type BassStyle = 'drive' | 'gallop' | 'pedal' | 'half' | 'stabs' | 'none';
export type DrumStyle = 'drive' | 'double' | 'gallop' | 'half' | 'build' | 'intro' | 'stabs' | 'roll' | 'none';

export interface Section {
  bars: number;
  chords: string[];                 // uno por compás
  lead?: string[];                  // 16 pasos (semicorcheas) por compás: nota, "-" sostiene, "." silencio
  lead2?: 'third' | 'octave';       // segunda voz: tercera diatónica abajo u octava abajo
  bass: BassStyle;
  drums: DrumStyle;
  arp?: boolean; pad?: boolean; choir?: boolean;
  stabs?: string;                   // 16 caracteres: x golpea el acorde
  fill?: boolean;                   // redoble en el último compás (por defecto en drive, double y gallop)
  transpose?: number;               // semitonos (una modulación al final de un tema)
  leadBus?: 'alt';                  // la melodía la toca otra voz (el bus alternativo), sin segunda voz ni campana
}
export interface Song { name: string; bpm: number; scale: string[]; intro: Section[]; loop: Section[] }

type Bus = 'lead' | 'lead2' | 'bass' | 'arp' | 'pad' | 'choir' | 'stab' | 'bell' | 'alt' | 'drums';
const BUSES: Bus[] = ['lead', 'lead2', 'bass', 'arp', 'pad', 'choir', 'stab', 'bell', 'alt', 'drums'];
export interface Kit {
  bpm?: number;
  voices: Partial<Record<Exclude<Bus, 'drums'>, Voice>>;   // bell: dobla la melodía una octava arriba
  mix: Partial<Record<Bus, { pan: number; rev: number; dly: number; gain?: number }>>;
  wide?: Bus[];                     // partes que se tocan dos veces (izquierda y derecha) para abrir el estéreo
  drums: Partial<Record<Drum, number>>;
  lofi?: boolean;
  crush?: { hold: number; bits: number; only?: Bus[] };   // only: solo esas partes (y no la mezcla final)
  room?: number;                    // tamaño de la reverb
  bitrate?: string;                 // Opus (160k por defecto)
}

// ---------- Teoría ----------
const PC: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function chord(sym: string): { root: number; ints: number[] } {
  const m = /^([A-G][#b]?)(m|dim|sus4|7|m7)?$/.exec(sym);
  if (!m) throw new Error(`Acorde inválido: ${sym}`);
  const ints = { m: [0, 3, 7], dim: [0, 3, 6], sus4: [0, 5, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], '': [0, 4, 7] }[m[2] ?? ''] ?? [0, 4, 7];
  return { root: PC[m[1]], ints };
}
/** Pone las notas del acorde dentro de [lo, lo+12). */
function voicing(c: { root: number; ints: number[] }, lo: number) {
  return c.ints.map(i => { let n = c.root + i; while (n < lo) n += 12; while (n >= lo + 12) n -= 12; return n; }).sort((a, b) => a - b);
}
function bassRoot(c: { root: number }) { let n = c.root + 36; if (n < 36) n += 12; if (n > 47) n -= 12; return n; }

interface Ev { step: number; len: number; midi: number }
function parseBar(s: string): Ev[] {
  const tok = s.trim().split(/\s+/);
  if (tok.length !== 16) throw new Error(`Compás con ${tok.length} pasos (deben ser 16): ${s}`);
  const out: Ev[] = [];
  tok.forEach((t, i) => {
    if (t === '-') { if (out.length && out[out.length - 1].step + out[out.length - 1].len === i) out[out.length - 1].len++; return; }
    if (t === '.') return;
    out.push({ step: i, len: 1, midi: noteMidi(t) });
  });
  return out;
}
function harmonize(midi: number, scale: number[], how: 'third' | 'octave') {
  if (how === 'octave') return midi - 12;
  const pc = ((midi % 12) + 12) % 12, idx = scale.indexOf(pc);
  if (idx < 0) return midi - 4;
  const target = scale[(idx - 2 + scale.length) % scale.length];
  let d = pc - target; if (d <= 0) d += 12;
  return midi - d;
}

// ---------- Render ----------
export interface Rendered { L: Float32Array; R: Float32Array; loopStart: number; loopEnd: number; levels: Record<string, number> }

export function render(song: Song, kit: Kit): Rendered {
  const bpm = kit.bpm ?? song.bpm, step = 60 / bpm / 4, bar = step * 16;
  const scale = song.scale.map(n => PC[n]);
  const introBars = song.intro.reduce((a, s) => a + s.bars, 0), loopBars = song.loop.reduce((a, s) => a + s.bars, 0);
  const loopStart = introBars * bar, loopEnd = (introBars + loopBars) * bar, tail = 4;
  const total = Math.ceil((loopEnd + tail) * SR);
  const buses = Object.fromEntries(BUSES.map(b => [b, new Float32Array(total)])) as Record<Bus, Float32Array>;
  const wide = new Set(kit.wide ?? []);
  const busesR = Object.fromEntries([...wide].map(b => [b, new Float32Array(total)])) as Partial<Record<Bus, Float32Array>>;
  const V = kit.voices, D = kit.drums;
  /** Una nota en un bus; en los anchos, otra con otra semilla (otras fases) en el canal derecho. */
  const play = (b: Exclude<Bus, 'drums'>, t: number, dur: number, midi: number, vel: number) => {
    const v = V[b]; if (!v) return;
    const s = seed++;
    note(buses[b], v, t, dur, midi, vel, s);
    if (busesR[b]) note(busesR[b]!, v, t, dur, midi, vel, s + 50021);
  };
  const hit = (k: Drum, t: number, vel: number, pitch?: number) => { if (D[k]) drum(buses.drums, k, t, vel * D[k]!, { lofi: kit.lofi, pitch }); };
  let seed = 1;

  let barIdx = 0;
  for (const sec of [...song.intro, ...song.loop]) {
    const fill = sec.fill ?? ['drive', 'double', 'gallop'].includes(sec.drums);
    for (let b = 0; b < sec.bars; b++, barIdx++) {
      const t0 = barIdx * bar, at = (s: number) => t0 + s * step;
      const tr = sec.transpose ?? 0, c0 = chord(sec.chords[b % sec.chords.length]);
      const c = { root: (((c0.root + tr) % 12) + 12) % 12, ints: c0.ints };
      const last = b === sec.bars - 1, first = b === 0;
      // Melodía
      const lb = sec.leadBus ?? 'lead';
      if (sec.lead && V[lb]) {
        const evs = parseBar(sec.lead[b % sec.lead.length]);
        for (const e of evs) {
          const dur = e.len * step - (e.len === 1 ? step * 0.35 : 0.025), vel = e.step % 4 === 0 ? 1 : 0.88;
          play(lb, at(e.step), dur, e.midi + tr, vel);
          if (lb !== 'lead') continue;
          play('bell', at(e.step), Math.min(dur, step * 3), e.midi + tr + 12, vel);
          if (sec.lead2) play('lead2', at(e.step), dur, harmonize(e.midi, scale, sec.lead2) + tr, 0.9);
        }
      }
      // Bajo
      const r = bassRoot(c), V5 = r + 7;
      const bn = (s: number, len: number, m: number, vel = 1) => play('bass', at(s), len * step * 0.82, m, vel);
      switch (sec.bass) {
        case 'drive': [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, i) => bn(s, 2, i === 3 || i === 6 ? r + 12 : r, i % 2 ? 0.8 : 1)); break;
        case 'gallop': for (let q = 0; q < 4; q++) { bn(q * 4, 2, r); bn(q * 4 + 2, 1, q === 3 ? V5 : r, 0.8); bn(q * 4 + 3, 1, r, 0.85); } break;
        case 'pedal': bn(0, 16, r); break;
        case 'half': bn(0, 6, r); bn(6, 2, r + 12, 0.8); bn(8, 6, r); bn(14, 2, V5, 0.8); break;
        case 'stabs': [...(sec.stabs ?? 'x')].forEach((ch, s) => ch === 'x' && bn(s, 2, r)); break;
      }
      // Arpegio
      if (sec.arp && V.arp) {
        const tones = voicing(c, 62), seq = [...tones, tones[0] + 12, ...tones.slice(1).reverse()];
        for (let s = 0; s < 16; s++) play('arp', at(s), step * 0.7, seq[s % seq.length] + 12, s % 4 === 0 ? 1 : 0.75);
      }
      // Colchón y coro
      if (sec.pad) for (const m of voicing(c, 55)) play('pad', t0, bar - 0.05, m, 1);
      if (sec.choir) for (const m of voicing(c, 60)) play('choir', t0, bar - 0.05, m, 1);
      // Golpes de acorde
      if (sec.stabs) [...sec.stabs].forEach((ch, s) => { if (ch === 'x') for (const m of voicing(c, 58)) play('stab', at(s), step * 1.6, m, s === 0 ? 1 : 0.85); });
      // Batería
      if (first && sec.drums !== 'none') hit('crash', t0, 1);
      const roll = (from: number, vel0 = 0.5) => { for (let s = from; s < 16; s++) hit('snare', at(s), vel0 + (1 - vel0) * (s - from) / (16 - from)); };
      const fillBar = last && fill;
      switch (sec.drums) {
        case 'drive':
          for (const s of [0, 8]) hit('kick', at(s), 1); hit('kick', at(10), 0.7);
          if (!fillBar) { hit('snare', at(4), 1); hit('snare', at(12), 1); } else { hit('snare', at(4), 1); roll(10, 0.55); }
          for (let s = 0; s < 16; s += 2) hit(s === 14 && b % 2 ? 'openhat' : 'hat', at(s), s % 4 ? 0.6 : 1);
          break;
        case 'double':
          for (const s of [0, 4, 8, 12]) hit('kick', at(s), 1); for (const s of [6, 14]) hit('kick', at(s), 0.6);
          if (!fillBar) { hit('snare', at(4), 1); hit('snare', at(12), 1); } else { hit('snare', at(4), 1); roll(8, 0.5); }
          for (let s = 0; s < 16; s++) hit('hat', at(s), s % 2 ? 0.45 : 0.85);
          if (b % 4 === 3 && !fillBar) hit('crash', at(12), 0.5);
          break;
        case 'gallop':
          for (const s of [0, 2, 3, 8, 10, 11]) hit('kick', at(s), s % 8 ? 0.75 : 1);
          hit('snare', at(4), 1); if (fillBar) roll(12, 0.6); else hit('snare', at(12), 1);
          for (let s = 0; s < 16; s += 2) hit('hat', at(s), 0.7);
          break;
        case 'half':
          hit('kick', at(0), 1); hit('kick', at(10), 0.6); hit('snare', at(8), 0.9);
          for (let s = 0; s < 16; s += 2) hit('hat', at(s), 0.45);
          if (last) { hit('tom', at(12), 0.8, 150); hit('tom', at(13), 0.8, 130); hit('tom', at(14), 0.9, 110); hit('tom', at(15), 1, 90); }
          break;
        case 'build':
          for (const s of [0, 4, 8, 12]) hit('kick', at(s), 0.9);
          for (const s of [2, 6, 10, 14]) hit('tom', at(s), 0.7, 90 + b * 15);
          if (last) roll(0, 0.35);
          break;
        case 'intro':
          hit('timpani', at(0), 1); if (b % 2) hit('timpani', at(8), 0.7, 49);
          if (last) for (let s = 8; s < 16; s++) hit('timpani', at(s), 0.4 + 0.6 * (s - 8) / 8);
          break;
        case 'stabs':
          [...(sec.stabs ?? 'x')].forEach((ch, s) => { if (ch === 'x') { hit('kick', at(s), 1); hit('snare', at(s), 0.6); } });
          break;
        case 'roll': roll(0, 0.25); hit('kick', at(0), 1); break;
      }
    }
  }

  // Mezcla
  const L = new Float32Array(total), R = new Float32Array(total), rev = new Float32Array(total), dly = new Float32Array(total);
  const levels: Record<string, number> = {};
  for (const [name, bus] of Object.entries(buses) as [Bus, Float32Array][]) {
    const m = kit.mix[name] ?? { pan: 0, rev: 0, dly: 0 }, g = m.gain ?? 1, busR = busesR[name];
    let e = 0; for (let i = 0; i < total; i++) e += bus[i] * bus[i];
    levels[name] = Math.sqrt(e / total) * g;
    if (e === 0) continue;
    if (name !== 'drums' && name !== 'bass' && kit.crush && (!kit.crush.only || kit.crush.only.includes(name))) { crush(bus, kit.crush.hold, kit.crush.bits); if (busR) crush(busR, kit.crush.hold, kit.crush.bits); }
    if (busR) {
      // ancho: cada canal con su propia toma (la panorámica no se usa)
      for (let i = 0; i < total; i++) { const x = bus[i], y = busR[i], mid = (x + y) / 2; L[i] += x * g; R[i] += y * g; rev[i] += mid * m.rev * g; dly[i] += mid * m.dly * g; }
      continue;
    }
    const gl = Math.cos((m.pan + 1) * Math.PI / 4) * Math.SQRT2 * g, gr = Math.sin((m.pan + 1) * Math.PI / 4) * Math.SQRT2 * g;
    for (let i = 0; i < total; i++) { const x = bus[i]; L[i] += x * gl; R[i] += x * gr; rev[i] += x * m.rev * g; dly[i] += x * m.dly * g; }
  }
  const [rl, rr] = reverb(rev, kit.room ?? 0.84);
  const [dl, dr] = pingpong(dly, step * 3, 0.32);
  for (let i = 0; i < total; i++) { L[i] += rl[i] + dl[i] * 0.6; R[i] += rr[i] + dr[i] * 0.6; }
  if (kit.crush && !kit.crush.only) { crush(L, 2, kit.crush.bits + 2); crush(R, 2, kit.crush.bits + 2); }
  // Sin subgraves que solo gastan volumen (y que los parlantes de un notebook no reproducen).
  for (const ch of [L, R]) { const hp = new SVF(); for (let i = 0; i < total; i++) { hp.run(ch[i], 38, 0.7); ch[i] = hp.high; } }

  // Lo que suena después del final del loop (colas de reverb, notas largas) se suma al comienzo del loop.
  const s0 = Math.round(loopStart * SR), s1 = Math.round(loopEnd * SR);
  for (let i = s1; i < total; i++) { L[s0 + i - s1] += L[i]; R[s0 + i - s1] += R[i]; }
  const outL = L.slice(0, s1), outR = R.slice(0, s1);

  // Nivel: pico a -1 dB con un limitador suave para los picos sueltos.
  let rms = 0; for (let i = 0; i < s1; i++) rms += outL[i] * outL[i] + outR[i] * outR[i];
  rms = Math.sqrt(rms / (2 * s1));
  const g = 0.2 / rms;
  const lim = (x: number) => { const a = Math.abs(x) * g; return Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.2 * Math.tanh((a - 0.75) / 0.2)); };
  for (let i = 0; i < s1; i++) { outL[i] = lim(outL[i]); outR[i] = lim(outR[i]); }
  for (const k in levels) levels[k] *= g;
  return { L: outL, R: outR, loopStart, loopEnd, levels };
}
