// The pending queue, buds and the secret of a made-for-you ring.
import { beforeAll, describe, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { sealWord } from '@/kits/word-kit';
import { ringFromWord } from '@/kits/word-puzzle-kit';
import { budLabel, budState, budsLeft, canLeaveBud, matchBud, readBud } from './buds';
import { ROBIN, SAM, find } from './fixtures';
import { probeLetters, secretShape } from './gift';
import { addPending, readPending, settlePending, stillWaiting } from './pending';
import { ringLetters } from './ring';

describe('pending words', () => {
  const tank = { ...find('tank', SAM), at: 30 };
  const talk = { ...find('talk', SAM), at: 10 };
  it('wait oldest first, once each, until they settle', () => {
    const list = addPending(addPending(addPending([], tank), talk), { ...tank, at: 99 });
    expect(list.map((p) => p.w)).toEqual(['talk', 'tank']);
    expect(settlePending(list, 'talk')).toEqual([tank]);
    expect(settlePending(list, 'other')).toEqual(list);
    expect(stillWaiting(list, new Set(['tank']))).toEqual([talk]);
  });
  it('survive whatever storage hands back', () => {
    expect(readPending(undefined)).toEqual([]);
    expect(readPending([tank, null, { w: 'x' }, talk, tank]).map((p) => p.w)).toEqual(['talk', 'tank']);
  });
});

describe('buds', () => {
  const bud = readBud({ id: 'b1', from: SAM, kind: 'bud', payload: { prefix: 'bl', length: 7, sealed: sealWord('blanket', 'salt') } });
  if (!bud) throw new Error('unreadable bud');
  it('show two letters and a length', () => {
    expect(budLabel(bud.payload)).toBe('BL · 7');
    expect(readBud({ id: 'x', from: SAM, kind: 'riddle', payload: {} })).toBeNull();
    expect(readBud({ id: 'x', from: SAM, kind: 'bud', payload: null })).toBeNull();
  });
  it('open for the partner, go back to the sender, or stay shut', () => {
    expect(budState(bud, [find('tank', ROBIN)], false)).toBe('open');
    expect(budState(bud, [find('blanket', ROBIN)], false)).toBe('opened');
    expect(budState(bud, [find('blanket', SAM)], true)).toBe('taken-back');
    expect(budState(bud, [], true)).toBe('unopened');
    expect(matchBud([bud], 'blanket')).toBe(bud);
    expect(matchBud([bud], 'netball')).toBeUndefined();
  });
  it('have limits', () => {
    expect([0, 3, 5, 9].map(budsLeft)).toEqual([5, 2, 0, 0]);
    expect(canLeaveBud('table', [bud], 1, new Set())).toBeNull();
    expect(canLeaveBud('blanket', [bud], 1, new Set())).toBe('already-bud');
    expect(canLeaveBud('table', [bud], 1, new Set(['table']))).toBe('found');
    expect(canLeaveBud('table', [bud], 5, new Set())).toBe('full');
  });
});

describe('the secret of a ring', () => {
  beforeAll(() => void loadTestDictionary('core'), 60_000); // reading the word list is slow on a busy machine
  it('needs seven different letters, dictionary word or not', () => {
    expect(secretShape(' Bridget ')).toEqual({ ok: true, word: 'bridget', distinct: 7 });
    expect(secretShape('holiday')).toMatchObject({ ok: true });
    expect(secretShape('')).toMatchObject({ ok: false, reason: 'empty' });
    expect(secretShape('robin')).toMatchObject({ ok: false, reason: 'few', distinct: 5 });
    expect(secretShape('blankets')).toMatchObject({ ok: false, reason: 'many', distinct: 8 });
    expect(secretShape('r2d2')).toMatchObject({ ok: false });
    expect(secretShape('blanketblanketblanket')).toMatchObject({ ok: false });
  });
  it('gives up its first two letters when asked', { timeout: 30_000 }, () => {
    const dict = loadTestDictionary('core');
    const made = ringFromWord(dict, 'bridget');
    if (!made.ok) throw new Error(made.reason);
    const sealed = sealWord('bridget', 'salt');
    const letters = ringLetters(made.puzzle);
    expect(probeLetters(sealed, letters, 0)).toBe('');
    expect(probeLetters(sealed, letters, 1)).toBe('b');
    expect(probeLetters(sealed, letters, 2)).toBe('br');
    expect(probeLetters(sealed, 'acfhjkm', 2)).toBe('');
  });
});
