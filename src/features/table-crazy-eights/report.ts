// What the result card says about a finished match. Everything comes from the final state; no turn history is needed.
import { otherSeat, type BreakdownLine, type Feat, type LuckReport, type Seat } from '@/kits/table-core-kit';
import { FEAT, LUCK, SCORE } from './content';
import { HAND_SIZE, MAX_RESHUFFLES, isEight, type CrazyState } from './rules';

export const BIG_CATCH = 50;
const SEATS: readonly Seat[] = [0, 1];

/** One line per hand; a single hand says how many cards were left over. */
export function scoreLines(s: CrazyState): BreakdownLine[] {
  if (s.rules.length === 'single') return s.log.map((h) => ({ label: SCORE.leftOver, values: [h.left[0].length, h.left[1].length] }));
  return s.log.map((h) => {
    const values: [string | number, string | number] = [SCORE.none, SCORE.none];
    if (h.winner !== null) values[h.winner] = h.points;
    return { label: SCORE.hand(h.hand), values, ...(h.why === 'out' && h.winner !== null ? { cards: h.left[otherSeat(h.winner)] } : {}) };
  });
}

/** Cards drawn and eights received, next to how many eights that many cards usually bring. */
export function luckOf(s: CrazyState, names: [string, string]): LuckReport | null {
  const running = s.phase === 'play'; // called off in the middle of a hand
  const hands = s.log.length + (running ? 1 : 0);
  if (hands === 0 || s.eights[0] < 0 || s.eights[1] < 0) return null;
  const drew = SEATS.map((seat) => s.log.reduce((sum, h) => sum + h.drew[seat], running ? s.drew[seat] : 0)) as [number, number];
  const received = drew.map((n) => n + hands * HAND_SIZE) as [number, number];
  const [a, b] = s.eights;
  const gap = Math.abs(a - b);
  const most: Seat = drew[0] >= drew[1] ? 0 : 1;
  const dug = drew[most] >= 2 * drew[otherSeat(most)] && drew[most] - drew[otherSeat(most)] >= 10;
  const headline =
    gap >= 3 ? LUCK.favourite
      : a + b <= 2 && received[0] + received[1] >= 40 ? LUCK.hardly
        : dug ? (names[most] === 'The Tide' ? LUCK.elbowsTide : LUCK.elbows(names[most]))
          : gap <= 1 ? LUCK.fair : LUCK.ordinary;
  const usual = (n: number): string => ((n * 4) / 52).toFixed(1);
  return {
    headline,
    lines: [
      { label: LUCK.drawn, values: [String(drew[0]), String(drew[1])] },
      { label: LUCK.eights, values: [String(a), String(b)] },
      { label: LUCK.usual, values: [usual(received[0]), usual(received[1])] },
    ],
  };
}

/** Notable hands, best first. Each at most once per seat. */
export function featsOf(s: CrazyState): Feat[] {
  const feats: Feat[] = [];
  const won = (seat: Seat): CrazyState['log'] => s.log.filter((h) => h.winner === seat);
  const add = (id: string, feed: boolean, line: (seat: Seat) => string | null): void => {
    for (const seat of SEATS) {
      const text = line(seat);
      if (text) feats.push({ id, line: text, seat, feed });
    }
  };
  add('eight-out', true, (seat) => (won(seat).some((h) => h.last !== null && isEight(h.last)) ? FEAT.eightOut : null));
  add('big-catch', true, (seat) => {
    const best = Math.max(0, ...won(seat).filter((h) => h.why === 'out').map((h) => h.points));
    return best >= BIG_CATCH ? FEAT.bigCatch(best) : null;
  });
  add('twice-round', false, (seat) => (won(seat).some((h) => h.reshuffles >= MAX_RESHUFFLES) ? FEAT.twiceRound : null));
  add('clean-hand', false, (seat) => (won(seat).some((h) => h.why === 'out' && h.drew[seat] === 0) ? FEAT.cleanHand : null));
  return feats;
}
