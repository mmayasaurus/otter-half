import { describe, expect, it } from 'vitest';
import { BANK_AFTER_MS } from '../config';
import type { PoolDoc, RunDoc, SetDoc } from './types';
import { bankable, boardRowState, historyOf, lobbyCards, nextBoard, openSets, roundIdOf, runIdOf, staleSets, type LobbyInput, type Row } from './views';

const ME = 'me';
const YOU = 'you';
const set = (over: Partial<SetDoc> = {}): SetDoc => ({
  v: 1, style: 'clash', board: 'pool', way: 'ghost', length: 3, name: 'Mossy Nook', createdBy: ME, createdAt: 100, status: 'open', ...over,
});
const run = (over: Partial<RunDoc> = {}): RunDoc => ({ round: 's.1', member: ME, way: 'ghost', startedAt: 0, endsAt: 1000, ...over });
const board = (winner: string) => ({ score: { [ME]: winner === ME ? 5 : 1, [YOU]: winner === YOU ? 5 : 1 }, raw: {}, count: {}, shared: 0, winner, best: {} });
const ctx = (over: object = {}) => ({ me: ME, partner: YOU, at: 500, ...over });

describe('boardRowState', () => {
  it('walks through the life of a board', () => {
    expect(boardRowState(set(), 1, ctx())).toMatchObject({ state: 'ready', ghost: false, bonus: false });
    expect(boardRowState(set(), 2, ctx()).state).toBe('locked');
    expect(boardRowState(set({ played: { [YOU]: { '1': 5 } } }), 1, ctx())).toMatchObject({ state: 'ready', ghost: true });
    expect(boardRowState(set(), 1, ctx({ run: run() }))).toMatchObject({ state: 'playing', overdue: false });
    expect(boardRowState(set(), 1, ctx({ run: run(), at: 1000 }))).toMatchObject({ state: 'playing', overdue: true });
    const sealed = set({ played: { [ME]: { '1': 5 } } });
    expect(boardRowState(sealed, 1, ctx()).state).toBe('sealed');
    expect(boardRowState(sealed, 2, ctx()).state).toBe('ready');
    expect(boardRowState(set({ played: { [ME]: { '1': 5 }, [YOU]: { '1': 6 } } }), 1, ctx()).state).toBe('revealed');
  });
  it('unlocks by my own play, never the partner’s', () => {
    expect(boardRowState(set({ played: { [YOU]: { '1': 5, '2': 6 } } }), 2, ctx())).toMatchObject({ state: 'locked', ghost: true });
  });
  it('marks what comes after a decided set as bonus', () => {
    const played = { [ME]: { '1': 1, '2': 2 }, [YOU]: { '1': 1, '2': 2 } };
    const decided = set({ played, boards: { '1': board(ME), '2': board(ME) } });
    expect(boardRowState(decided, 3, ctx())).toMatchObject({ state: 'ready', bonus: true });
    expect(boardRowState(decided, 2, ctx()).bonus).toBe(false);
  });
  it('works without a partner', () => {
    expect(boardRowState(set({ played: { [ME]: { '1': 5 } } }), 1, ctx({ partner: null })).state).toBe('sealed');
  });
});

describe('banking', () => {
  const mine = set({ played: { [ME]: { '1': 1000, '2': 2000 }, [YOU]: { '1': 1500 } } });
  it('offers boards that waited three days, and only those', () => {
    expect(bankable(mine, ME, YOU, 2000 + BANK_AFTER_MS - 1)).toEqual([]);
    expect(bankable(mine, ME, YOU, 2000 + BANK_AFTER_MS)).toEqual([2]);
    expect(bankable({ ...mine, status: 'banked' }, ME, YOU, 9e12)).toEqual([]);
  });
  it('knows what I play next', () => {
    expect(nextBoard(mine, ME)).toBe(3);
    expect(nextBoard(set({ length: 1, played: { [ME]: { '1': 1 } } }), ME)).toBeNull();
  });
});

describe('lobbyCards', () => {
  const input = (sets: Row<SetDoc>[], over: Partial<LobbyInput> = {}): LobbyInput => ({ me: ME, partner: YOU, sets, runs: new Map(), pool: null, at: 500, ...over });
  const row = (id: string, data: SetDoc): Row<SetDoc> => ({ id, data });
  const runs = (id: string, over: Partial<RunDoc>) => new Map([[runIdOf(roundIdOf(id, 1), ME), run(over)]]);

  it('says one useful thing per set', () => {
    const ghost = row('g', set({ played: { [YOU]: { '1': 5 } } }));
    expect(lobbyCards(input([ghost])).forYou).toMatchObject([{ kind: 'ghost', n: 1 }]);
    const waiting = row('w', set({ played: { [ME]: { '1': 5 } } }));
    expect(lobbyCards(input([waiting]))).toMatchObject({ forYou: [], sealed: [{ kind: 'sealed', n: 1, next: 2 }] });
    const single = row('x', set({ length: 1, played: { [ME]: { '1': 5 } } }));
    expect(lobbyCards(input([single])).sealed).toMatchObject([{ next: null }]);
    expect(lobbyCards(input([row('f', set())])).forYou).toMatchObject([{ kind: 'fresh', n: 1 }]);
    expect(lobbyCards(input([row('p', set())], { runs: runs('p', {}) })).forYou).toMatchObject([{ kind: 'playing', n: 1 }]);
  });
  it('shows a reveal until I have looked at it', () => {
    const both = row('r', set({ length: 1, status: 'done', played: { [ME]: { '1': 5 }, [YOU]: { '1': 6 } } }));
    expect(lobbyCards(input([both], { runs: runs('r', { submittedAt: 5 }) })).forYou).toMatchObject([{ kind: 'reveal', n: 1 }]);
    expect(lobbyCards(input([both], { runs: runs('r', { submittedAt: 5, seenAt: 9 }) })).forYou).toEqual([]);
    expect(lobbyCards(input([both])).forYou).toEqual([]); // tidied away long ago
  });
  it('puts the urgent first and leaves out banked sets and the unpaired', () => {
    const sets = [
      row('f', set({ createdAt: 1 })), row('g', set({ createdAt: 2, played: { [YOU]: { '1': 5 } } })),
      row('b', set({ status: 'banked', played: { [ME]: { '1': 5 } } })),
    ];
    expect(lobbyCards(input(sets)).forYou.map((c) => c.kind)).toEqual(['ghost', 'fresh']);
    expect(lobbyCards(input(sets, { partner: null }))).toEqual({ forYou: [], sealed: [] });
  });
  it('describes the open pool', () => {
    const pool: PoolDoc = { v: 1, board: 'pool', name: 'Amber Bowl', max: 120, createdBy: ME, createdAt: 5, status: 'open' };
    const found = [{ w: 'tide', by: YOU, at: 1, pts: 48 }];
    const dip = { pool: 'p', member: ME, spentMs: 110_000, done: false, calm: false, lastAt: 1 };
    expect(lobbyCards(input([], { pool: { row: { id: 'p', data: pool }, found, dip } })).forYou).toMatchObject([{ kind: 'coop', stars: 1, leftMs: 190_000, done: false }]);
    expect(lobbyCards(input([], { pool: { row: { id: 'p', data: { ...pool, status: 'closed' } }, found } })).forYou).toEqual([]);
  });
});

describe('history', () => {
  const done = (id: string, at: number): Row<SetDoc> => ({ id, data: set({ status: 'done', result: { winner: ME, wins: {}, points: {}, decidedAfter: 1, at } }) });
  it('lists the newest first and names the stale', () => {
    const sets = [done('a', 1), done('b', 3), done('c', 2), { id: 'open', data: set() }];
    const pools: Row<PoolDoc>[] = [{ id: 'p', data: { v: 1, board: 'pool', name: 'x', max: 9, createdBy: ME, createdAt: 0, status: 'closed', closedAt: 9 } }];
    expect(historyOf(sets, pools).map((h) => h.row.id)).toEqual(['p', 'b', 'c', 'a']);
    expect(staleSets(sets, 2)).toEqual(['a']);
    expect(openSets(sets)).toBe(1);
  });
});
