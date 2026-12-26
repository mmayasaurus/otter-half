import { RING_SCORE } from '@/kits/word-kit';
import { describe, expect, it } from 'vitest';
import { FIXTURE_COMMON, FIXTURE_DENIED, FIXTURE_OTHER } from './testing/fixtureWords';
import {
  fitsRing, generateRing, groupRings, orderSets, ringFromPack, ringFromWord, ringIndexAt, solveRing,
} from './ring';
import { RING_PACK } from './data/ringPack';
import { maskOf } from './ringCore';
import { RING_PACK_MIN, RING_RULES } from './tuning';
import { forgeRng } from './stream';
import { fixtureDictionary, smallDictionary } from './testing/fixture';
import type { RingPuzzle } from './types';

const dict = fixtureDictionary();
const every = [...new Set([...FIXTURE_COMMON, ...FIXTURE_OTHER, ...FIXTURE_DENIED])];
const ring = (text: string): RingPuzzle => ({ gen: 1, heart: text[0], petals: [...text.slice(1)] });

describe('solveRing', () => {
  it.each(['eainprt', 'abeklnt', 'ladhioy', 'tceipru'])('lists exactly the words that fit %s', (text) => {
    const puzzle = ring(text);
    const fits = every.filter((w) => fitsRing(puzzle, w) && !dict.isDenied(w));
    const found = solveRing(dict, puzzle);
    expect([...found.required, ...found.bonus].sort()).toEqual([...fits].sort());
    expect(found.required).toEqual(fits.filter((w) => dict.isCommon(w)).sort());
    expect(found.fullBlooms).toEqual(fits.filter((w) => new Set(w).size === 7).sort());
    expect(found.maxScore).toBe(found.required.reduce((n, w) => n + RING_SCORE(w, new Set(w).size === 7), 0));
  });
  it('offers no form of a denied word as a bonus or a full bloom', () => {
    const tiny = smallDictionary({ words: ['pained', 'painted', 'depaint', 'dint'], common: ['patted'], denied: ['paint'] });
    const found = solveRing(tiny, ring('adeintp'));
    expect(found).toMatchObject({ required: ['patted'], bonus: ['depaint', 'pained'], fullBlooms: ['depaint'] });
  });
  it('knows painter is a full bloom', () => {
    expect(solveRing(dict, ring('eainprt')).fullBlooms).toContain('painter');
  });
});

describe('fitsRing', () => {
  const puzzle = ring('eainprt');
  it.each([['pear', true], ['papa', false], ['pea', false], ['pears', false], ['repaint', true], ['PEAR', false], ['', false]])(
    '%s -> %s', (word, fits) => { expect(fitsRing(puzzle, word)).toBe(fits); });
});

describe('ringFromPack', () => {
  it('wraps in both directions', () => {
    const n = RING_PACK.length;
    expect(ringFromPack(n)).toEqual(ringFromPack(0));
    expect(ringFromPack(-1)).toEqual(ringFromPack(n - 1));
    expect(ringFromPack(0).petals).toHaveLength(6);
  });
});

describe('ringIndexAt', () => {
  const sets = new Set(RING_PACK.map(maskOf)).size;
  const walk = (seed: number, from: number, days: number) =>
    Array.from({ length: days }, (_, i) => ringIndexAt(seed, from + i));

  it('keeps the same seven letters more than a year apart, wherever the walk starts', () => {
    expect(sets).toBeGreaterThanOrEqual(RING_PACK_MIN);
    for (const seed of [0, 12345, 4000000000]) {
      for (const from of [-900, 0, 358, 5000]) {
        const last = new Map<number, number>();
        let closest = Infinity;
        walk(seed, from, 3 * sets).forEach((index, day) => {
          const letters = maskOf(RING_PACK[index]);
          closest = Math.min(closest, day - (last.get(letters) ?? -Infinity));
          last.set(letters, day);
        });
        expect(closest).toBe(sets);
      }
    }
  });
  it('reaches every ring, and changes the heart when a letter set returns', () => {
    const rounds = Math.max(...groupRings(RING_PACK).map((set) => set.rings.length));
    expect(new Set(walk(7, 0, rounds * sets)).size).toBe(RING_PACK.length);
    const [first, second] = [walk(7, 0, sets), walk(7, sets, sets)];
    const hearts = new Map(groupRings(RING_PACK).map((set) => [set.mask, set.rings.length]));
    expect(first.filter((index, day) => (second[day] === index) !== (hearts.get(maskOf(RING_PACK[index])) === 1))).toEqual([]);
  });
  it('keeps its order when a later pack loses a letter set', () => {
    const order = orderSets(groupRings(RING_PACK), 99).map((set) => set.mask);
    const gone = order[40];
    const later = RING_PACK.filter((r) => maskOf(r) !== gone);
    expect(orderSets(groupRings(later), 99).map((set) => set.mask)).toEqual(order.filter((mask) => mask !== gone));
  });
  it('gives two Rafts different walks and both phones the same one', () => {
    expect(walk(1, 0, 30)).toEqual(walk(1, 0, 30));
    expect(walk(1, 0, 30)).not.toEqual(walk(2, 0, 30));
    expect(() => ringIndexAt(1, 0.5)).toThrow(RangeError);
  });
});

describe('ringFromWord', () => {
  /** `count` made-up common words that hold every letter but the ones listed, so each heart's count is known. */
  const withHeartCounts = (letters: string, counts: Record<string, number>) => {
    const words = new Set<string>();
    for (const [heart, count] of Object.entries(counts)) {
      let made = 0;
      for (const a of 'aeiou') for (const b of letters) for (const c of letters) {
        const word = heart + a + b + c + heart;
        if (made >= count || !letters.includes(a) || word.length !== 5 || words.has(word)) continue;
        words.add(word);
        made++;
      }
    }
    return smallDictionary({ words: [], common: [...words] });
  };

  it('needs exactly seven different letters', () => {
    for (const word of ['otter', 'graphite', 'Holiday', 'not a word', '']) {
      expect(ringFromWord(dict, word)).toEqual({ ok: false, reason: 'need-seven-distinct' });
    }
  });
  it('says when too little or too much grows from the letters', () => {
    expect(ringFromWord(smallDictionary({ words: ['holiday'], common: ['holiday'] }), 'holiday'))
      .toEqual({ ok: false, reason: 'too-few-answers' });
    const jungle = withHeartCounts('aeinprt', { a: 145, e: 145, i: 145, n: 145, p: 145, r: 145, t: 145 });
    expect(ringFromWord(jungle, 'painter')).toEqual({ ok: false, reason: 'too-many-answers' });
  });
  it('picks the heart closest to thirty, more words first, then the earlier letter', () => {
    const made = ringFromWord(dict, 'painter');
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const counts = [...'aeinprt'].map((heart) => {
      const text = heart + [...'aeinprt'].filter((c) => c !== heart).join('');
      return { heart, n: solveRing(dict, ring(text)).required.length };
    }).filter(({ n }) => n >= RING_RULES.customRequired[0] && n <= RING_RULES.customRequired[1]);
    counts.sort((a, b) => Math.abs(a.n - 30) - Math.abs(b.n - 30) || b.n - a.n || (a.heart < b.heart ? -1 : 1));
    expect({ heart: made.puzzle.heart, n: made.requiredCount }).toEqual(counts[0]);
    expect(made.puzzle.petals).toEqual([...'aeinprt'].filter((c) => c !== made.puzzle.heart));
    const solved = solveRing(dict, made.puzzle);
    expect(made).toMatchObject({
      seedIsWord: true, bonusCount: solved.bonus.length, fullBloomCount: solved.fullBlooms.length,
    });
  });
  it('takes a name that is in no dictionary', () => {
    const made = ringFromWord(dict, 'petrina');
    expect(made.ok && made.seedIsWord).toBe(false);
    expect(made.ok && made.puzzle).toEqual((ringFromWord(dict, 'painter') as { puzzle: RingPuzzle }).puzzle);
  });
});

describe('generateRing', () => {
  it('always has a common full bloom, no s, no denied word and an easy heart', () => {
    for (let seed = 0; seed < 25; seed++) {
      const puzzle = generateRing(dict, forgeRng(seed));
      const letters = [puzzle.heart, ...puzzle.petals];
      expect(new Set(letters).size).toBe(7);
      expect(letters).not.toContain('s');
      expect('jqxz').not.toContain(puzzle.heart);
      expect(solveRing(dict, puzzle).fullBlooms.some((w) => dict.isCommon(w))).toBe(true);
      expect(FIXTURE_DENIED.some((w) => fitsRing(puzzle, w))).toBe(false);
    }
  }, 60_000);
  it('throws only when no answer has seven different letters', () => {
    expect(() => generateRing(smallDictionary({ words: [], common: ['otter'] }), forgeRng(1))).toThrow(/seven/);
  });
});
