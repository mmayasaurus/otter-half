import { describe, expect, it } from 'vitest';
import type { ExpeditionMap } from '@/kits/rpg-engine';
import type { WaymarkDoc } from './types';
import { cleanText, isOpen, lengthOf, listOrder, reachedRow } from './waymarks';

const mark = (over: Partial<WaymarkDoc>): WaymarkDoc =>
  ({ v: 1, id: 'i', expeditionId: 'x', nodeId: 'n', row: 2, from: 'b', text: 'hi', stamp: null, onArrival: false, at: 1, ...over });

describe('cleanText', () => {
  it('flattens lines, drops what cannot be seen and keeps markup as text', () => {
    expect(cleanText('  one\n\ttwo  ')).toBe('one two');
    expect(cleanText('a\u202Eb\u0007c\u200Bd')).toBe('abcd');
    expect(cleanText('<b>hi</b>')).toBe('<b>hi</b>');
    expect(cleanText('\n \u200B ')).toBe('');
  });
  it('counts characters, not halves of an emoji', () => {
    const long = '🦦'.repeat(130);
    expect(lengthOf(cleanText(long))).toBe(120);
    expect(cleanText('👩‍🚀')).toBe('👩‍🚀');
  });
});

describe('a folded note', () => {
  const map: ExpeditionMap = { genV: 1, start: ['r0'], finale: 'r1', nodes: [
    { id: 'r0', row: 0, lane: 1, kind: 'scene', next: ['r1'] }, { id: 'r1', row: 1, lane: 1, kind: 'snarl', next: [] }] };
  it('opens when the row is reached, by standing on it or by opening a stop there', () => {
    const w = mark({ onArrival: true, row: 1 });
    expect(isOpen(w, 'a', reachedRow({ map, at: 'r0', openNodeId: null }))).toBe(false);
    expect(isOpen(w, 'a', reachedRow({ map, at: 'r0', openNodeId: 'r1' }))).toBe(true);
    expect(isOpen(w, 'a', reachedRow({ map, at: 'r1', openNodeId: null }))).toBe(true);
    expect(isOpen(w, 'b', -1)).toBe(true);
    expect(reachedRow({ map, at: null, openNodeId: null })).toBe(-1);
  });
  it('lists unread ones first, then by row', () => {
    const list = [mark({ id: '1', row: 1, readAt: 5 }), mark({ id: '2', row: 3 }), mark({ id: '3', row: 0, from: 'a' })];
    expect(listOrder(list, 'a').map((w) => w.id)).toEqual(['2', '3', '1']);
  });
});
