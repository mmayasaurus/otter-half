import { describe, expect, it } from 'vitest';
import { DAY_MS } from '../config';
import { A, B, HOUR, row } from './fixtures';
import { quietCard, staleAnswers } from './quiet';
import type { QuietAnswer, QuietInput } from './quiet';

const NOW = Date.UTC(2026, 11, 20, 9);
const TODAY = '2026-12-20';
const rested = (days: number, over = {}): ReturnType<typeof row> => row({ quiet: true, lastCommitAt: NOW - days * DAY_MS, ...over });
const kept = (n: number, choice: QuietAnswer['choice'] = 'keep'): QuietAnswer => ({ n, choice, at: NOW - DAY_MS });
const ask = (over: Partial<QuietInput>): ReturnType<typeof quietCard> =>
  quietCard({ rows: [], me: A, now: NOW, today: TODAY, enabled: true, mine: { quiet: {} }, theirs: null, ...over });

describe('still fancy this one?', () => {
  it('asks at 14 days, not an hour before', () => {
    expect(ask({ rows: [row({ quiet: true, lastCommitAt: NOW - 14 * DAY_MS + HOUR })] })).toBeNull();
    const r = rested(14);
    expect(ask({ rows: [r] })).toEqual({ kind: 'ask', row: r, partnerKeeps: false });
  });

  it('respects core: a match just kept or brought back is not quiet', () => {
    expect(ask({ rows: [rested(30, { quiet: false })] })).toBeNull();
  });

  it('never asks about shelved or finished matches', () => {
    expect(ask({ rows: [rested(20, { status: 'shelved' }), rested(20, { status: 'over' })] })).toBeNull();
  });

  it('asks about the oldest first, ties by id', () => {
    const [x, y, z] = [rested(16, { matchId: 'c' }), rested(20, { matchId: 'b' }), rested(20, { matchId: 'a' })];
    expect(ask({ rows: [x!, y!, z!] })?.row.matchId).toBe('a');
  });

  it('one answered card a day', () => {
    const rows = [rested(20, { matchId: 'a' }), rested(16, { matchId: 'b' })];
    const quiet = { a: kept(4) };
    expect(ask({ rows, mine: { quiet, quietDay: TODAY } })).toBeNull();
    expect(ask({ rows, mine: { quiet, quietDay: '2026-12-19' } })?.row.matchId).toBe('b');
  });

  it('an answered spell stays answered; a new move and new quiet asks again', () => {
    const quiet = { a: kept(4) };
    expect(ask({ rows: [rested(90, { matchId: 'a', commitNo: 4 })], mine: { quiet } })).toBeNull();
    expect(ask({ rows: [rested(15, { matchId: 'a', commitNo: 5 })], mine: { quiet } })?.kind).toBe('ask');
  });

  it('says when my partner would keep it, for this spell only', () => {
    const rows = [rested(20, { matchId: 'a' })];
    expect(ask({ rows, theirs: { quiet: { a: kept(4) } } })).toMatchObject({ partnerKeeps: true });
    expect(ask({ rows, theirs: { quiet: { a: kept(3) } } })).toMatchObject({ partnerKeeps: false });
    expect(ask({ rows, theirs: { quiet: { a: kept(4, 'draw') } } })).toMatchObject({ partnerKeeps: false });
  });

  it('an offered draw beats the daily limit and my earlier answer', () => {
    const offered = rested(20, { matchId: 'a', ask: { kind: 'draw', by: B } });
    const mine = { quiet: { a: kept(4) }, quietDay: TODAY };
    expect(ask({ rows: [offered], mine })).toEqual({ kind: 'draw-offered', row: offered });
    // my own offer, or one in a lively match, is no card
    expect(ask({ rows: [rested(20, { matchId: 'a', ask: { kind: 'draw', by: A } })], mine })).toBeNull();
    expect(ask({ rows: [row({ lastCommitAt: NOW - HOUR, ask: { kind: 'draw', by: B } })] })).toBeNull();
  });

  it('switched off means off, for offers too', () => {
    expect(ask({ rows: [rested(20), rested(20, { ask: { kind: 'draw', by: B } })], enabled: false })).toBeNull();
  });

  it('forgets answers about matches that ended, 20 at a time', () => {
    const quiet = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`old${i}`, kept(1)]));
    const stale = staleAnswers({ open: kept(4), shelf: kept(2), done: kept(3), ...quiet }, [
      row({ matchId: 'open' }), row({ matchId: 'shelf', status: 'shelved' }), row({ matchId: 'done', status: 'over' }),
    ]);
    expect(stale).toHaveLength(20);
    expect(stale[0]).toBe('done');
    expect(stale).not.toContain('open');
    expect(stale).not.toContain('shelf');
  });
});
