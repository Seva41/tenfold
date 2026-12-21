// Sonido (audio/sound.ts) con un Web Audio mínimo simulado: un archivo que falló se vuelve a pedir, y apretar teclas
// mientras la música se decodifica no la pide de nuevo.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine } from '../src/audio/sound';

const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const node = () => ({ gain: param(), frequency: param(), connect(n: unknown) { return n; }, disconnect() {}, start() {}, stop() {} });
const started: string[] = [];
class FakeContext {
  state = 'running'; currentTime = 0; destination = {}; sampleRate = 100;
  createGain() { return node(); }
  createOscillator() { return node(); }
  createBufferSource() { return { ...node(), buffer: null as { url?: string } | null, start() { started.push(this.buffer?.url ?? '?'); } }; }
  decodeAudioData(b: { url: string }) { return Promise.resolve({ url: b.url, duration: 10, length: 1000, numberOfChannels: 2 }); }
}
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function setup(fetcher: (url: string) => Promise<unknown>) {
  started.length = 0;
  vi.stubGlobal('window', { addEventListener() {}, requestIdleCallback() {} });
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('fetch', vi.fn(fetcher));
  return new SoundEngine({
    music: { a: { url: 'a.ogg', gain: 1 }, b: { url: 'b.ogg', gain: 1 } }, sfx: { golpe: 'golpe.ogg' }, zones: { combate: ['a', 'b'] },
    settings: { data: { master: 10, music: 10, sfx: 10, mute: false }, set() {}, onChange() {} },
  });
}
const found = (url: string) => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({ url }) });
afterEach(() => vi.unstubAllGlobals());

describe('sonido', () => {
  it('un efecto que no cargó se vuelve a intentar', async () => {
    let fail = true;
    const s = setup(url => (fail ? Promise.reject(new Error('red')) : found(url)));
    s.unlock();
    s.se('golpe'); await flush();
    expect(started).toEqual([]);
    fail = false;
    s.se('golpe'); await flush();
    expect(started).toEqual(['golpe.ogg']);
    s.se('golpe'); await flush();
    expect(fetch).toHaveBeenCalledTimes(2);   // el que cargó queda guardado
  });

  it('las teclas apretadas mientras se decodifica no adelantan la pista de la zona', async () => {
    const s = setup(found);
    s.bgm('combate');
    s.unlock(); s.unlock();
    await flush();
    expect(started).toEqual(['a.ogg']);
    s.stop();
    s.bgm('combate', 'fresh'); await flush();
    expect(started).toEqual(['a.ogg', 'b.ogg']);
  });
});
