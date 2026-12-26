import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { CHIPS, SELF_LINES } from './catalog';
import { ASK_MAX, MORE_MAX, WIN_MAX } from './constants';
import type { Win } from './types';
import {
  canEditWin, canReply, chunk, cleanAsk, cleanMore, cleanWinText, defaultCheer, excerpt, firstLine, firstQuestion, pickChips, replyPatch,
  selfLine, shelfWins, toggleAsk, trophyVariant, validWinText,
} from './wins';

const win = (over: Partial<Win> = {}): Win => ({ by: 'a', at: 10, day: '2027-01-15', text: 'Made the call', size: 'minnow', trophy: 0, ...over });

describe('curiosity chips', () => {
  it('is the same on both phones and after a reload', () => {
    expect(pickChips('w1', 3, rng)).toEqual(pickChips('w1', 3, rng));
  });
  it('always offers a feeling, a story and a third family that alternates', () => {
    for (let roll = 0; roll < 12; roll++) {
      const families = pickChips('w1', roll, rng).map((c) => c.family);
      expect(families).toEqual(['feel', 'story', roll % 2 === 0 ? 'next' : 'you']);
    }
  });
  it('changes with every reroll', () => {
    for (let roll = 0; roll < 12; roll++) {
      expect(pickChips('w9', roll + 1, rng).map((c) => c.id)).not.toEqual(pickChips('w9', roll, rng).map((c) => c.id));
    }
  });
  it('selects at most two, replacing the oldest', () => {
    expect(toggleAsk([], 'x')).toEqual(['x']);
    expect(toggleAsk(['x'], 'x')).toEqual([]);
    expect(toggleAsk(['x', 'y'], 'z')).toEqual(['y', 'z']);
  });
});

describe('text rules', () => {
  it('trims and caps', () => {
    expect(cleanWinText(`  ${'a'.repeat(400)} `)).toHaveLength(WIN_MAX);
    expect(cleanMore('b'.repeat(900))).toHaveLength(MORE_MAX);
    expect(cleanAsk(`  why\n so ${'c'.repeat(200)}`)).toHaveLength(ASK_MAX);
    expect(validWinText('   ')).toBe(false);
    expect(validWinText('a')).toBe(true);
    expect(validWinText('a'.repeat(WIN_MAX + 1))).toBe(false);
  });
  it('takes the first line', () => {
    expect(firstLine('\n  Hello there \nmore', 40)).toBe('Hello there');
    expect(firstLine('abcdefghij', 5)).toBe('abcd…');
    expect(firstLine('', 5)).toBe('');
    expect(excerpt('x'.repeat(60))).toHaveLength(24);
  });
  it('never cuts an emoji in half', () => {
    const family = '👩‍👩‍👧';
    expect(firstLine(`${'a'.repeat(22)}🎉🎉`, 24)).toBe(`${'a'.repeat(22)}…`);
    expect(cleanAsk(`${'a'.repeat(ASK_MAX - 1)}${family}`)).toBe('a'.repeat(ASK_MAX - 1));
    const long = cleanWinText(family.repeat(60));
    expect(long.length).toBeLessThanOrEqual(WIN_MAX);
    expect(long.length % family.length).toBe(0);
  });
});

describe('who may do what', () => {
  it('lets the sharer edit until there is a reply', () => {
    const reply = { by: 'b', at: 11, cheer: 'tail-drum' as const, asks: [] };
    expect(canEditWin(win(), 'a')).toBe(true);
    expect(canEditWin(win({ reply }), 'a')).toBe(false);
    expect(canEditWin(win(), 'b')).toBe(false);
    expect(canReply(win(), 'b')).toBe(true);
    expect(canReply(win(), 'a')).toBe(false);
    expect(canReply(win({ reply }), 'b')).toBe(false);
    expect(canReply(win({ deletedAt: 5 }), 'b')).toBe(false);
  });
  it('fixes the cheer after the first reply', () => {
    const first = replyPatch(undefined, 'b', 5, { cheer: 'tail-drum', asks: ['feel-1', 'feel-1', 'story-1', 'next-1'], ask: ' ', text: ' Yes ' });
    expect(first).toEqual({ by: 'b', at: 5, cheer: 'tail-drum', asks: ['feel-1', 'story-1'], text: 'Yes' });
    const later = replyPatch({ by: 'b', at: 5, cheer: 'tail-drum', asks: [] }, 'b', 9, { cheer: 'victory-lap', asks: ['you-1'], ask: 'How?' });
    expect(later).toEqual({ asks: ['you-1'], ask: 'How?' });
  });
  it('quotes the first question', () => {
    expect(firstQuestion({ asks: ['nope', 'feel-1'] })).toBe(CHIPS[0].text);
    expect(firstQuestion({ asks: [], ask: 'How so?' })).toBe('How so?');
    expect(firstQuestion({ asks: [] })).toBeUndefined();
  });
});

describe('shelf', () => {
  it('is newest first without removed wins, in rows of three', () => {
    const rows = [
      { id: 'a', data: win({ at: 1 }) }, { id: 'b', data: win({ at: 3 }) }, { id: 'c', data: win({ at: 2, deletedAt: 9 }) }, { id: 'd', data: win({ at: 4 }) },
    ];
    expect(shelfWins(rows).map((r) => r.id)).toEqual(['d', 'b', 'a']);
    expect(chunk([1, 2, 3, 4], 3)).toEqual([[1, 2, 3], [4]]);
  });
  it('picks a stable plinth and line', () => {
    expect(trophyVariant('w1', rng)).toBe(trophyVariant('w1', rng));
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      expect(trophyVariant(id, rng)).toBeGreaterThanOrEqual(0);
      expect(trophyVariant(id, rng)).toBeLessThanOrEqual(5);
      expect(SELF_LINES.whale).toContain(selfLine('whale', id, rng));
    }
    expect([defaultCheer('minnow'), defaultCheer('dolphin'), defaultCheer('whale')]).toEqual(['tail-drum', 'splash-dance', 'victory-lap']);
  });
});
