import { describe, expect, it } from 'vitest';
import { SETTLE_AFTER_MS, finishText, owedTo, settleDelay, soloShells } from './finish';
import { launchPath } from './launch';

describe('finishing', () => {
  it('lets the phone of the last piece go first', () => {
    expect([settleDelay(0, 0), settleDelay(1, 1)]).toEqual([0, 0]);
    expect([settleDelay(0, 1), settleDelay(1, 0)]).toEqual([SETTLE_AFTER_MS, SETTLE_AFTER_MS]);
  });

  it('pays a solo finish to the one who made it, never to a watcher', () => {
    expect([owedTo({}, [12, 0], 0), owedTo({}, [12, 0], 1)]).toEqual(['solo', undefined]);
    expect([owedTo({}, [0, 12], 0), owedTo({}, [0, 12], 1)]).toEqual([undefined, 'solo']);
    expect([owedTo({}, [7, 5], 0), owedTo({}, [7, 5], 1), owedTo({}, [0, 0], 0)]).toEqual([undefined, undefined, undefined]);
    const gift = { gift: { to: 1 as const, wrap: 'wave-line' as const, helper: false } };
    expect([owedTo(gift, [0, 12], 0), owedTo(gift, [0, 12], 1)]).toEqual(['gift', 'gift']);
    expect([12, 24, 48, 96].map(soloShells)).toEqual([5, 5, 10, 10]);
  });

  it('never says that a watcher finished it', () => {
    expect(finishText({ mine: true, pieces: 48, both: false })).toBe('finished a 48-piece mosaic');
    expect(finishText({ mine: true, pieces: 48, both: true })).toBe('finished a 48-piece mosaic together');
    expect(finishText({ mine: true, pieces: 24, both: false, surpriseFrom: 'Mara' })).toBe('finished a surprise mosaic from Mara');
    expect(finishText({ mine: false, pieces: 24, both: true })).toBe('saw the last piece of a 24-piece mosaic go in');
    expect(finishText({ mine: false, pieces: 24, both: false, surpriseFrom: 'Mara' })).toBe('saw the last piece of a surprise mosaic go in');
  });
});

describe('deep links', () => {
  it.each([
    ['blob=ab%2Fc', '/new?blob=ab%2Fc'], ['match=p1', '/p/p1'], ['mode=new', '/new'], ['mode=gift', '/new?gift=1'], ['mode=gallery', '/gallery'],
    ['daily=1', null], ['challenge=x', null], ['', null],
  ])('?%s', (query, path) => {
    expect(launchPath(new URLSearchParams(query))).toBe(path);
  });
});
