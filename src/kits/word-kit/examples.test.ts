// The examples of README.md, run against the real dictionary.
import { describe, expect, it, vi } from 'vitest';
import {
  RING_SCORE, checkWord, isSolved, letterMask, positionsIn, revealLetters, scoreSealed, sealPhrase, sealWord, unsealWord,
} from './index';
import type { PrefixRange, Word } from './index';
import { loadTestDictionary } from './testing';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

const dict = loadTestDictionary('core');

describe('README examples', () => {
  const ring = { heart: 'n', petals: ['b', 'l', 'a', 'k', 'e', 't'] };
  const letters = ring.heart + ring.petals.join('');

  it('validates ring input', () => {
    const rules = { minLength: 4, mustInclude: ring.heart, allowedLetters: letters, seen: new Set(['bean']) };
    const result = checkWord(dict, 'Blanket', rules);
    expect(result).toMatchObject({ ok: true, word: 'blanket', tier: 'common' });
    if (result.ok) {
      const bloom = letterMask(result.word) === letterMask(letters);
      expect(RING_SCORE(result.word, bloom)).toBe(15);
    }
    expect(checkWord(dict, 'bean', rules)).toMatchObject({ reason: 'repeat' });
    expect(checkWord(dict, 'table', rules)).toMatchObject({ rule: 'mustInclude' });
  });

  it('collects ring answers by mask', () => {
    const full = letterMask(letters);
    const heartBit = letterMask(ring.heart);
    const required: Word[] = [];
    for (let sub = full; sub; sub = (sub - 1) & full)
      if (sub & heartBit) for (const w of dict.byMask(sub, 'familiar')) if (w.length >= 4) required.push(w);
    const slow = [4, 5, 6, 7, 8].flatMap((n) => dict.familiar(n)).filter((w) => w.includes('n') && [...w].every((ch) => letters.includes(ch)));
    expect(required.sort()).toEqual(slow.sort());
    expect(required).toContain('blanket');
  });

  it('searches a letter grid with dead prefixes pruned', () => {
    const cells = ['t', 'i', 'qu', 'e', 'd', 'a', 's', 't', 'o'];
    const near = (cell: number): number[] =>
      cells.map((_, i) => i).filter((i) => i !== cell && Math.abs((i % 3) - (cell % 3)) <= 1 && Math.abs(Math.floor(i / 3) - Math.floor(cell / 3)) <= 1);
    const found = new Set<Word>();
    let steps = 0;
    function walk(cell: number, range: PrefixRange, used: number, word: string): void {
      steps++;
      for (const ch of cells[cell]) range = dict.extend(range, ch);
      if (dict.isEmpty(range)) return;
      const next = word + cells[cell];
      if (range.depth >= 3 && dict.isComplete(range)) found.add(next);
      for (const to of near(cell)) if (!(used & (1 << to))) walk(to, range, used | (1 << to), next);
    }
    for (let c = 0; c < cells.length; c++) walk(c, dict.root, 1 << c, '');
    expect([...found]).toEqual(expect.arrayContaining(['tide', 'quid', 'toad', 'oat']));
    expect([...found].every((word) => dict.has(word))).toBe(true);
    expect(steps).toBeLessThan(2000);
  });

  it('plays a sealed word and develops a sealed note', () => {
    const word = sealWord('otter', 'round-1');
    expect(isSolved(scoreSealed(word, 'total'))).toBe(false);
    expect(isSolved(scoreSealed(word, 'otter'))).toBe(true);
    expect(unsealWord(word)).toBe('otter');
    const note = sealPhrase('Meet me at the cove, 7pm!', 'round-1');
    expect(note.shape).toBe('____ __ __ ___ ____, 7__!');
    expect(positionsIn(note, 'e')).toEqual([1, 2, 6, 13, 18]);
    expect(revealLetters(note, ['e', 't'])).toBe('_eet _e _t t_e ___e, 7__!');
  });
});
