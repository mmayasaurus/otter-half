// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, maskEvents, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, game } from '../rules';
import type { GolfEvent, GolfMove, GolfRules, GolfState } from '../rules';
import { View } from '../View';

export type Props = ViewProps<GolfState, GolfMove, GolfEvent>;
export const NAMES: [string, string] = ['Sam', 'Robin'];

/** Three whole holes with a known seed: see the golden traces in rules.test.ts. */
export const SCRIPTS = {
  first: { seed: 'golf-gold-25', moves: '0:u12 1:u34 0:d 0:s0 1:d 1:s5 0:d 0:s2 1:d 1:s5 0:t3 1:d 1:s2 0:t5 1:d 1:x 0:d 0:s4 1:t1' },
  level: { seed: 'golf-gold-7', moves: '0:u03 1:u15 0:d 0:x2 1:d 1:x3 0:t1 1:d 1:s3 0:d 0:s5 1:d 1:s4 0:d 0:s1 1:t0 0:d 0:s4 1:d 1:s2' },
} as const;
export type Script = keyof typeof SCRIPTS;

/** The position after the first `n` moves of a script, and the commit that comes next as `me` may see it. */
export function match(script: Script, n: number, me: Seat = 0, rules: Partial<GolfRules> = {}, headStart = false): { state: GolfState; next: GolfEvent[]; after: GolfState } {
  const { seed, moves } = SCRIPTS[script];
  const codes = moves.split(' ');
  let state = game.setup({ ...CLASSIC, ...rules }, { seed, n: 0 }, { firstSeat: 0, ...(headStart ? { headStart: { optionId: 'five-under', forSeat: 0 as Seat } } : {}) });
  const step = (code: string): { state: GolfState; events: GolfEvent[] } => game.apply(state, game.decode!(code.slice(2)), Number(code[0]) as Seat);
  for (const code of codes.slice(0, n)) state = step(code).state;
  const next = codes[n] ? step(codes[n]) : { state, events: [] };
  return { state, next: maskEvents(game, next.events, me), after: next.state };
}

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', solo = true, commitNo = 1, over = {}, log = () => undefined }: {
  state: GolfState; me?: Seat; id?: string; solo?: boolean; commitNo?: number; over?: Partial<Props>; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<GolfMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const legal = view.over ? [] : game.legalMoves(view, me);
  const interactive = over.interactive ?? legal.length > 0;
  const seat = (n: Seat): object => ({ seat: n, who: `m${n}`, name: NAMES[n], color: '', otter: null, isMe: n === me });
  const session = {
    matchId: id, mode: solo ? 'solo' : 'partner', seats: [seat(0), seat(1)], me, view, commitNo, busy: false, fair: { finalState: null, words: [] },
  } as unknown as TableSession<GolfState, GolfMove, GolfEvent>;
  return (
    <View
      session={session} view={view} me={me} legal={interactive ? legal : []} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m, o) => {
        log(o?.direct ? 'commit' : 'propose', game.encode!(m));
        if (interactive && !o?.direct) setProposed(m);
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
