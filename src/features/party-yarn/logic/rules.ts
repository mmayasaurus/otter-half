// The turn rules of a yarn (spec 4.2, 4.4, 5.1). Pure.
import { IllegalMove } from '@/core/match/game';
import type { MatchResult, NoticeContext, NoticeText } from '@/core/match/game';
import { hash32 } from '@/kits/party-deck-kit';
import { FREE_PASSES, LENGTH_MAX, LENGTH_MIN, LINE_MAX, LINE_MIN } from '../config';
import type { Claim, MemberId, Seat, YarnConfig, YarnMove, YarnState } from './types';

const CLAIMS: readonly Claim[] = ['a', 'b', 'ab', 'n'];

/** An even number of turns from 4 to 20, so that both write the same number of lines. Odd rounds up. */
export function clampLength(n: number): number {
  const whole = Number.isFinite(n) ? Math.ceil(n) : LENGTH_MIN;
  return Math.min(LENGTH_MAX, Math.max(LENGTH_MIN, whole + (Math.abs(whole) % 2)));
}

/** The last turn of the first half or the first of the second, so either partner can meet the twist. */
export const twistTurnOf = (length: number, seed: string): number => length / 2 + (hash32(seed) % 2);

export function setupYarn(players: readonly [MemberId, MemberId], config: YarnConfig): YarnState {
  return { v: 1, length: config.length, starterSeat: players[0] === config.starter ? 0 : 1, n: 0, claims: [], ats: [] };
}

/** The seat that writes turn t (1-based): odd turns are the starter's. */
export const seatOfTurn = (s: Pick<YarnState, 'starterSeat'>, t: number): Seat => (t % 2 === 1 ? s.starterSeat : (1 - s.starterSeat) as Seat);
export const turnOf = (s: YarnState): Seat | null => (s.drifted || s.n >= s.length ? null : seatOfTurn(s, s.n + 1));

export function authorOf(t: number, starter: MemberId, players: readonly [MemberId, MemberId]): MemberId {
  const other = players[0] === starter ? players[1] : players[0];
  return t % 2 === 1 ? starter : other;
}

/** Has this seat used up "Neither this time"? */
export const passUsed = (s: Pick<YarnState, 'claims' | 'starterSeat'>, seat: Seat): boolean => (
  s.claims.filter((c, i) => c === 'n' && seatOfTurn(s, i + 1) === seat).length >= FREE_PASSES);

export function applyLine(s: YarnState, move: { claim: Claim; len: number }, seat: Seat, now: number): YarnState {
  if (s.drifted || s.n >= s.length) throw new IllegalMove('This yarn is already told.');
  if (turnOf(s) !== seat) throw new IllegalMove('The pen is on the other side.');
  if (!Number.isInteger(move.len) || move.len < LINE_MIN || move.len > LINE_MAX) throw new IllegalMove('A line is 2 to 240 characters.');
  if (!CLAIMS.includes(move.claim)) throw new IllegalMove('Pick a die first.');
  if (move.claim === 'n' && passUsed(s, seat)) throw new IllegalMove('The free pass is used.');
  return { ...s, n: s.n + 1, claims: [...s.claims, move.claim], ats: [...s.ats, now] };
}

export function applyMove(s: YarnState, move: YarnMove, seat: Seat, now: number): YarnState {
  if (move.t === 'line') return applyLine(s, move, seat, now);
  if (move.t !== 'drift') throw new IllegalMove('That is not a move in this game.');
  if (turnOf(s) !== seat) throw new IllegalMove('This yarn is not yours to untie right now.');
  return { ...s, drifted: true };
}

export function resultOf(s: YarnState): MatchResult | null {
  if (s.drifted) return { winner: 'nobody', reason: 'drifted' };
  return s.n >= s.length ? { winner: 'both', reason: 'told' } : null;
}

export const summaryOf = (s: YarnState): string => (s.n >= s.length ? 'Told' : `Line ${s.n} of ${s.length}`);

/**
 * The kit's closing item asks for a rematch, which is an odd thing to say about a story. A turn keeps the kit's own words.
 * Nothing here carries story text, and a yarn that drifted off names nobody.
 */
export function noticeOf(ctx: Pick<NoticeContext<YarnState, YarnConfig>, 'event' | 'state' | 'standard'>): NoticeText {
  if (ctx.event !== 'over') return ctx.standard;
  if (ctx.state.n >= ctx.state.length) return { title: 'Your Sea Yarn is told', body: 'Name it before you read it.' };
  return { title: 'A Sea Yarn drifted off', body: 'There is plenty more on the spool.' };
}
