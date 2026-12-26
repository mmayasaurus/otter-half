// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { fleetCode } from '../fleet';
import { CLASSIC, decode, encode, game } from '../rules';
import type { SeaEvent, SeaMove, SeaState } from '../rules';
import { View } from '../View';

export type Props = ViewProps<SeaState, SeaMove, SeaEvent>;
export const NAMES: [string, string] = ['Sam', 'Robin'];
const FLEETS: [string, string] = [
  encode({ t: 'place', fleet: [{ at: 9, dir: 0 }, { at: 31, dir: 1 }, { at: 34, dir: 0 }, { at: 49, dir: 0 }, { at: 61, dir: 0 }] }),
  'p0b250z1102',
];

export const unplaced = (light = false): SeaState =>
  game.setup(CLASSIC, { seed: 'bench', n: 0 }, { firstSeat: 0, ...(light ? { headStart: { optionId: 'light-4', forSeat: 1 as Seat } } : {}) });

/** A match from move codes, by turns. Seat 0 starts. */
export function match(volleys: string[] = [], o: { fleets?: [string, string]; light?: boolean } = {}): SeaState {
  const fleets = o.fleets ?? FLEETS;
  const ready = ([0, 1] as const).reduce((s, seat) => game.apply(s, decode(fleets[seat]), seat).state, unplaced(o.light));
  return volleys.reduce((s, code) => game.apply(s, decode(code), s.turn).state, ready);
}
export const throwAt = (...cells: number[]): string => encode({ t: 'fire', cells });

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', over = {}, log = () => undefined }: {
  state: SeaState; me?: Seat; id?: string; over?: Partial<Props>; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<SeaMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const turn = game.toMove(view);
  const interactive = over.interactive ?? (turn === me || (turn === 'both' && !view.sides[me].placed));
  const seat = (n: Seat): object => ({ seat: n, who: `m${n}`, name: NAMES[n], color: '', otter: null, isMe: n === me });
  const session = { matchId: id, mode: 'partner', seats: [seat(0), seat(1)], me, view, busy: false, fair: { finalState: null, words: [] } } as unknown as TableSession<SeaState, SeaMove, SeaEvent>;
  return (
    <View
      session={session} view={view} me={me} legal={[]} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m) => {
        log('propose', m.t === 'place' ? fleetCode(m.fleet) : encode(m));
        if (interactive) setProposed(m);
      }}
      proposed={proposed}
      cancel={() => {
        log('cancel');
        setProposed(null);
      }}
      ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={(line) => log('why', line)} say={(line) => log('say', line)}
      phase={view.over ? 'over' : interactive ? 'play' : 'waiting'} names={NAMES} lastEvents={null} policyFor={() => 'explicit'} {...over}
    />
  );
}
