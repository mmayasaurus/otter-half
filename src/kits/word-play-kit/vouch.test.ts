import { describe, expect, it } from 'vitest';
import type { LexiconEntry } from '@/kits/word-kit';
import { askState, decisionMessage, unseenDecisions } from './vouch';

const DAY = 86_400_000;
const NOW = 100 * DAY;
const entry = (word: string, over: Partial<LexiconEntry> = {}): LexiconEntry => ({
  word, status: 'asked', askedBy: 'me', askedIn: 'word-tidepool', askedAt: NOW - DAY, asks: 1, ...over,
});
const state = (word: string, entries: LexiconEntry[], hasPartner = true) => askState(word, { entries, meId: 'me', hasPartner, nowMs: NOW });

describe('askState', () => {
  it('is askable when the word has no history', () => expect(state('snorfle', [])).toEqual({ state: 'askable' }));
  it('needs a partner first', () => {
    expect(state('snorfle', [entry('snorfle')], false)).toEqual({ state: 'no-partner' });
  });
  it('knows whose ask is waiting', () => {
    expect(state('snorfle', [entry('snorfle')])).toEqual({ state: 'pending' });
    expect(state('snorfle', [entry('snorfle', { askedBy: 'you' })])).toEqual({ state: 'yours' });
  });
  it('sees a word that was vouched meanwhile', () => {
    expect(state('snorfle', [entry('snorfle', { status: 'vouched', decidedAt: NOW })])).toEqual({ state: 'vouched' });
  });
  it('waits a full seven days after a no', () => {
    const declined = (ago: number, decidedBy = 'you') => entry('snorfle', { status: 'declined', decidedBy, decidedAt: NOW - ago });
    expect(state('snorfle', [declined(6 * DAY)])).toEqual({ state: 'declined', days: 1, byMe: false });
    expect(state('snorfle', [declined(0)])).toEqual({ state: 'declined', days: 7, byMe: false });
    expect(state('snorfle', [declined(7 * DAY - 1)])).toEqual({ state: 'declined', days: 1, byMe: false });
    expect(state('snorfle', [declined(7 * DAY)])).toEqual({ state: 'askable' });
    expect(state('snorfle', [declined(DAY, 'me')])).toEqual({ state: 'declined', days: 6, byMe: true });
  });
  it('holds at five of my own undecided words', () => {
    const waiting = ['aa', 'bb', 'cc', 'dd'].map((w) => entry(w));
    const theirs = entry('ff', { askedBy: 'you' });
    expect(state('snorfle', [...waiting, theirs])).toEqual({ state: 'askable' });
    expect(state('snorfle', [...waiting, entry('ee')])).toEqual({ state: 'full' });
  });
});

describe('verdict news', () => {
  const yes = (word: string, at: number) => entry(word, { status: 'vouched', decidedBy: 'you', decidedAt: at });
  const no = (word: string, at: number) => entry(word, { status: 'declined', decidedBy: 'you', decidedAt: at });

  it('picks my decided words newer than the last one seen, oldest first', () => {
    const list = [yes('new', 30), entry('open'), no('mid', 20), yes('old', 10), { ...yes('hers', 40), askedBy: 'you' }];
    expect(unseenDecisions(list, 'me', 10).map((e) => e.word)).toEqual(['mid', 'new']);
    expect(unseenDecisions(list, 'me', 30)).toEqual([]);
  });
  it('says one line for one, several and mixed verdicts', () => {
    expect(decisionMessage([], 'Robin')).toBeNull();
    expect(decisionMessage([yes('snorfle', 1)], 'Robin')).toBe("Robin vouched for SNORFLE. It's a word on this Raft now.");
    expect(decisionMessage([no('snorfle', 1)], 'Robin')).toBe('Robin passed on SNORFLE this time.');
    expect(decisionMessage([yes('a', 1), yes('b', 2), yes('c', 3)], 'Robin')).toBe('Robin vouched for 3 of your words.');
    expect(decisionMessage([yes('a', 1), no('b', 2), yes('c', 3)], 'Robin')).toBe('Robin vouched for 2 of your words and passed on 1.');
    expect(decisionMessage([no('a', 1), no('b', 2)], 'Robin')).toBe('Robin passed on 2 of your words this time.');
  });
});
