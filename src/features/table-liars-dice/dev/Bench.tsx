// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import { CLASSIC, game } from '../rules';
import type { LiarMove, LiarRules, LiarState } from '../rules';
import { View, type Props } from '../View';

export const NAMES: [string, string] = ['Sam', 'Robin'];

/** A match from move codes, by turns: "b5.4 l". */
export function match(moves = '', rules: Partial<LiarRules> = {}): LiarState {
  const start = game.setup({ ...CLASSIC, ...rules }, { seed: 'otter', n: 0 }, { firstSeat: 0 });
  return moves.split(' ').filter(Boolean).reduce((s, code) => game.apply(s, game.decode!(code), s.turn).state, start);
}

/** Just enough of the shell to try the View: it keeps the proposal and forgets everything else. */
export function Bench({ state, me = 0, over = {}, mode = 'partner', id = 'bench', log = () => undefined }: {
  state: LiarState; me?: Seat; over?: Partial<Props>; mode?: 'partner' | 'solo'; id?: string; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<LiarMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const interactive = over.interactive ?? game.toMove(view) === me;
  const seat = (n: Seat): object => ({ seat: n, who: mode === 'solo' && n !== me ? 'tide' : `m${n}`, name: mode === 'solo' && n !== me ? 'The Tide' : NAMES[n], color: '', otter: null, isMe: n === me });
  const session = { matchId: id, mode, seats: [seat(0), seat(1)], me, view, busy: false, fair: { words: [] } } as unknown as TableSession<LiarState, LiarMove, never>;
  return (
    <View
      session={session as Props['session']} view={view} me={me} legal={[]} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m, o) => {
        log(o?.direct ? 'direct' : 'propose', `${game.encode!(m)}${o?.note === undefined ? '' : `|${o.note}`}`);
        if (interactive && !o?.direct) setProposed(m);
      }}
      proposed={proposed} cancel={() => setProposed(null)} ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints
      why={(line) => log('why', line)} say={(line) => log('say', line)} phase={view.over ? 'over' : interactive ? 'play' : 'waiting'}
      names={NAMES} lastEvents={null} policyFor={() => 'preview'} {...over}
    />
  );
}
