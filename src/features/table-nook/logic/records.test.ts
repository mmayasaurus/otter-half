import { describe, expect, it } from 'vitest';
import { headToHead } from '@/kits/table-core-kit';
import type { ResultRecord } from '@/kits/table-core-kit';
import { A, B, CATALOG, NAMES, PAIR, T0, drawn, result, wonBy } from './fixtures';
import { allRecords, gameRecord, outcomeLine, overall, recordRows, starterOf, winnerOf } from './records';

const FOUR = 'table-four-in-a-row';
const TEAM = { mode: 'team', seats: [A, 'tide'] } as const;
const team = (winner: 0 | 1): ResultRecord => result({ ...TEAM, seats: [...TEAM.seats], outcome: { kind: 'win', winner, reason: 'line' } });
const together = (score?: number): ResultRecord => result({ outcome: { kind: 'together', reason: 'duet', tier: 2, ...(score === undefined ? {} : { score }) } });

describe('one game', () => {
  it('counts wins and draws; a match that was too short counts nowhere', () => {
    const g = gameRecord([wonBy(A), wonBy(B), wonBy(A), drawn(), wonBy(B, { rewarded: false })], FOUR, PAIR);
    expect(g).toMatchObject({ played: 4, wins: { [A]: 2, [B]: 1 }, draws: 1 });
    expect(g.form).toEqual(['draw', A, B, A]);
  });

  it('keeps head starts, team games and shared results apart', () => {
    const g = gameRecord([wonBy(A), wonBy(B, { headStart: { forSeat: 1, optionId: 'x' } }), team(0), team(1), together(40)], FOUR, PAIR);
    expect(g).toMatchObject({
      played: 1, wins: { [A]: 1, [B]: 0 }, headStart: { played: 1, wins: { [A]: 0, [B]: 1 }, draws: 0 }, team: { played: 2, won: 1 }, together: 1,
    });
    expect(g.form).toEqual([A]);
  });

  it('knows who started, and leaves real-time games out of that', () => {
    const g = gameRecord(
      [wonBy(A), wonBy(A), wonBy(B), drawn(), wonBy(B, { firstSeat: 1 }), wonBy(A, { firstSeat: 1 }), wonBy(A, { live: true })], FOUR, PAIR,
    );
    expect(g.byStarter[A]).toEqual({ played: 4, starter: 2, other: 1, draws: 1 });
    expect(g.byStarter[B]).toEqual({ played: 2, starter: 1, other: 1, draws: 0 });
    expect(g.played).toBe(7);
  });

  it('a called match counts like any other', () => {
    expect(gameRecord([wonBy(B, { called: true })], FOUR, PAIR).wins[B]).toBe(1);
  });

  it('keeps the newest ten for the form, whatever order the results come in', () => {
    const list = Array.from({ length: 14 }, (_, i) => wonBy(i < 12 ? A : B));
    const g = gameRecord([...list].reverse(), FOUR, PAIR);
    expect(g.form).toHaveLength(10);
    expect(g.form.slice(0, 3)).toEqual([B, B, A]);
    const tie = [wonBy(A, { matchId: 'x1', finishedAt: T0 }), wonBy(B, { matchId: 'x2', finishedAt: T0 })];
    expect(gameRecord(tie, FOUR, PAIR).form).toEqual(gameRecord([...tie].reverse(), FOUR, PAIR).form);
  });

  it('ignores people who are not in the Raft', () => {
    expect(gameRecord([result({ seats: [A, 'stranger'] })], FOUR, PAIR).played).toBe(0);
  });

  it('agrees with core on the same results', () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      [wonBy(A, { firstSeat: i % 2 ? 1 : 0 }), wonBy(B), drawn(), together(), wonBy(B, { headStart: { forSeat: 0, optionId: 'x' } }), wonBy(A, { rewarded: false }), team(0)][(i * 5) % 7]!);
    const core = headToHead(many, [A, B]);
    const hub = gameRecord(many, FOUR, PAIR);
    expect({ played: hub.played, wins: hub.wins, draws: hub.draws, form: hub.form, headStart: hub.headStart }).toEqual(
      { played: core.played, wins: core.wins, draws: core.draws, form: core.form, headStart: core.headStart },
    );
    const starts = Object.values(hub.byStarter);
    expect([starts.reduce((n, s) => n + s.starter, 0), starts.reduce((n, s) => n + s.other, 0)]).toEqual(core.byFirstSeat);
  });
});

describe('all games', () => {
  it('adds up everything, also games that left the shelf', () => {
    const all = overall([wonBy(A), wonBy(B, { game: 'table-gone' }), drawn({ game: 'table-go' }), team(0), team(1)], PAIR);
    expect(all).toEqual({ played: 3, wins: { [A]: 1, [B]: 1 }, draws: 1, team: { played: 2, won: 1 } });
  });

  it('lists installed games, most played first, then in catalog order', () => {
    const shelf = CATALOG.filter((e) => e.id !== 'table-chess');
    const rows = recordRows(
      [wonBy(A, { game: 'table-go' }), wonBy(A, { game: 'table-reversi' }), wonBy(A, { game: 'table-yacht' }), drawn({ game: 'table-yacht' }), wonBy(A, { game: 'table-chess' }),
        wonBy(A, { game: 'table-hex', rewarded: false })],
      shelf, PAIR,
    );
    expect(rows.map((g) => g.game)).toEqual(['table-yacht', 'table-reversi', 'table-go']);
  });

  it('folds 5,000 results quickly', () => {
    const many = Array.from({ length: 5000 }, (_, i) => wonBy(i % 3 ? A : B, { game: CATALOG[i % CATALOG.length]!.id, matchId: `p${i}`, finishedAt: T0 + ((i * 7919) % 5000) }));
    allRecords(many, PAIR);
    const from = performance.now();
    expect(overall(many, PAIR).played).toBe(5000);
    expect(performance.now() - from).toBeLessThan(200); // a few ms on a quiet machine; this one never is
  });
});

describe('lines', () => {
  it('says how it ended, with names on both phones', () => {
    expect(outcomeLine(wonBy(B, { scores: [3, 4] }), NAMES)).toBe('Robin took it, 4–3');
    expect(outcomeLine(wonBy(A), NAMES)).toBe('Sam took it');
    expect(outcomeLine(drawn(), NAMES)).toBe('Drawn');
    expect(outcomeLine(together(), NAMES)).toBe('Together');
    expect(outcomeLine(together(212), NAMES)).toBe('Together, 212');
    expect(outcomeLine(wonBy(A, { called: true, scores: [1, 0] }), NAMES)).toBe('Robin called it');
    expect(outcomeLine(team(0), NAMES)).toBe('You two beat the Tide');
    expect(outcomeLine(team(1), NAMES)).toBe('The Tide took this one');
  });

  it('reads winner and starter off the seats', () => {
    expect(winnerOf(team(1))).toBe('tide');
    expect(winnerOf(drawn())).toBe('draw');
    expect(starterOf(wonBy(A, { firstSeat: 1 }))).toBe(B);
  });
});
