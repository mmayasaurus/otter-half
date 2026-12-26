import { describe, expect, it } from 'vitest';
import { icons } from 'lucide-react';
import { lintStrings } from '@/core/copy';
import { LETTER_WEIGHTS } from '../logic/draw';
import type { PackId } from '../types';
import { CATS, PACKS } from './packs';
import { COPY_ALLOW, STARTERS, STRINGS } from './strings';

const COUNTS: Record<PackId, [prefix: string, count: number]> = {
  everyday: ['ev', 60], food: ['fd', 45], out: ['ot', 45], cozy: ['cz', 40], silly: ['si', 45], words: ['wd', 35], us: ['us', 40],
};
const all = PACKS.flatMap((p) => CATS[p.id].map((c) => ({ ...c, pack: p.id })));

const BANNED = new RegExp(
  '\\b(' +
    'husband|wife|boyfriend|girlfriend|fiance|bride|groom|spouse|he|she|his|her|him|hers|' +
    'wine|beer|cocktail|whisky|vodka|gin|rum|drunk|tipsy|pub|hangover|champagne|' +
    'shells?|pearls?|coins?|gems?|' +
    'god|pray|church|kill|die|dead|death|funeral|ex|diet|fat|debt|kids|children|baby)\\b', 'i');

describe('category packs', () => {
  it('has the seven packs with the agreed counts, 310 in all', () => {
    expect(PACKS.map((p) => p.id)).toEqual(Object.keys(COUNTS));
    for (const { id } of PACKS) expect(CATS[id].length, id).toBeGreaterThanOrEqual(COUNTS[id][1]);
    expect(all.length).toBeGreaterThanOrEqual(310);
  });
  it('gives every pack an icon that exists', () => {
    for (const p of PACKS) expect(Object.keys(icons), p.id).toContain(p.icon);
  });
  it('numbers ids by pack and never twice', () => {
    for (const c of all) expect(c.id).toMatch(new RegExp(`^${COUNTS[c.pack][0]}\\d{3}$`));
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
  });
  it('never says the same thing twice', () => {
    const key = (t: string) => t.toLowerCase().replace(/^(an?|the|something) /, '').replace(/[^a-z{}]/g, '');
    const seen = new Map<string, string>();
    for (const c of all) {
      expect(seen.get(key(c.t)), c.t).toBeUndefined();
      seen.set(key(c.t), c.id);
    }
  });
  it('reads as a phrase: short, lowercase first, no full stop', () => {
    for (const c of all) {
      expect(c.t.length, c.t).toBeLessThanOrEqual(48);
      expect(c.t, c.id).toMatch(/^[a-z{]/);
      expect(c.t, c.id).not.toMatch(/[.!?:;]|\s\s|^\s|\s$/);
    }
  });
  it('skips at most four letters, all from our twenty', () => {
    for (const c of all) {
      const skip = [...(c.skip ?? '')];
      expect(skip.length, c.id).toBeLessThanOrEqual(4);
      expect(new Set(skip).size, c.id).toBe(skip.length);
      for (const letter of skip) expect(Object.keys(LETTER_WEIGHTS), c.id).toContain(letter);
    }
  });
  it('keeps names and home to the Us pack', () => {
    expect(all.filter((c) => (c.t.includes('{') || c.tag) && c.pack !== 'us')).toEqual([]);
    expect(all.filter((c) => c.t.replaceAll('{one}', '').includes('{'))).toEqual([]);
    expect(CATS.us.filter((c) => c.tag === 'home').length).toBeLessThanOrEqual(12);
    expect(CATS.us.filter((c) => c.t.includes('{one}')).length).toBeGreaterThanOrEqual(8);
  });
  it('stays kind: no gendered partner words, alcohol, currency or heavy topics', () => {
    for (const text of [...all.map((c) => c.t), ...STARTERS]) expect(text).not.toMatch(BANNED);
  });
});

describe('strings', () => {
  it('passes the app-wide copy lint', () => expect(lintStrings(STRINGS, COPY_ALLOW)).toEqual([]));
  it('never mentions time taken or a clock that ran out', () => {
    for (const text of Object.values(STRINGS)) expect(text).not.toMatch(/ran out|too slow|took you|took \d/i);
  });
});
