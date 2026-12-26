import { describe, expect, it } from 'vitest';
import { A, B, T0, row, summary } from './fixtures';
import { bucketMatches, bucketOf, toRow, toRows, waitingByGame, waitingCount } from './matches';

describe('rows', () => {
  it('maps every status', () => {
    expect(toRow(summary()).status).toBe('active');
    expect(toRow(summary({ shelvedBy: B })).status).toBe('shelved');
    expect(toRow(summary({ status: 'finished' }))).toMatchObject({ status: 'over', waitingOn: [] });
    expect(toRow(summary({ status: 'called-off', shelvedBy: A })).status).toBe('over');
  });

  it('writes the summary: score, move, or just started', () => {
    expect(toRow(summary({ scores: [3, 2] })).summary).toBe('3 – 2');
    expect(toRow(summary({ commitNo: 12 })).summary).toBe('Move 12');
    expect(toRow(summary({ commitNo: 0 })).summary).toBe('Just started');
  });

  it('copies the rest', () => {
    const r = toRow(summary({ quiet: true, stake: 'tea', rulesName: 'Ours', presetId: 'quick', tags: { night: 'n1' }, ask: { kind: 'draw', by: B } }));
    expect(r).toMatchObject({ quiet: true, stake: 'tea', rulesName: 'Ours', presetId: 'quick', tags: { night: 'n1' }, ask: { kind: 'draw', by: B }, lastCommitAt: T0 + 3_600_000 });
  });

  it('drops matches of games that are not on the shelf', () => {
    expect(toRows([summary(), summary({ matchId: 'm2', game: 'table-go' })], new Set(['table-go'])).map((r) => r.matchId)).toEqual(['m2']);
  });
});

describe('buckets', () => {
  it('puts a match where the next move is', () => {
    expect(bucketOf(row({ waitingOn: [A] }), A)).toBe('mine');
    expect(bucketOf(row({ waitingOn: [A] }), B)).toBe('theirs');
    expect(bucketOf(row({ waitingOn: [A, B] }), A)).toBe('mine');
    expect(bucketOf(row({ waitingOn: [A, B] }), B)).toBe('mine');
    expect(bucketOf(row({ mode: 'team', waitingOn: [B] }), A)).toBe('theirs');
  });

  it('a request from my partner is mine to answer, whoever is to move', () => {
    const asked = row({ waitingOn: [B], ask: { kind: 'takeback', by: B } });
    expect(bucketOf(asked, A)).toBe('mine');
    expect(bucketOf(asked, B)).toBe('mine'); // to move
    expect(bucketOf(row({ waitingOn: [B], ask: { kind: 'draw', by: A } }), A)).toBe('theirs');
  });

  it('the shelf wins over everything, and what is over is nowhere', () => {
    expect(bucketOf(row({ status: 'shelved', waitingOn: [A], ask: { kind: 'draw', by: B } }), A)).toBe('shelf');
    expect(bucketOf(row({ status: 'over', waitingOn: [] }), A)).toBeNull();
  });

  it('orders by the latest hello, ties by id, and counts', () => {
    const rows = [
      row({ matchId: 'm1', lastCommitAt: 10 }), row({ matchId: 'm3', lastCommitAt: 20 }), row({ matchId: 'm2', lastCommitAt: 20, game: 'table-go' }),
      row({ matchId: 'm4', status: 'shelved' }), row({ matchId: 'm5', waitingOn: [B] }),
    ];
    const buckets = bucketMatches(rows, A);
    expect(buckets.mine.map((r) => r.matchId)).toEqual(['m3', 'm2', 'm1']);
    expect(buckets.shelf.map((r) => r.matchId)).toEqual(['m4']);
    expect(buckets.theirs.map((r) => r.matchId)).toEqual(['m5']);
    expect(waitingCount(rows, A)).toBe(3);
    expect(waitingByGame(rows, A)).toEqual({ 'table-reversi': 2, 'table-go': 1 });
  });
});
