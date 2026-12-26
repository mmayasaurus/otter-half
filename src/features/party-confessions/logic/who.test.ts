import { describe, expect, it } from 'vitest';
import { nameOfPick, normalizeWho, tileOf, toStored } from './who';

const SEATS: [string, string] = ['ada', 'bo'];

describe('who a tile means', () => {
  it('stores member ids, and a placeholder before the partner has joined', () => {
    expect(toStored('me', 'ada', 'bo')).toBe('ada');
    expect(toStored('you', 'ada', 'bo')).toBe('bo');
    expect(toStored('you', 'ada', null)).toBe('@partner');
    expect(toStored('both', 'ada', null)).toBe('both');
    expect(toStored('neither', 'ada', 'bo')).toBe('neither');
  });
  it('finds the tile again', () => {
    expect((['me', 'you', 'both', 'neither'] as const).map((t) => tileOf(toStored(t, 'bo', 'ada'), 'bo'))).toEqual(['me', 'you', 'both', 'neither']);
    expect(tileOf('@partner', 'ada')).toBe('you');
  });
  it('normalises from either seat', () => {
    for (const author of SEATS) {
      const other = author === 'ada' ? 'bo' : 'ada';
      expect(normalizeWho(author, author, SEATS)).toBe(author);
      expect(normalizeWho(other, author, SEATS)).toBe(other);
      expect(normalizeWho('both', author, SEATS)).toBe('both');
      expect(normalizeWho('neither', author, SEATS)).toBe('neither');
      expect(normalizeWho('@partner', author, SEATS)).toBe(other);
      expect(normalizeWho('someone-gone', author, SEATS)).toBe(other);
    }
  });
  it('names picks the same way on both phones', () => {
    const people = [{ id: 'ada', name: 'Ada' }, { id: 'bo', name: 'Bo' }];
    expect(['ada', 'bo', 'both', 'neither', 'x'].map((w) => nameOfPick(w, people))).toEqual(['Ada', 'Bo', 'Both', 'Neither', 'An otter']);
  });
});
