// Tall Tails: the rules, what a tale must look like, and what the set screen shows next (spec 4.7 to 4.9).
import { IllegalMove, defineGame } from '@/core/match/game';
import type { MatchDoc, Seat } from '@/core/match/game';
import { rng } from '@/core/gamekit';
import { STATEMENT_MAX, STATEMENT_MIN, TAILS_ID, TALES_EACH } from '../config';
import { lengthOf, sameText, tidy } from './fake';
import type { MemberId, Stake, Statements, TailsConfig, TailsMove, TailsState, Tale, TaleDraft, Three } from './types';

export type TailsMatch = MatchDoc<TailsState, TailsMove, TailsConfig>;

export const author = (k: number): Seat => (k % 2) as Seat;
export const guesser = (k: number): Seat => (1 - (k % 2)) as Seat;
export const guessedTales = (s: TailsState): Tale[] => s.tales.filter((t) => t.pick !== undefined);
export const caught = (t: Tale): boolean => t.pick !== undefined && t.pick === t.fib;

export type TaleCheck = 'ok' | 'short' | 'long' | 'same' | 'no-fib';

export function checkTale(s: readonly string[], fib: number | null): TaleCheck {
  const clean = s.map(tidy);
  if (clean.length !== 3 || clean.some((t) => lengthOf(t) < STATEMENT_MIN)) return 'short';
  if (clean.some((t) => lengthOf(t) > STATEMENT_MAX)) return 'long';
  if (sameText(clean[0]!, clean[1]!) || sameText(clean[0]!, clean[2]!) || sameText(clean[1]!, clean[2]!)) return 'same';
  return fib === 0 || fib === 1 || fib === 2 ? 'ok' : 'no-fib';
}

/** Shuffles the statements for the table, so the order they were typed in gives nothing away. */
export function orderTale(s: Statements, fibIndex: Three, matchSeed: string, k: number): { s: Statements; fib: Three } {
  const order = rng(`${matchSeed}:o:${k}`).shuffle([0, 1, 2]);
  return { s: order.map((i) => tidy(s[i]!)) as Statements, fib: order.indexOf(fibIndex) as Three };
}

const isThree = (n: unknown): n is Three => n === 0 || n === 1 || n === 2;

function advance(state: TailsState, tale: Tale, fins: [number, number]): TailsState {
  const k = state.k + 1;
  return { ...state, k, fins, phase: k === state.n ? 'over' : 'tell', tales: state.tales.map((t, i) => (i === state.k ? tale : t)) };
}

export const tailsGame = defineGame<TailsState, TailsMove, TailsConfig>({
  id: TAILS_ID,
  name: 'Tall Tails',
  icon: '🐟',
  defaultConfig: { talesEach: TALES_EACH },
  minMoves: 2,
  staleDays: 30,
  historyLimit: 12,
  rewards: false, // finishPlay pays and records the set, once
  stats: false,
  setup: ({ config }) => ({ v: 1, n: 2 * config.talesEach, k: 0, phase: 'tell', tales: [], fins: [0, 0] }),
  turn: (s) => (s.phase === 'over' ? null : s.phase === 'tell' ? author(s.k) : guesser(s.k)),
  move(s, m, seat) {
    if (m.t === 'tell') {
      if (s.phase !== 'tell') throw new IllegalMove('There is a tale on the table already');
      if (seat !== author(s.k)) throw new IllegalMove('The next tale is not yours to tell');
      if (checkTale(m.s, 0) !== 'ok') throw new IllegalMove('A tale needs three different statements of 3 to 80 characters');
      const cat = m.cat.text.trim();
      if (!cat || lengthOf(cat) > 40) throw new IllegalMove('That category does not fit');
      return { ...s, phase: 'guess', tales: [...s.tales, { cat: m.cat, s: m.s }] };
    }
    if (s.phase !== 'guess') throw new IllegalMove('There is no tale to guess');
    if (seat !== guesser(s.k)) throw new IllegalMove('This one is for your partner to guess');
    const tale = s.tales[s.k]!;
    if (m.t === 'pass') return advance(s, { ...tale, passed: true }, s.fins);
    if (!isThree(m.pick) || !isThree(m.fib)) throw new IllegalMove('Pick one of the three');
    if (![1, 2, 3].includes(m.stake)) throw new IllegalMove('Stake one, two or three fins');
    const to = m.pick === m.fib ? guesser(s.k) : author(s.k);
    const fins: [number, number] = [s.fins[0] + (to === 0 ? m.stake : 0), s.fins[1] + (to === 1 ? m.stake : 0)];
    return advance(s, { ...tale, pick: m.pick, stake: m.stake, fib: m.fib }, fins);
  },
  result: (s) => (s.phase !== 'over' ? null
    : { winner: s.fins[0] > s.fins[1] ? 0 : s.fins[1] > s.fins[0] ? 1 : 'draw', scores: [...s.fins] }),
  summary: (s) => `Tale ${Math.min(s.k + 1, s.n)} of ${s.n} · ${s.fins[0]}–${s.fins[1]}`,
  moves(s, seat) {
    if (s.phase === 'tell' && seat === author(s.k)) {
      return [{ t: 'tell', cat: { id: 'tlt-0001', text: 'Before we met' }, s: [`I sailed boat ${s.k}`, 'I kept a snail', 'I sold my bicycle'] }];
    }
    if (s.phase !== 'guess' || seat !== guesser(s.k)) return [];
    const three: Three[] = [0, 1, 2];
    const stakes: Stake[] = [1, 2, 3];
    return [...three.flatMap((pick) => stakes.flatMap((stake) => three.map((fib): TailsMove => ({ t: 'guess', pick, stake, fib })))), { t: 'pass' }];
  },
});

export type TailsView =
  | { kind: 'result'; k: number } | { kind: 'checking' } | { kind: 'reveal'; k: number }
  | { kind: 'final' } | { kind: 'guess' } | { kind: 'tell' } | { kind: 'waiting' };

/** `seen` = tales whose outcome I have looked at; `pending` = my locked guess for the current tale has not landed yet. */
export function nextTailsView(s: TailsState, mySeat: Seat, seen: readonly number[], pending: boolean): TailsView {
  const news = s.tales.findIndex((t, k) => author(k) === mySeat && (t.pick !== undefined || t.passed) && !seen.includes(k));
  if (news >= 0) return { kind: 'result', k: news };
  if (pending && s.phase === 'guess') return { kind: 'checking' };
  const last = s.tales.reduce((best, t, k) => (guesser(k) === mySeat && t.pick !== undefined ? k : best), -1);
  if (last >= 0 && !seen.includes(last)) return { kind: 'reveal', k: last };
  if (s.phase === 'over') return { kind: 'final' };
  if (s.phase === 'guess' && guesser(s.k) === mySeat) return { kind: 'guess' };
  if (s.phase === 'tell' && author(s.k) === mySeat) return { kind: 'tell' };
  return { kind: 'waiting' };
}

export const secretId = (matchId: string, k: number, member: MemberId): string => `${matchId}.${k}.${member}`;
export const sealKey = (matchId: string, k: number): string => `${matchId}.${k}`;

/** How a set is rewarded: by tales that were really guessed, never by fins (spec 4.10). */
export function setTier(s: TailsState): 'standard' | 'quick' | 'none' {
  const guessed = guessedTales(s).length;
  return guessed >= 4 ? 'standard' : guessed >= 2 ? 'quick' : 'none';
}

export const EMPTY_DRAFT: Pick<TaleDraft, 's' | 'fibIndex' | 'spin'> = { s: ['', '', ''], fibIndex: null, spin: 0 };

/** The category on the wheel, never past what was dealt. */
export const landed = <T,>(d: { cats: readonly T[]; spin: number }): T | undefined => d.cats[Math.min(d.spin, d.cats.length - 1)];
