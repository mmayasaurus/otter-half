// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useRef, useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { encode, game, type GinEvent, type GinMove, type GinState } from '../rules';
import { View } from '../View';
import { NAMES } from './positions';

export type Props = ViewProps<GinState, GinMove, GinEvent>;

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', over = {}, log = () => undefined }: {
  state: GinState; me?: Seat; id?: string; over?: Partial<Props>; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<GinMove | null>(null);
  const at = useRef(0);
  const view = over.view ?? game.viewFor!(state, me);
  const interactive = over.interactive ?? game.toMove(view) === me;
  const seat = (n: Seat): object => ({ seat: n, who: `m${n}`, name: NAMES[n], color: n ? '#d0743c' : '#2f7f86', otter: null, isMe: n === me });
  const session = { matchId: id, mode: 'partner', seats: [seat(0), seat(1)], me, view, busy: false, fair: { finalState: null, words: [] } } as unknown as TableSession<GinState, GinMove, GinEvent>;
  return (
    <View
      session={session} view={view} me={me} legal={[]} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m, how) => {
        const again = how?.repeat === 'commit' && proposed !== null && encode(proposed) === encode(m) && over.comfort?.confirm !== 'always';
        if (again && Date.now() - at.current < 350) return;
        log(how?.direct || again ? 'commit' : 'propose', encode(m));
        at.current = Date.now();
        if (interactive && !how?.direct && !again) setProposed(m);
      }}
      proposed={proposed}
      cancel={() => {
        log('cancel');
        setProposed(null);
      }}
      ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={(line) => log('why', line)} say={(line) => log('say', line)}
      phase={view.end ? 'over' : interactive ? 'play' : 'waiting'} names={NAMES} lastEvents={null} policyFor={() => 'preview'} {...over}
    />
  );
}
