import { describe, expect, it } from 'vitest';
import { FEATURES, UNLISTED, hub, make } from './__fixtures__/manifests';
import { filterFeatures, groupByShelf, offeredChips } from './filter';
import type { FeatureFilter } from './types';
import { readQuery, writeQuery } from './url';

const ids = (f: FeatureFilter) => filterFeatures(FEATURES, f).map((x) => x.id);

describe('filterFeatures', () => {
  it('applies each chip', () => {
    expect(ids({ chips: ['live'] })).toEqual(['us-lists', 'word-fixture-ladder', 'table-fixture-four', 'party-fixture-sketch']);
    expect(ids({ chips: ['turns'] })).toEqual(['us-tide-question', 'arcade-daily-dip', 'word-fixture-ladder', 'table-fixture-four', 'rpg-fixture-voyage']);
    expect(ids({ chips: ['solo'] })).toEqual(['us-lists', 'pet-calm', 'arcade-daily-dip', 'word-fixture-ladder', 'table-fixture-four']);
    expect(ids({ chips: ['room'] })).toEqual(['table-fixture-four', 'party-fixture-sketch']);
    expect(ids({ chips: ['sea'] })).not.toContain('party-fixture-sketch');
    expect(filterFeatures([make('word-a', { minutes: [6, 9] }), make('word-b')], { chips: ['quick'] }).map((f) => f.id)).toEqual(['word-b']);
  });

  it('combines everything with AND', () => {
    expect(ids({ chips: ['turns', 'room'] })).toEqual(['table-fixture-four']);
    expect(ids({ pillar: 'play', shelf: 'word' })).toEqual(['word-fixture-ladder']);
    expect(ids({ pillar: 'play', model: 'coop' })).toEqual(['word-fixture-ladder']);
    expect(ids({ maxMinutes: 2, pillar: 'play' })).toEqual(['arcade-daily-dip']);
    expect(ids({ query: 'four', chips: ['turns'] })).toEqual(['table-fixture-four']);
  });
});

describe('offeredChips', () => {
  const many = Array.from({ length: 6 }, (_, i) => make(`word-${i}`, { models: ['async-turns'] }));
  it('always offers the five on the Compass, and only useful ones on a pillar page', () => {
    expect(offeredChips([], undefined, [], true)).toEqual(['live', 'turns', 'solo', 'room', 'quick']);
    expect(offeredChips(many, 'play', [], true)).toEqual(['turns', 'solo', 'quick']);
    expect(offeredChips(many.slice(1), 'play', [], true)).toEqual([]);
  });
  it('adds "Works at sea" offline or when it is already on, and never hides an active chip', () => {
    expect(offeredChips([], undefined, [], false)).toContain('sea');
    expect(offeredChips(many, 'play', ['sea', 'live'], true)).toEqual(['live', 'turns', 'solo', 'quick', 'sea']);
  });
});

it('groups by shelf in catalog order, shared pins first, then mine, then A to Z', () => {
  const list = ['word-c', 'word-a', 'word-b', 'arcade-z', 'word-d'].map((id) => make(id));
  const groups = groupByShelf(list, ['word-d'], ['word-c', 'word-d']);
  expect(groups.map((g) => g.shelf)).toEqual(['word', 'arcade']);
  expect(groups[0].items.map((f) => f.id)).toEqual(['word-d', 'word-c', 'word-a', 'word-b']);
  expect(groupByShelf([hub(UNLISTED)], [], [])).toHaveLength(1);
});

describe('the query string', () => {
  it('writes chips in canonical order and reads them back', () => {
    const text = writeQuery({ chips: ['quick', 'live'], q: ' tide & me ' });
    expect(text).toBe('?f=live,quick&q=tide%20%26%20me');
    expect(readQuery(text)).toEqual({ chips: ['live', 'quick'], q: 'tide & me', sheet: null, invite: null });
  });
  it('drops unknown chips and empty values', () => {
    expect(readQuery('?f=bogus,turns,,turns&sheet=')).toEqual({ chips: ['turns'], q: '', sheet: null, invite: null });
    expect(writeQuery({ chips: [], q: '  ', invite: 'x' })).toBe('');
  });
  it('carries a sheet with its invite, and understands ?minutes=5', () => {
    expect(readQuery('?sheet=us-lists&invite=a.us-lists')).toMatchObject({ sheet: 'us-lists', invite: 'a.us-lists' });
    expect(readQuery('?minutes=5').chips).toEqual(['quick']);
    expect(readQuery('?minutes=20').chips).toEqual([]);
  });
});
