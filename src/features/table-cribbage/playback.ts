// The position on the table while one commit is being played: the view, moved on by one event at a time. Pure.
import { HIDDEN, otherSeat, type Seat } from '@/kits/table-core-kit';
import { removeCards, type CardId } from '@/kits/table-cards-kit';
import { fill, SCORE_LINE, numberWord } from './content';
import { currentCards, type CribEvent, type CribState } from './rules';
import { pegCards } from './score';

/** What the table looks like after `e`. `away`: my own two crib cards, which the event does not name. */
export function advance(s: CribState, e: CribEvent, me: Seat, away: readonly CardId[]): CribState {
  switch (e.t) {
    case 'laid': {
      const held = s.hand[e.seat];
      const known = e.seat === me && away.length === 2 && away.every((c) => held.includes(c));
      // laid on my other phone: which two is for the next position to say, so they stay until then
      const left = known ? removeCards(held, [...away]) : e.seat === me ? held : held.slice(0, 4);
      return { ...s, hand: put(s.hand, e.seat, left), laid: put(s.laid, e.seat, known ? [...away] : [HIDDEN, HIDDEN]) };
    }
    case 'cut':
      return { ...s, cut: e.card, turned: true, phase: 'play', turn: otherSeat(s.dealer) };
    case 'play': {
      const held = s.hand[e.seat];
      const left = held.includes(e.card) ? removeCards(held, [e.card]) : held.slice(1);
      return { ...s, hand: put(s.hand, e.seat, left), pile: [...s.pile, { c: e.card, by: e.seat }] };
    }
    case 'score':
      return { ...s, scores: put(s.scores, e.seat, e.at) };
    case 'go':
      return { ...s, goBy: e.seat };
    case 'reset':
      return { ...s, from: s.pile.length, goBy: null };
    default:
      return s; // the show and the next deal are a panel, not a change on the table
  }
}

const put = <T>(pair: [T, T], seat: Seat, value: T): [T, T] => (seat === 0 ? [value, pair[1]] : [pair[0], value]);

/** Milliseconds each event stays, at normal speed. */
export const EVENT_MS: Record<CribEvent['t'], number> = { laid: 0, cut: 420, play: 0, score: 350, go: 300, reset: 200, show: 500, deal: 0, counted: 0 };
/** The flights of the cards kit, which keep their own time. */
export const FLIGHT_MS: Partial<Record<CribEvent['t'], number>> = { play: 320, laid: 360 };

/** How much to hurry so that a commit ends before the shell's patience does (1500 + 350 a step, 6 s at most). */
export function hurry(events: readonly CribEvent[]): number {
  const flights = events.reduce((sum, e) => sum + (FLIGHT_MS[e.t] ?? 0), 0);
  const rests = events.reduce((sum, e) => sum + EVENT_MS[e.t], 0);
  const room = Math.min(4500, 1500 + 350 * events.length - 500) - flights;
  return rests <= room ? 1 : Math.max(0.1, room / rests);
}

/** "Run of three for 3", for the line under the cards. */
export function scoreLine(e: Extract<CribEvent, { t: 'score' }>): string {
  const words = { n: e.pts, k: numberWord(e.full) };
  if (e.why === 'pair') return fill(SCORE_LINE.pair[e.full as 2 | 6 | 12], words);
  if (e.why === 'hand' || e.why === 'crib') return '';
  return fill(SCORE_LINE[e.why], words);
}

/** The cards on the table that earned a score. */
export const earners = (s: CribState, e: Extract<CribEvent, { t: 'score' }>): CardId[] =>
  e.why === 'hand' || e.why === 'crib' || e.why === 'heels' ? [] : pegCards(currentCards(s), e.why);

/** The scores before the last commit, for the peg that trails behind. */
export function scoresBefore(scores: [number, number], events: readonly CribEvent[] | null): [number, number] {
  const pegged = [0, 0];
  for (const e of events ?? []) if (e.t === 'score' && !e.quiet) pegged[e.seat]! += e.pts;
  return [Math.max(0, scores[0] - pegged[0]!), Math.max(0, scores[1] - pegged[1]!)];
}
