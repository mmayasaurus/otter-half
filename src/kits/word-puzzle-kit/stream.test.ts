/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fnv1a, forgeRng, mulberry32, openStream } from './stream';

const HERE = fileURLToPath(new URL('.', import.meta.url));

describe('stream', () => {
  it('matches the golden integers', () => {
    const u = mulberry32(12345);
    expect([u(), u(), u()]).toEqual([4207900869, 1317490944, 2079646450]);
  });

  it('gives floats in [0, 1) and the same ones for the same seed', () => {
    const a = forgeRng(7);
    const b = forgeRng(7);
    for (let i = 0; i < 200; i++) {
      const x = a.next();
      expect(x).toBe(b.next());
      expect(x >= 0 && x < 1).toBe(true);
    }
  });

  it('takes a bare function or an rng object, and draws from it once', () => {
    let draws = 0;
    const fn = () => { draws++; return 0.25; };
    const a = openStream(fn);
    const b = openStream({ next: () => 0.25 });
    expect([a.u32(), a.below(100), a.u32()]).toEqual([b.u32(), b.below(100), b.u32()]);
    expect(draws).toBe(1);
  });

  it('weighted never picks an entry without weight', () => {
    const s = openStream(forgeRng(3));
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(s.weighted([2, 2, 5]));
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 2]);
  });

  it('hashes with FNV-1a', () => {
    expect(fnv1a('')).toBe(2166136261);
    expect(fnv1a('foobar')).toBe(3214735720);
  });
});

describe('determinism contract', () => {
  const files = readdirSync(HERE, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(ts|tsx|mjs)$/.test(f) && !/\.test\.ts$/.test(f));

  it.each(files)('%s uses nothing that could differ between two phones', (file) => {
    const code = readFileSync(join(HERE, file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/Math\.(random|sin|cos|tan|atan2?)\b/);
    expect(code).not.toMatch(/\b(Date|performance|Intl)\b|localeCompare|toLocale/);
    expect(code).not.toMatch(/\.(sort|toSorted)\(\s*\)/);
    expect(code).not.toMatch(/from '@\/core/);
  });
});
