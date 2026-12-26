import { describe, expect, it } from 'vitest';
import { readCarried } from './useCarried';

describe('readCarried', () => {
  const good = { day: '2026-12-26', answers: [{ id: 'tna-0001', pick: 2 }], known: 1 };
  it('reads what this version writes', () => expect(readCarried(JSON.stringify([good]))).toEqual([good]));
  it('leaves out noise and other shapes', () => {
    for (const text of [null, '', '{', 'null', '7', JSON.stringify(good)]) expect(readCarried(text)).toEqual([]);
    const odd = [null, { ...good, answers: [] }, { ...good, answers: [null] }, { ...good, answers: Array(7).fill(good.answers[0]) }, { ...good, day: 1 }];
    expect(readCarried(JSON.stringify([...odd, good]))).toEqual([good]);
  });
});
