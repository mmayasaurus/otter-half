// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, decode, encode, game, step } from '../rules';
import type { CbEvent, CbMove, CbRules, CbState } from '../rules';
import { View } from '../View';

export type Props = ViewProps<CbState, CbMove, CbEvent>;
export const NAMES: [string, string] = ['Sam', 'Robin'];
export const QUICK: CbRules = { ...CLASSIC, rounds: 1 };

/** A match from move codes, each with the seat in front: "0s0012 A note", "1g0123". */
export function match(moves: string[] = [], o: { rules?: CbRules; free?: Seat } = {}): CbState {
  const start = game.setup(o.rules ?? CLASSIC, { seed: 'bench', n: 0 }, { firstSeat: 0, ...(o.free === undefined ? {} : { headStart: { optionId: 'free-2', forSeat: o.free } }) });
  return moves.reduce((s, m) => game.apply(s, decode(m.slice(1)), Number(m[0]) as Seat).state, start);
}

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', over = {}, log = () => undefined }: {
  state: CbState; me?: Seat; id?: string; over?: Partial<Props>; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<CbMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const interactive = over.interactive ?? step(view, me) !== null;
  const seat = (n: Seat): object => ({ seat: n, who: `m${n}`, name: NAMES[n], color: '', otter: null, isMe: n === me });
  const session = { matchId: id, mode: 'partner', seats: [seat(0), seat(1)], me, view, busy: false, outcome: null, fair: { finalState: null, words: [] } } as unknown as TableSession<CbState, CbMove, CbEvent>;
  return (
    <View
      session={session} view={view} me={me} legal={[]} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m) => {
        log('propose', encode(m));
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
