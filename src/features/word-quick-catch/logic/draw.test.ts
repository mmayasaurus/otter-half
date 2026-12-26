import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { CATS, PACKS } from '../data/packs';
import type { RoundDef } from '../types';
import { LETTER_WEIGHTS, buildPool, drawCategories, drawLetters } from './draw';

const ALL = PACKS.map((p) => p.id);
const pool = buildPool({ cats: CATS, packs: ALL, home: false, custom: [] });
const own = Array.from({ length: 12 }, (_, i) => ({ id: `own${i}`, text: `our thing ${i}` }));
const members = ['Sam', 'Robin'];
const ids = (rounds: RoundDef[]) => rounds.flatMap((r) => r.cats.map((c) => c.id));
const draw = (seed: string, over: Partial<{ from: typeof pool; recent: string[][]; letters: string[] }> = {}) =>
  drawCategories(over.from ?? pool, { letters: over.letters ?? ['b', 's', 't'], recent: over.recent ?? [], members }, rng(seed));

describe('letters', () => {
  it('sums to 100 over twenty letters', () => {
    expect(Object.keys(LETTER_WEIGHTS)).toHaveLength(20);
    expect(Object.values(LETTER_WEIGHTS).reduce((a, b) => a + b)).toBe(100);
  });
  it('over 1,000 casts: three distinct letters, never one of the cast before, near their weights', () => {
    const count: Record<string, number> = {};
    const wrong: string[] = [];
    let before: string[] = [];
    for (let i = 0; i < 1000; i++) {
      const letters = drawLetters(rng(`cast ${i}`).fork('letters'), before);
      if (new Set(letters).size !== 3) wrong.push(letters.join(''));
      if (letters.some((letter) => !LETTER_WEIGHTS[letter] || before.includes(letter))) wrong.push(letters.join(''));
      before = letters;
    }
    expect(wrong).toEqual([]);
    // Drawn on their own, first letters follow the weights closely.
    for (let i = 0; i < 10_000; i++) {
      const [letter] = drawLetters(rng(`one ${i}`), [], 1);
      count[letter!] = (count[letter!] ?? 0) + 1;
    }
    for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) expect(Math.abs((count[letter] ?? 0) / 100 - weight), letter).toBeLessThan(1);
  });
  it('gives the same letters for the same seed', () => {
    expect(drawLetters(rng('golden'))).toEqual(drawLetters(rng('golden')));
    expect(drawLetters(rng('golden'))).toMatchInlineSnapshot(`
      [
        "b",
        "a",
        "d",
      ]
    `);
  });
});

describe('categories', () => {
  it('gives the same cast for the same seed', () => {
    expect(ids(draw('golden'))).toMatchInlineSnapshot(`
      [
        "ot029",
        "si010",
        "cz010",
        "ot020",
        "us004",
        "ev033",
        "cz015",
        "si044",
        "si045",
        "ot042",
        "ot024",
        "fd002",
        "cz033",
        "cz022",
        "si013",
        "si031",
        "us024",
        "ot023",
      ]
    `);
  });
  it('deals 3 × 6 with no repeat, inside the skip and pack rules', () => {
    const skip = new Map(pool.map((c) => [c.id, c.skip]));
    const wrong: string[] = [];
    for (let i = 0; i < 200; i++) {
      const rounds = draw(`deal ${i}`, { letters: drawLetters(rng(i)) });
      if (rounds.some((r) => r.cats.length !== 6) || new Set(ids(rounds)).size !== 18) wrong.push(`cast ${i}`);
      for (const r of rounds) {
        for (const c of r.cats) if (skip.get(c.id)!.includes(r.letter)) wrong.push(`${c.text} on ${r.letter}`);
        for (const pack of ALL) if (r.cats.filter((c) => c.pack === pack).length > 2) wrong.push(`${pack} in cast ${i}`);
      }
    }
    expect(wrong).toEqual([]);
  });
  it('reuses nothing while 36 unused categories are left', () => {
    const recent: string[][] = [];
    for (let i = 0; i < 40; i++) {
      const cast = ids(draw(`month ${i}`, { recent }));
      // Newest casts first, for as long as at least 36 others remain.
      for (let casts = recent.length; casts > 0; casts--) {
        const rest = new Set(recent.slice(0, casts).flat());
        if (pool.filter((c) => !rest.has(c.id)).length < 36) continue;
        expect(cast.filter((id) => rest.has(id))).toEqual([]);
        break;
      }
      if (i > 0 && i < 14) expect(cast.filter((id) => recent.flat().includes(id))).toEqual([]);
      recent.unshift(cast);
    }
  });
  it('deals up to three of our own, one a round', () => {
    const from = buildPool({ cats: CATS, packs: ALL, home: false, custom: own });
    for (let i = 0; i < 50; i++) expect(draw(`own ${i}`, { from }).map((r) => r.cats.filter((c) => c.pack === 'custom').length)).toEqual([1, 1, 1]);
    const two = buildPool({ cats: CATS, packs: ALL, home: false, custom: own.slice(0, 2) });
    expect(draw('two', { from: two }).map((r) => r.cats.filter((c) => c.pack === 'custom').length).sort()).toEqual([0, 1, 1]);
  });
  it('fills a cast from one small pack, whatever was played before', () => {
    const from = buildPool({ cats: CATS, packs: ['words'], home: false, custom: own });
    const recent: string[][] = [];
    for (let i = 0; i < 12; i++) {
      const cast = ids(draw(`words ${i}`, { from, recent, letters: ['j', 'k', 'e'] }));
      expect(new Set(cast).size).toBe(18);
      recent.unshift(cast);
    }
  });
  it('puts a name in for {one}, even an odd one', () => {
    const from = buildPool({ cats: CATS, packs: ['us'], home: false, custom: [] });
    const texts = Array.from({ length: 40 }, (_, i) => drawCategories(from, { letters: ['b', 's', 't'], recent: [], members: ['$& Sam', 'Robin'] }, rng(i))).flat().flatMap((r) => r.cats.map((c) => c.text));
    expect(texts.some((x) => x.includes('{'))).toBe(false);
    expect(texts.some((x) => x.includes('$& Sam'))).toBe(true);
    expect(texts.some((x) => x.includes('Robin'))).toBe(true);
  });
  it('asks about a shared home only when Our place is on', () => {
    const home = new Set(CATS.us.filter((c) => c.tag === 'home').map((c) => c.id));
    expect(pool.some((c) => home.has(c.id))).toBe(false);
    expect(buildPool({ cats: CATS, packs: ALL, home: true, custom: [] }).filter((c) => home.has(c.id))).toHaveLength(home.size);
  });
});
