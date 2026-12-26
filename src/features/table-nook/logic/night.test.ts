import { describe, expect, it } from 'vitest';
import { A, B, NAMES, PAIR, T0, drawn, result, row, wonBy } from './fixtures';
import { duplicates, nightScore, openNight, slotState } from './night';
import type { SlotState } from './night';

const N = 'n1';
const slot = { game: 'table-four-in-a-row' };
const tags = { night: N };
const state = (rows: Parameters<typeof slotState>[2], results: Parameters<typeof slotState>[3]): SlotState => slotState(N, slot, rows, results, NAMES);
const done = (winner: string): SlotState => ({ kind: 'done', matchId: winner, winner, line: '', finishedAt: T0 });

describe('a slot', () => {
  it('is open until a tagged match of its game starts', () => {
    expect(state([row({ game: slot.game })], [wonBy(A)])).toEqual({ kind: 'open' });
    expect(state([row({ tags })], [wonBy(A, { game: 'table-go', tags })])).toEqual({ kind: 'open' });
  });

  it('is being played, on the table or on the shelf; the earliest match counts', () => {
    const rows = [row({ game: slot.game, tags, matchId: 'm2' }), row({ game: slot.game, tags, matchId: 'm1', status: 'shelved', waitingOn: [B] })];
    expect(state(rows, [])).toEqual({ kind: 'playing', matchId: 'm1', waitingOn: [B], shelved: true });
    expect(state([row({ game: slot.game, tags, status: 'over' })], [])).toEqual({ kind: 'open' });
  });

  it('is done with the earliest full game', () => {
    const first = wonBy(B, { tags, scores: [3, 4] });
    expect(state([], [wonBy(A, { tags }), first].reverse())).toMatchObject({ kind: 'done' });
    expect(state([row({ game: slot.game, tags })], [first])).toMatchObject({ kind: 'done', winner: B, line: 'Robin took it, 4–3', matchId: first.matchId });
    const early = wonBy(A, { tags, finishedAt: T0 - 5 });
    expect(state([], [first, early])).toMatchObject({ matchId: early.matchId });
  });

  it('a short or team game leaves it open; a shared result fills it as a draw', () => {
    expect(state([], [wonBy(A, { tags, rewarded: false }), result({ tags, mode: 'team', seats: [A, 'tide'] })])).toEqual({ kind: 'open' });
    expect(state([], [drawn({ tags })])).toMatchObject({ winner: 'draw' });
    expect(state([], [result({ tags, outcome: { kind: 'together', reason: 'duet', tier: 1 } })])).toMatchObject({ winner: 'draw', line: 'Together' });
  });
});

describe('the evening', () => {
  it.each([
    [[A, A, B], { [A]: 2, [B]: 1 }, 0, A],
    [[B, B, B], { [A]: 0, [B]: 3 }, 0, B],
    [[A, 'draw', B], { [A]: 1, [B]: 1 }, 1, 'tie'],
    [['draw', 'draw', 'draw'], { [A]: 0, [B]: 0 }, 3, 'tie'],
    [['draw', A, 'draw'], { [A]: 1, [B]: 0 }, 2, A],
  ])('%j', (winners, wins, draws, winner) => {
    expect(nightScore(winners.map(done), PAIR)).toEqual({ wins, draws, played: 3, winner });
  });

  it('has no winner before the third game', () => {
    expect(nightScore([done(A), done(A), { kind: 'open' }], PAIR)).toMatchObject({ played: 2, winner: null });
  });

  const night = (id: string, status: 'draft' | 'proposed' | 'done' | 'called-off', by = A) => ({ id, data: { status, by } });

  it('is the oldest one still open', () => {
    expect(openNight([night('3', 'draft'), night('2', 'proposed'), night('1', 'done')])?.id).toBe('2');
    expect(openNight([night('1', 'called-off')])).toBeNull();
  });

  it('puts away my own extra draft, unless something started in it', () => {
    const docs = [night('1', 'draft', B), night('2', 'draft', A), night('3', 'proposed', A), night('4', 'draft', A)];
    expect(duplicates(docs, A, (id) => id === '4').map((d) => d.id)).toEqual(['2']);
    expect(duplicates(docs, B, () => false)).toEqual([]);
  });
});
