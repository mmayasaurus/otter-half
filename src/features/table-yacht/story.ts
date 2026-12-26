// What the cards say about the match: the chase, the bonus pace, one remarkable moment, the result lines. Pure.
import type { BreakdownLine, Feat, Seat } from '@/kits/table-core-kit';
import { otherSeat } from '@/kits/table-core-kit';
import { CHASE, COACH, FEATS, LINES, METER, MOMENT, STATUS, THROWS } from './content';
import type { Throw } from './content';
import { ANY, BONUS_AT, FIVE, FOUR, HOUSE, LONG, LOWER_FROM, SHORT, THREE, bonus, bonusInReach, cardTotal, maxLeft, points, upper } from './points';
import type { Box, Card } from './points';
import { bestOpen, cardOf, diceOf, doneOf, inPlay, isFull, openBoxes, totalOf } from './rules';
import type { YachtState } from './rules';

type Names = [string, string];

/** Once my partner's card is full and mine is not: what I am playing for. */
export function chase(s: YachtState, me: Seat, names: Names): string | null {
  const them = otherSeat(me);
  if (s.play !== 'duel' || s.pace !== 'free' || !isFull(s, them) || isFull(s, me)) return null;
  const [mine, theirs] = [totalOf(s, me), totalOf(s, them)];
  if (mine > theirs) return CHASE.ahead(names[them], theirs);
  if (mine === theirs) return CHASE.level(names[them], theirs);
  const need = theirs - mine + 1;
  return need <= maxLeft(cardOf(s, me), openBoxes(s, me)) ? CHASE.behind(names[them], theirs, need) : CHASE.far(names[them], theirs);
}

/** Ones to Sixes against three of a kind in every upper drawer filled so far. */
export function pace(card: Card): { word: string; state: 'earned' | 'out' | 'level' | 'ahead' | 'short' } {
  if (upper(card) >= BONUS_AT) return { word: METER.earned, state: 'earned' };
  if (!bonusInReach(card)) return { word: METER.out, state: 'out' };
  const par = card.slice(0, LOWER_FROM).reduce<number>((sum, v, i) => sum + (v === null ? 0 : 3 * (i + 1)), 0);
  const gap = upper(card) - par;
  if (gap === 0) return { word: METER.onPace, state: 'level' };
  return gap > 0 ? { word: METER.ahead(gap), state: 'ahead' } : { word: METER.short(-gap), state: 'short' };
}

interface Turn { seat: Seat; box: Box; dice: number[]; points: number; turn: number }
/** The log with each seat's own turn numbers. In a Duet the turns are counted together. */
export function turnsPlayed(s: YachtState): Turn[] {
  const count: [number, number] = [0, 0];
  return s.log.map(([seat, box, dice, value], i) => ({ seat, box, dice: diceOf(dice), points: value, turn: s.play === 'duet' ? i + 1 : ++count[seat] }));
}

const CLOSE = 10;

/** One line worth remembering, the same on both phones. Null when nobody has scored yet. */
export function moment(s: YachtState, names: Names): string | null {
  const turns = turnsPlayed(s);
  const duel = s.play === 'duel';
  const twin = duel && turns.find((a) => a.seat === 0 && a.points > 0
    && turns.some((b) => b.seat === 1 && b.turn === a.turn && b.box === a.box && b.points === a.points));
  if (twin) return MOMENT.twins(twin.turn, twin.box, twin.points);
  const five = turns.find((t) => t.box === FIVE && t.points === 50);
  if (five) return MOMENT.five(five.turn, five.dice[0]!, names[five.seat]);
  if (duel && isFull(s, 0) && isFull(s, 1)) {
    const margin = Math.abs(totalOf(s, 0) - totalOf(s, 1));
    if (margin === 0) return MOMENT.level;
    if (margin <= CLOSE) return MOMENT.close(margin);
    const [a, b] = [bonus(cardOf(s, 0)), bonus(cardOf(s, 1))];
    const ahead: Seat = totalOf(s, 0) > totalOf(s, 1) ? 0 : 1;
    // earned by the one who is behind, it made no difference
    if (a !== b && (a > b ? 0 : 1) === ahead && Math.max(a, b) > margin) return MOMENT.bonus(names[ahead]);
  }
  const best = turns.reduce<Turn | null>((top, t) => (t.points > (top?.points ?? 0) ? t : top), null);
  return best && MOMENT.best(best.box, best.points, best.turn);
}

// ---- the line for a throw ----------------------------------------------------------------------------------------

const PATTERNS: [Box, Throw][] = [[FIVE as Box, 'five'], [LONG as Box, 'long'], [SHORT as Box, 'short'], [HOUSE as Box, 'house']];
const POOR = 15;
const POOR_LINES = 2;

/** How many finished turns of this seat had nothing better than POOR to offer: at most that many got the wry line. */
function poorTurns(s: YachtState, seat: Seat): number {
  const open = new Set<Box>(inPlay(s));
  let poor = 0;
  for (const [who, box, dice] of s.log) {
    if (s.play === 'duel' && who !== seat) continue;
    if (who === seat && ![...open].some((b) => points(diceOf(dice), b) >= POOR)) poor += 1;
    open.delete(box);
  }
  return poor;
}

/**
 * Something to say about the dice on the table, or null. `before` are the dice of the previous roll of this turn, so
 * that a full house is announced when it lands and not again after a re-roll that kept it.
 */
export function throwLine(s: YachtState, seat: Seat, dice: readonly number[], rolls: number, before: readonly number[] | null): { line: string; kind: Throw } | null {
  if (rolls === 0) return null;
  const card = cardOf(s, seat);
  const say = (kind: Throw): { line: string; kind: Throw } => ({ line: THROWS[kind][(doneOf(s, seat) + seat) % 4]!, kind });
  for (const [box, kind] of PATTERNS) {
    if (card[box] === null && points(dice, box) > 0) return before && points(before, box) > 0 ? null : say(kind);
  }
  if (rolls === 3 && (bestOpen(s, seat, dice)?.points ?? POOR) < POOR && poorTurns(s, seat) < POOR_LINES) return say('nothing');
  return null;
}

export const turnLine = (s: YachtState, seat: Seat): string => {
  const left = openBoxes(s, seat).length;
  return left === 1 ? STATUS.lastOne : STATUS.turn(Math.min(doneOf(s, seat) + 1, turnsOf(s)), turnsOf(s));
};
const turnsOf = (s: YachtState): number => inPlay(s).length;

/** For somebody who hesitates in their first matches. */
export function coachLine(s: YachtState, me: Seat): string | null {
  const { dice, rolls } = s.hands[me];
  if (rolls === 0 || isFull(s, me)) return null;
  if (rolls < 3) return rolls === 1 ? COACH.hold : COACH.preview;
  // Ones to Threes always look cheap; everything else pays nothing
  return cardOf(s, me)[0] === null && openBoxes(s, me).every((b) => b <= 2 || points(dice, b) === 0) ? COACH.stuck : null;
}

// ---- the result card -----------------------------------------------------------------------------------------------

export function scoreLines(s: YachtState): BreakdownLine[] {
  const cards = [cardOf(s, 0), cardOf(s, 1)] as const;
  const row = (label: string, value: (card: Card) => number): BreakdownLine => ({ label, values: [value(cards[0]), value(cards[1])] });
  const sum = (...boxes: number[]) => (card: Card): number => boxes.reduce((n, b) => n + (card[b] ?? 0), 0);
  return [
    ...(s.card === 'full' ? [row(LINES.upper, upper), row(LINES.bonus, bonus)] : []),
    row(LINES.alike, sum(THREE, FOUR)),
    row(LINES.runs, sum(HOUSE, SHORT, LONG)),
    row(LINES.five, sum(FIVE)),
    row(LINES.any, sum(ANY)),
    ...(s.extra[0] || s.extra[1] ? [{ label: LINES.headStart, values: [...s.extra] as [number, number] }] : []),
  ];
}

const BIG_CARD = 300;

/** Feats of full cards. In a Duel the winner's come first within each kind; in a Duet they belong to both. */
export function featsOf(s: YachtState): Feat[] {
  const order: Seat[] = s.play === 'duet' ? [0] : totalOf(s, 1) > totalOf(s, 0) ? [1, 0] : [0, 1];
  const seats = order.filter((seat) => isFull(s, seat));
  const each = (id: string, feed: boolean, line: (seat: Seat) => string | null): Feat[] =>
    seats.flatMap((seat) => {
      const text = line(seat);
      return text === null ? [] : [{ id, line: text, ...(s.play === 'duel' ? { seat } : {}), feed }];
    });
  return [
    ...each('five-alike', true, (seat) => {
      const hit = s.log.find(([who, box, , value]) => box === FIVE && value === 50 && (s.play === 'duet' || who === seat));
      return hit ? FEATS.five(diceOf(hit[2])[0]!) : null;
    }),
    ...each('three-hundred', true, (seat) => (cardTotal(cardOf(s, seat)) >= BIG_CARD ? FEATS.threeHundred : null)),
    ...each('upper-bonus', false, (seat) => (bonus(cardOf(s, seat)) > 0 ? FEATS.bonus : null)),
  ];
}

// ---- my best card ------------------------------------------------------------------------------------------------------

export interface BestCard { best: number; at: number; matchId: string }
/** `table-yacht.best/{memberId}`, private to its author. `first`: that card was the very first one. */
export interface BestDoc { v: 1; full?: BestCard & { first?: true }; lower?: BestCard & { first?: true } }

/** What to write after a finished card, or null when the stored one is as good. The higher total wins, ties keep the older. */
export function mergeBest(old: BestDoc | undefined, card: 'full' | 'lower', mine: BestCard): BestDoc | null {
  const known = old?.[card];
  if (known && known.best >= mine.best) return null;
  return { ...old, v: 1, [card]: { ...mine, ...(known ? {} : { first: true }) } };
}
