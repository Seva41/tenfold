// Sintetizador sin dependencias para componer música y efectos por código (con audio/compose.ts). Trabaja sobre
// muestras en Float32Array a 48 kHz y no toca archivos: `wav16` arma los bytes de un WAV para guardarlos o tocarlos.
// Todo es determinista: el mismo código da las mismas muestras.

export const SR = 48000;

// ---------- Utilidades ----------
export const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "C#5", "Bb3" → número MIDI. */
export function noteMidi(s: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error(`Nota inválida: ${s}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function polyblep(t: number, dt: number) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

/** Filtro de estado variable (Zavalishin). Devuelve paso bajo, banda y paso alto. */
export class SVF {
  private ic1 = 0; private ic2 = 0;
  low = 0; band = 0; high = 0;
  run(x: number, fc: number, q: number) {
    const g = Math.tan(Math.PI * Math.min(fc, SR * 0.45) / SR), k = 1 / q;
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - this.ic2, v1 = a1 * this.ic1 + a2 * v3, v2 = this.ic2 + a2 * this.ic1 + a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.low = v2; this.band = v1; this.high = x - k * v1 - v2;
    return v2;
  }
}

// ---------- Voces ----------
export type Wave = 'pulse' | 'saw' | 'tri' | 'sine' | 'supersaw' | 'choir' | 'noise' | 'fm';
export interface Voice {
  wave: Wave;
  duty?: number;                 // ancho del pulso
  a?: number; d?: number; s?: number; r?: number;   // envolvente (segundos, sustain 0..1)
  gain: number;
  vib?: { rate: number; depth: number; delay: number };   // depth en semitonos
  cutoff?: number; q?: number;   // filtro paso bajo
  fenv?: number; fdecay?: number; // barrido del filtro: Hz extra que caen con fdecay
  detune?: number;               // supersaw: centésimas entre voces
  unison?: number;               // supersaw y coro: cuántas voces (5 por defecto)
  ratio?: number; index?: number; idecay?: number;   // fm: razón del modulador, índice y su caída (segundos)
  sub?: number;                  // seno una octava abajo
  slide?: number;                // semitonos de caída del tono (bombo, timbal)
  slideTime?: number;
}

/** Escribe una nota en un bus mono. */
export function note(bus: Float32Array, v: Voice, t0: number, dur: number, midi: number, vel = 1, seed = 1) {
  const a = v.a ?? 0.004, d = v.d ?? 0.08, s = v.s ?? 0.7, r = v.r ?? 0.06;
  const start = Math.round(t0 * SR), hold = Math.max(1, Math.round(dur * SR)), rel = Math.round(r * SR);
  const n = hold + rel;
  const f0 = midiFreq(midi), rnd = rng(seed * 7919 + midi);
  const saws = v.wave === 'supersaw' || v.wave === 'choir' ? v.unison ?? 5 : 1;
  const ph = Array.from({ length: saws }, () => rnd());
  const det = Array.from({ length: saws }, (_, i) => saws === 1 ? 1 : Math.pow(2, ((i - (saws - 1) / 2) * (v.detune ?? 14)) / 1200));
  let subPh = 0, modPh = 0;
  const filt = new SVF(), f1 = new SVF(), f2 = new SVF(), f3 = new SVF();
  let lastEnv = 0;
  for (let i = 0; i < n; i++) {
    const idx = start + i;
    if (idx >= bus.length) break;
    const t = i / SR;
    // envolvente
    let env: number;
    if (i < hold) {
      env = t < a ? t / a : t < a + d ? 1 - (1 - s) * ((t - a) / d) : s;
      lastEnv = env;
    } else env = lastEnv * Math.exp(-((i - hold) / SR) / (r / 5 + 1e-4));
    if (env < 1e-5 && i > hold) break;
    // tono
    let semi = 0;
    if (v.vib && t > v.vib.delay) semi += v.vib.depth * Math.sin(2 * Math.PI * v.vib.rate * (t - v.vib.delay)) * Math.min(1, (t - v.vib.delay) / 0.15);
    if (v.slide) semi -= v.slide * (1 - Math.exp(-t / (v.slideTime ?? 0.05)));
    const f = f0 * Math.pow(2, semi / 12);
    let x = 0;
    for (let k = 0; k < saws; k++) {
      const dt = (f * det[k]) / SR;
      const p = ph[k];
      switch (v.wave) {
        case 'pulse': { const w = v.duty ?? 0.5; let y = (p < w ? 1 : -1) + polyblep(p, dt) - polyblep((p - w + 1) % 1, dt); x += y; break; }
        case 'saw': case 'supersaw': case 'choir': x += 2 * p - 1 - polyblep(p, dt); break;
        case 'tri': x += 1 - 4 * Math.abs(p - 0.5); break;
        case 'sine': x += Math.sin(2 * Math.PI * p); break;
        case 'noise': x += rnd() * 2 - 1; break;
        case 'fm': {
          // campana: el índice de modulación cae con la nota (brillo al golpe, seno puro al final)
          const idx = (v.index ?? 3) * Math.exp(-t / (v.idecay ?? 0.25));
          x += Math.sin(2 * Math.PI * p + idx * Math.sin(2 * Math.PI * modPh));
          modPh = (modPh + f * (v.ratio ?? 3.5) / SR) % 1;
          break;
        }
      }
      ph[k] = (p + dt) % 1;
    }
    x /= Math.sqrt(saws);
    if (v.wave === 'choir') {
      // vocal "a" con tres formantes
      f1.run(x, 760, 6); f2.run(x, 1150, 7); f3.run(x, 2800, 9);
      x = (f1.band / 6 + (f2.band / 7) * 0.7 + (f3.band / 9) * 0.3) * 3;
    }
    if (v.sub) { x += v.sub * Math.sin(2 * Math.PI * subPh); subPh = (subPh + f / 2 / SR) % 1; }
    if (v.cutoff) {
      const fc = v.cutoff + (v.fenv ?? 0) * Math.exp(-t / (v.fdecay ?? 0.1));
      x = filt.run(x, fc, v.q ?? 0.8);
    }
    bus[idx] += x * env * v.gain * vel;
  }
}

// ---------- Percusión ----------
export type Drum = 'kick' | 'snare' | 'hat' | 'openhat' | 'crash' | 'tom' | 'timpani' | 'clap';
export function drum(bus: Float32Array, kind: Drum, t0: number, vel = 1, opts: { pitch?: number; lofi?: boolean; seed?: number } = {}) {
  const start = Math.round(t0 * SR), rnd = rng((opts.seed ?? 3) * 104729 + start);
  const len: Record<Drum, number> = { kick: 0.4, snare: 0.28, hat: 0.06, openhat: 0.35, crash: 2.2, tom: 0.5, timpani: 1.4, clap: 0.25 };
  const n = Math.round(len[kind] * SR);
  const hp = new SVF(), bp = new SVF();
  let ph = 0, last = 0;
  for (let i = 0; i < n && start + i < bus.length; i++) {
    const t = i / SR;
    let x = 0;
    let noise = rnd() * 2 - 1;
    if (opts.lofi) { if (i % 6 === 0) last = rnd() < 0.5 ? -1 : 1; noise = last; } // ruido "de consola": períodos largos
    switch (kind) {
      case 'kick': {
        const f = 44 + 120 * Math.exp(-t * 32);
        ph += f / SR; x = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 7.5) * 1.1;
        if (t < 0.004) x += noise * 0.4 * (1 - t / 0.004);
        break;
      }
      case 'snare': {
        ph += (190 - 30 * Math.min(1, t * 20)) / SR;
        hp.run(noise, 1800, 0.7);
        x = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 28) * 0.55 + hp.high * Math.exp(-t * 16) * 0.75;
        break;
      }
      case 'clap': {
        bp.run(noise, 1400, 1.4);
        const burst = t < 0.03 ? (Math.floor(t / 0.01) % 2 ? 0.6 : 1) : 1;
        x = bp.band * Math.exp(-t * 20) * burst * 1.4;
        break;
      }
      case 'hat': case 'openhat': {
        hp.run(noise, 7500, 0.7);
        x = hp.high * Math.exp(-t * (kind === 'hat' ? 70 : 11)) * 0.7;
        break;
      }
      case 'crash': {
        hp.run(noise, 4200, 0.6);
        x = hp.high * Math.exp(-t * 2.4) * 0.6 * Math.min(1, t / 0.002);
        break;
      }
      case 'tom': case 'timpani': {
        const base = opts.pitch ?? (kind === 'tom' ? 110 : 65);
        const f = base * (1 + 0.5 * Math.exp(-t * 18));
        ph += f / SR;
        const decay = kind === 'tom' ? 7 : 2.6;
        x = (Math.sin(2 * Math.PI * ph) + 0.3 * Math.sin(2 * Math.PI * ph * 1.5)) * Math.exp(-t * decay) * 0.9;
        if (t < 0.01) x += noise * 0.3 * (1 - t / 0.01);
        break;
      }
    }
    bus[start + i] += x * vel;
  }
}

// ---------- Efectos ----------
/** Reverb tipo Freeverb: entra mono, sale estéreo. */
export function reverb(input: Float32Array, size = 0.84, damp = 0.25): [Float32Array, Float32Array] {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(c => Math.round(c * SR / 44100));
  const aps = [556, 441, 341, 225].map(c => Math.round(c * SR / 44100));
  const out: Float32Array[] = [];
  for (const spread of [0, 23]) {
    const y = new Float32Array(input.length);
    for (const c of combs) {
      const len = c + spread, buf = new Float32Array(len);
      let pos = 0, store = 0;
      for (let i = 0; i < input.length; i++) {
        const o = buf[pos];
        store = o * (1 - damp) + store * damp;
        buf[pos] = input[i] * 0.015 + store * size;
        y[i] += o;
        pos = (pos + 1) % len;
      }
    }
    for (const c of aps) {
      const len = c + spread, buf = new Float32Array(len);
      let pos = 0;
      for (let i = 0; i < y.length; i++) {
        const b = buf[pos], x = y[i];
        y[i] = -x + b; buf[pos] = x + b * 0.5;
        pos = (pos + 1) % len;
      }
    }
    out.push(y);
  }
  return [out[0], out[1]];
}

/** Eco alternado entre canales. */
export function pingpong(input: Float32Array, time: number, fb = 0.35): [Float32Array, Float32Array] {
  const d = Math.round(time * SR), L = new Float32Array(input.length), R = new Float32Array(input.length);
  const lp = new SVF(), lp2 = new SVF();
  for (let i = d; i < input.length; i++) {
    L[i] = lp.run(input[i - d] + R[i - d] * fb, 3500, 0.7);
    R[i] = lp2.run(L[i - d] * fb, 3500, 0.7);
  }
  return [L, R];
}

/** Baja la resolución: retiene muestras y cuantiza. */
export function crush(x: Float32Array, hold: number, bits: number) {
  const q = Math.pow(2, bits - 1);
  let last = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % hold === 0) last = Math.round(x[i] * q) / q;
    x[i] = last;
  }
}

// ---------- Archivos ----------
/** Los bytes de un WAV mono de 16 bits con esas muestras (se recortan a -1..1). */
export function wav16(samples: Float32Array, rate = SR): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2), v = new DataView(out.buffer);
  const ascii = (at: number, s: string) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
  ascii(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); ascii(8, 'WAVE');
  ascii(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ascii(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return out;
}
