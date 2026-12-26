// The totals the two of you share (spec 5.3, 7.4): one guarded batch per round or set, whichever phone comes first.
import type { BatchOp, Json } from '@/core/sdk';
import { COUNTED, RAFT, ROUNDS, TALES, TALLIES } from '../config';
import { author, caught, guessedTales } from './tails';
import type { TailsMatch } from './tails';
import type { FactsConfig, FactsSummary, MemberId, MemberTally, RaftTally, RoundRecord, TaleBook } from './types';

export const NO_RAFT: RaftTally = { rounds: 0, facts: 0, together: 0, bestTogether: 0, draws: 0, sets: 0, tales: 0, setDraws: 0 };
export const NO_MEMBER: MemberTally = { pts: 0, truths: 0, landed: 0, roundsWon: 0, fins: 0, caught: 0, setsWon: 0 };
export const memberTallyId = (m: MemberId): string => `m.${m}`;

const inc = (id: string, field: string, by: number): BatchOp[] => (by > 0 ? [{ op: 'inc', coll: TALLIES, id, field, by }] : []);
const guard = (id: string, by: MemberId, at: number): BatchOp => ({ op: 'set', coll: COUNTED, id, data: { at, by }, opts: { ifRev: 0 } });
const json = (x: unknown): Json => x as Json;

export function roundRecord(summary: FactsSummary, config: FactsConfig, at: number): RoundRecord {
  return {
    at, seats: summary.seats, summary,
    facts: config.facts.map(({ id, text, answer, payoff, decoys, style, kind }) => ({ id, text, answer, payoff, decoys, style, kind })),
  };
}

export function roundOps(id: string, record: RoundRecord, me: MemberId, at: number, best: number): BatchOp[] {
  const { summary: s } = record;
  return [
    guard(id, me, at),
    { op: 'set', coll: ROUNDS, id, data: json(record) },
    ...inc(RAFT, 'rounds', 1), ...inc(RAFT, 'facts', s.played), ...inc(RAFT, 'together', s.together),
    ...s.seats.flatMap((m, i) => {
      const t = memberTallyId(m);
      return [...inc(t, 'pts', s.pts[i]!), ...inc(t, 'truths', s.truths[i]!), ...inc(t, 'landed', s.landed[i]!)];
    }),
    ...(s.winner === 'draw' ? inc(RAFT, 'draws', 1) : inc(memberTallyId(s.seats[s.winner]), 'roundsWon', 1)),
    { op: 'merge', coll: TALLIES, id: RAFT, patch: { bestTogether: Math.max(best, s.together) } },
  ];
}

export function setOps(id: string, match: TailsMatch, me: MemberId, at: number): BatchOp[] {
  const { state: s, players } = match;
  const tales = guessedTales(s);
  const book: TaleBook = { at: match.finishedAt ?? at, players, fins: s.fins, tales, by: s.tales.flatMap((t, k) => (t.pick === undefined ? [] : [author(k)])) };
  const ops: BatchOp[] = [guard(id, me, at)];
  if (tales.length > 0) ops.push({ op: 'set', coll: TALES, id, data: json(book) });
  if (s.phase !== 'over') return ops; // a set that was called off keeps its tales and adds nothing to the totals
  const right = [0, 1].map((seat) => s.tales.filter((t, k) => 1 - (k % 2) === seat && caught(t)).length);
  ops.push(...inc(RAFT, 'sets', 1), ...inc(RAFT, 'tales', tales.length));
  players.forEach((m, i) => { ops.push(...inc(memberTallyId(m), 'fins', s.fins[i]!), ...inc(memberTallyId(m), 'caught', right[i]!)); });
  const winner = s.fins[0] > s.fins[1] ? 0 : s.fins[1] > s.fins[0] ? 1 : null;
  ops.push(...(winner === null ? inc(RAFT, 'setDraws', 1) : inc(memberTallyId(players[winner]), 'setsWon', 1)));
  return ops;
}

/** The totals in words: counts only, never a percentage. */
export function totalLines(raft: RaftTally, mine: MemberTally, theirs: MemberTally, names: { me: string; partner: string }): string[] {
  const lines: string[] = [];
  const pair = (a: number, b: number): string => `${names.me} ${a} · ${names.partner} ${b}`;
  if (raft.rounds > 0) {
    lines.push(
      `${raft.rounds} ${raft.rounds === 1 ? 'round' : 'rounds'} · ${raft.together} ${raft.together === 1 ? 'truth' : 'truths'} found together · best ${raft.bestTogether} of 5`,
      `Points: ${pair(mine.pts, theirs.pts)}`,
      `Fakes that landed: ${pair(mine.landed, theirs.landed)}`,
    );
  }
  if (raft.sets > 0) {
    lines.push(`${raft.sets} ${raft.sets === 1 ? 'set' : 'sets'} · Fins: ${pair(mine.fins, theirs.fins)} · ${raft.tales * 2} true things learned`);
  }
  return lines;
}
