// Bench game 3: both pick two numbers in any order, then take turns adding one more. Tests 'both' and multi-step turns.
import { useEffect, useState, type ReactElement } from 'react';
import { IllegalMoveError, otherSeat } from '@/kits/table-core-kit';
import type { Seat, TableGame } from '@/kits/table-core-kit';
import type { TableGameDef, ViewProps } from '../types';
import { usePlayEvents } from '../usePlayEvents';

export type Duo = { first: [number[] | null, number[] | null]; extra: [number | null, number | null] };
export type DuoMove = { picks: number[] };
export type DuoEvent = { t: 'set' | 'add'; seat: Seat; picks: number[] };

const need = (s: Duo, seat: Seat): number => (s.first[seat] === null ? 2 : 1);
const sum = (s: Duo, seat: Seat): number => [...(s.first[seat] ?? []), s.extra[seat] ?? 0].reduce((a, b) => a + b, 0);
const toMove = (s: Duo): Seat | 'both' | null => {
  if (!s.first[0] && !s.first[1]) return 'both';
  if (!s.first[0]) return 0;
  if (!s.first[1]) return 1;
  return s.extra[0] === null ? 0 : s.extra[1] === null ? 1 : null;
};

const game: TableGame<Duo, DuoMove, DuoEvent, Record<string, never>> = {
  id: 'table-mancala', version: 1,
  setup: () => ({ first: [null, null], extra: [null, null] }),
  toMove,
  legalMoves(s, seat) {
    const now = toMove(s);
    if (now !== seat && !(now === 'both' && !s.first[seat])) return [];
    return need(s, seat) === 2 ? [{ picks: [1, 2] }] : [1, 2, 3, 4].map((n) => ({ picks: [n] }));
  },
  apply(s, m, seat) {
    const now = toMove(s);
    if (now === null || (now !== seat && now !== 'both') || (now === 'both' && s.first[seat])) throw new IllegalMoveError('Yours is in already.');
    if (m.picks.length !== need(s, seat) || m.picks.some((n) => !Number.isInteger(n) || n < 1 || n > 4)) throw new IllegalMoveError(`Pick ${need(s, seat)} first.`);
    const first: Duo['first'] = [s.first[0], s.first[1]];
    const extra: Duo['extra'] = [s.extra[0], s.extra[1]];
    const t = first[seat] ? 'add' : 'set';
    if (first[seat]) extra[seat] = m.picks[0]!;
    else first[seat] = m.picks;
    return { state: { first, extra }, events: [{ t, seat, picks: m.picks }] };
  },
  outcome(s) {
    if (toMove(s) !== null) return null;
    const [a, b] = [sum(s, 0), sum(s, 1)];
    return { kind: 'together', reason: 'added-up', tier: a + b >= 20 ? 3 : a + b >= 16 ? 2 : a + b >= 12 ? 1 : 0, score: a + b };
  },
  scores: (s) => [sum(s, 0), sum(s, 1)],
  describe: (e, names) => `${names[e.seat]} ${e.t === 'set' ? 'sets' : 'adds'} ${e.picks.join(' and ')}.`,
};

function View(p: ViewProps<Duo, DuoMove, DuoEvent>): ReactElement {
  const [picks, setPicks] = useState<number[]>([]);
  usePlayEvents(p.playing, p.onPlayed, () => new Promise((done) => setTimeout(done, 200)));
  const { proposed } = p;
  const wants = need(p.view, p.me);
  // undo, a rollback or a finished commit: the half-built turn goes too
  const [had, setHad] = useState(false);
  useEffect(() => {
    if (had && !proposed) setPicks([]);
    setHad(proposed !== null);
  }, [proposed, had]);
  const tap = (n: number): void => {
    if (!p.interactive) return p.propose({ picks: [n] });
    const next = [...picks, n].slice(-wants);
    setPicks(next);
    if (next.length === wants) p.propose({ picks: next });
  };
  const side = (seat: Seat): string => [...(p.view.first[seat] ?? []), ...(p.view.extra[seat] === null ? [] : [p.view.extra[seat]])].join(' + ') || '…';
  return (
    <div className="flex size-full flex-col items-center justify-center gap-6 px-4" data-interactive={p.interactive} data-picks={picks.join(',')} data-sides={`${side(p.me)}|${side(otherSeat(p.me))}`}>
      <p className="font-display text-xl">{side(otherSeat(p.me))}</p>
      <div className="grid grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((n) => (
          <button key={n} type="button" aria-label={`Pick ${n}`} onClick={() => tap(n)} className={`size-14 rounded-control border-2 font-display text-xl font-bold ${picks.includes(n) ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface'}`}>{n}</button>
        ))}
      </div>
      <p className="font-display text-xl">{side(p.me)}</p>
    </div>
  );
}

export const duo: TableGameDef<Duo, DuoMove, DuoEvent, Record<string, never>> = {
  game, ruleSpecs: [], presets: [{ id: 'classic', title: 'Classic', blurb: 'Two numbers each, then one more.', kind: 'classic', rules: {} }], View,
  rulesPages: [
    { title: 'Two each', body: 'Both pick **two numbers**, in any order. No waiting.' },
    { title: 'One more', body: 'Then each of you adds one.' },
    { title: 'Together', body: 'It all counts for both of you.' },
  ],
  layout: { multiStep: true, hideWhoStarts: true, primaryLabel: (view: Duo, me: Seat) => (view.first[me] ? 'Add it' : 'Lock them in') },
};
