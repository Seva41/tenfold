// Límite del motor (src): no importa nada de afuera, solo otros archivos del motor y Phaser. Así cualquier juego lo usa
// tal cual y lo propio de cada juego entra por configuración.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../src');
const ALLOWED_PACKAGES = new Set(['phaser']);

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('motor Tenfold', () => {
  it('no importa nada fuera del motor salvo Phaser', () => {
    const bad: string[] = [];
    for (const f of files(ROOT)) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g)) {
        const spec = m[1] ?? m[2];
        const rel = path.relative(ROOT, f);
        if (spec.startsWith('.')) {
          const target = path.resolve(path.dirname(f), spec);
          if (!target.startsWith(ROOT + path.sep)) bad.push(`${rel}: ${spec}`);
        } else if (!ALLOWED_PACKAGES.has(spec.split('/')[0])) bad.push(`${rel}: ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
