/// <reference types="node" />
// Every module's Keystones, collections and number lines, judged together (spec 5, rules C1 to C5).
import { describe, expect, it } from 'vitest';
import { manifests } from './manifests.eager';
import own from './keepsakes';
import { checkKeepsakes, validateCatalog } from './rules';
import type { KeepsakesManifest } from './types';

const all = Object.entries(manifests as Record<string, KeepsakesManifest>).sort(([a], [b]) => (a < b ? -1 : 1));
const show = (path: string, m: KeepsakesManifest): string[] =>
  checkKeepsakes(m).filter((i) => i.level === 'error').map((i) => `${path} [${i.rule}] ${i.id}: ${i.message}`);

describe('the catalog of the whole app', () => {
  it('finds the modules that ship a keepsakes.ts', () => {
    expect(all.map(([path]) => path)).toContain('/src/kits/meta-keepsakes/keepsakes.ts');
    expect(all.every(([, m]) => typeof m === 'object' && m !== null)).toBe(true);
  });
  it.each(all)('%s follows every rule', (path, manifest) => {
    expect(show(path, manifest)).toEqual([]);
  });
  it('holds together as a whole', () => {
    const errors = validateCatalog(all.map(([, m]) => m)).filter((i) => i.level === 'error');
    expect(errors.map((i) => `[${i.rule}] ${i.id}: ${i.message}`)).toEqual([]);
  });
  it('keeps the own share inside 25 to 30 Keystones', () => {
    expect(own.keystones?.length).toBe(29);
    expect(own.sets).toHaveLength(4);
    expect(own.numbers).toHaveLength(11);
  });
  it('pays what the economy publishes for the same moments (spec 7.1)', async () => {
    const { readFileSync } = await import('node:fs');
    const table = readFileSync('src/kits/meta-economy/config.ts', 'utf8');
    const amounts = (key: string): number[] => {
      const row = new RegExp(`'${key.replace(/\./g, '\\.')}': one\\('\\w+', ([\\d, ]+)\\)`).exec(table);
      return row ? row[1]!.split(',').map(Number) : [];
    };
    const { PAIR_PEARLS, SET_SHELLS, SPARE_VALUE, TIER_SHELLS } = await import('./config');
    for (const k of ['1', '2', '3'] as const) expect(amounts(`milestone.keystone.${k}`)).toEqual([TIER_SHELLS[k]]);
    for (const r of ['common', 'uncommon', 'rare'] as const) expect(amounts(`milestone.spare.${r}`)).toEqual([SPARE_VALUE[r]]);
    expect(amounts('milestone.set')).toEqual([SET_SHELLS]);
    expect(amounts('milestone.keystone.pair')).toEqual([0, PAIR_PEARLS]);
  });
});
