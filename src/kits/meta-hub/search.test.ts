import { describe, expect, it } from 'vitest';
import { FEATURES, UNLISTED, hub, make } from './__fixtures__/manifests';
import { filterFeatures } from './filter';
import { normalize, searchFeatures, tokensOf, withinOneEdit } from './search';

const find = (q: string, all = FEATURES) => searchFeatures(all, q).map((h) => [h.m.id, h.score]);

describe('search', () => {
  it('normalises accents, case and punctuation', () => {
    expect(normalize('  Crème—Brûlée, "Ça va?" ')).toBe('creme brulee ca va');
    expect(tokensOf('a')).toEqual([]);
    expect(tokensOf('a b c d e f g h')).toHaveLength(6);
  });

  it('follows the score table', () => {
    expect(find('kelp')).toEqual([['word-fixture-ladder', 100]]); // title word
    expect(find('adder')).toEqual([['word-fixture-ladder', 70]]); // inside the title
    expect(find('groc')).toEqual([['us-lists', 60]]); // keyword
    expect(find('brainy')).toEqual([['word-fixture-ladder', 60]]); // tag
    expect(find('guess')).toEqual([['party-fixture-sketch', 40]]); // tagline
    expect(find('shallows')).toEqual([['word-fixture-ladder', 30]]); // shelf label
    expect(find('ladr')).toEqual([]); // two edits away
    expect(find('laddre')).toEqual([['word-fixture-ladder', 15]]); // neighbours swapped
    expect(find('splashes')).toEqual([['arcade-daily-dip', 10]]); // description
  });

  it('needs every word, and adds the scores', () => {
    expect(find('four row')).toEqual([['table-fixture-four', 200]]);
    expect(find('four groceries')).toEqual([]);
  });

  it('forgives one typo, but only in words of four letters or more', () => {
    expect(withinOneEdit('tide', 'tides')).toBe(true);
    expect(withinOneEdit('tide', 'tdie')).toBe(true);
    expect(withinOneEdit('tide', 'tied')).toBe(true);
    expect(withinOneEdit('tide', 'dite')).toBe(false);
    expect(withinOneEdit('tide', 'tidexy')).toBe(false);
    expect(find('dpi')).toEqual([]);
  });

  it('breaks ties by shared pins, then title', () => {
    const all = ['word-b', 'word-a', 'word-c'].map((id) => make(id, { title: `Reef ${id.slice(-1)}` }));
    expect(searchFeatures(all, 'reef', ['word-c']).map((h) => h.m.id)).toEqual(['word-c', 'word-a', 'word-b']);
    expect(filterFeatures(all, { query: 'reef' }, ['word-c'])[0].id).toBe('word-c');
  });

  it('finds unlisted features by exact title only, hidden ones never', () => {
    const all = [hub(UNLISTED), make('word-h', { title: 'Hidden Reef', status: 'hidden' })];
    expect(find('raft', all)).toEqual([]);
    expect(find('raft tides', all)).toHaveLength(1);
    expect(find('hidden reef', all)).toEqual([]);
    expect(find('', all)).toEqual([]);
  });
});
