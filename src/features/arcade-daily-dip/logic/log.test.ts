import { describe, expect, it } from 'vitest';
import { hasWaved, markSeenPatch, markWavedPatch, pruneLog, seenLevel } from './log';

const TODAY = '2026-12-25';

describe('seenLevel', () => {
  it('reads the log, and treats days the log no longer keeps as opened', () => {
    const log = { seen: { '2026-12-24': 'solo', '2026-12-23': 'pair' } } as const;
    expect(seenLevel(log, '2026-12-24', TODAY)).toBe('solo');
    expect(seenLevel(log, '2026-12-23', TODAY)).toBe('pair');
    expect(seenLevel(log, '2026-12-22', TODAY)).toBe('none');
    expect(seenLevel(undefined, '2026-12-11', TODAY)).toBe('none'); // 14 days: still kept
    expect(seenLevel(undefined, '2026-12-10', TODAY)).toBe('pair'); // 15 days
  });
});

describe('pruneLog', () => {
  it('keeps 14 days and nulls everything older or malformed', () => {
    const log = {
      seen: { '2026-12-25': 'pair', '2026-12-11': 'pair', '2026-12-10': 'solo', junk: 'pair' },
      waved: { '2026-11-01': true, '2026-12-20': true },
    } as const;
    expect(pruneLog(log, TODAY)).toEqual({ seen: { '2026-12-10': null, junk: null }, waved: { '2026-11-01': null } });
  });
  it('is empty when there is nothing to drop', () => {
    expect(pruneLog({ seen: { '2026-12-20': 'pair' } }, TODAY)).toEqual({});
    expect(pruneLog(undefined, TODAY)).toEqual({});
  });
});

describe('markSeenPatch', () => {
  it('raises none → solo → pair and never goes back', () => {
    expect(markSeenPatch(undefined, TODAY, 'solo', TODAY)).toEqual({ seen: { [TODAY]: 'solo' } });
    expect(markSeenPatch({ seen: { [TODAY]: 'solo' } }, TODAY, 'pair', TODAY)).toEqual({ seen: { [TODAY]: 'pair' } });
    expect(markSeenPatch({ seen: { [TODAY]: 'pair' } }, TODAY, 'solo', TODAY)).toBeUndefined();
    expect(markSeenPatch({ seen: { [TODAY]: 'pair' } }, TODAY, 'pair', TODAY)).toBeUndefined();
  });
  it('prunes in the same write', () => {
    expect(markSeenPatch({ seen: { '2026-12-01': 'pair' } }, TODAY, 'pair', TODAY))
      .toEqual({ seen: { '2026-12-01': null, [TODAY]: 'pair' } });
  });
  it('writes nothing for a day outside the log or a bad key', () => {
    expect(markSeenPatch(undefined, '2026-11-01', 'pair', TODAY)).toBeUndefined();
    expect(markSeenPatch(undefined, 'nope', 'pair', TODAY)).toBeUndefined();
  });
});

describe('waves', () => {
  it('is once per day', () => {
    const patch = markWavedPatch(undefined, TODAY, TODAY);
    expect(patch).toEqual({ waved: { [TODAY]: true } });
    expect(hasWaved({ waved: { [TODAY]: true } }, TODAY)).toBe(true);
    expect(markWavedPatch({ waved: { [TODAY]: true } }, TODAY, TODAY)).toBeUndefined();
  });
});
