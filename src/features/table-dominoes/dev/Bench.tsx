// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, decodeMove, encodeMove, game } from '../rules';
import type { DominoEvent, DominoMove, DominoRules, DominoState, LineTile } from '../rules';
import { idOf } from '../tiles';
import { View } from '../View';

export type Props = ViewProps<DominoState, DominoMove, DominoEvent>;
export const NAMES: [string, string] = ['Sam', 'Robin'];

export const begin = (seed = 'otter', rules: DominoRules = CLASSIC): DominoState => game.setup(rules, { seed, n: 0 }, { firstSeat: 0 });
/** Plays move codes as in spec 11.4: the seat, then the move. */
export const play = (s: DominoState, codes: string): DominoState =>
  codes.split(' ').filter(Boolean).reduce((at, code) => game.apply(at, decodeMove(code.slice(1)), Number(code[0]) as Seat).state, s);

/** V1 of the spec, a round that seat 0 wins by a jam. */
export const V1 = '112L 06R 11L 0d 02L 113L 015L 124L 026L 111L 07L 19L 019L 1d 110L 0d 04R 1d 18L 022R 116L 025L 15L 023R 10L';
export const upTo = (n: number): string => V1.split(' ').slice(0, n).join(' ');

/**
 * The fullest table of spec 10.13: twenty tiles on the line and thirteen in the rack. The set has only 28, so a few
 * tiles are there twice. No match can get here; one that can never asks for more room.
 */
export function crowded(): DominoState {
  const halves = [[0, 0], [0, 5], [5, 5], [5, 2], [2, 1], [1, 4], [4, 3], [3, 1], [1, 1], [1, 5], [5, 6], [6, 4], [4, 2], [2, 2], [2, 0], [0, 1], [1, 6], [6, 6], [6, 0], [0, 4]] as const;
  const line: LineTile[] = halves.map(([l, r]) => ({ id: idOf(Math.max(l, r), Math.min(l, r)), l, r }));
  return { ...begin(), line, start: 17, turn: 0, hands: [[0, 3, 4, 7, 9, 12, 14, 15, 18, 20, 21, 23, 26], [1, 2, 5]], bones: [8, 10], voids: [0b10000, 0b1001], last: { seat: 1, end: 'R' } };
}

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', over = {}, log = () => undefined }: {
  state: DominoState; me?: Seat; id?: string; over?: Partial<Props>; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<DominoMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const interactive = over.interactive ?? game.toMove(view) === me;
  const seat = (n: Seat): object => ({ seat: n, who: `m${n}`, name: NAMES[n], color: '', otter: null, isMe: n === me });
  const session = { matchId: id, mode: 'partner', seats: [seat(0), seat(1)], me, view, busy: false, commitNo: 5, fair: { finalState: null, words: [] } } as unknown as Props['session'];
  return (
    <View
      session={session} view={view} me={me} legal={interactive ? game.legalMoves(view, me) : []} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m, o) => {
        log('propose', `${encodeMove(m)}${o?.direct ? '!' : ''}`);
        if (interactive && game.explainIllegal!(view, m, me) === null && !o?.direct) setProposed(m);
      }}
      proposed={proposed}
      cancel={() => {
        log('cancel');
        setProposed(null);
      }}
      ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={(line) => log('why', line)} say={(line) => log('say', line)}
      phase={view.phase === 'over' ? 'over' : interactive ? 'play' : 'waiting'} names={NAMES} lastEvents={null} policyFor={() => 'preview'} {...over}
    />
  );
}
