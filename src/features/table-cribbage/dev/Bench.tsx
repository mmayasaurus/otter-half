// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import { parseCards } from '@/kits/table-cards-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, game, type CribEvent, type CribMove, type CribRules, type CribState } from '../rules';
import { View } from '../View';

export type Props = ViewProps<CribState, CribMove, CribEvent>;
export const NAMES: [string, string] = ['Sam', 'Robin'];
const p = parseCards;

export const fresh = (rules: Partial<CribRules> = {}, dealer: Seat = 0): CribState => game.setup({ ...CLASSIC, ...rules }, { seed: 'bench', n: 0 }, { firstSeat: dealer });

/** Mid-deal: seat 0 leads, seat 1 deals. */
export function table(non: string, dealer: string, cut: string, crib: string, scores: [number, number] = [38, 44], rules: Partial<CribRules> = {}): CribState {
  const four = p(crib);
  return {
    ...fresh(rules, 1), phase: 'play', turn: 0, hand: [p(non), p(dealer)], kept: [p(non), p(dealer)], laid: [four.slice(0, 2), four.slice(2)],
    cut: p(cut)[0]!, turned: true, scores, head: [...scores],
  };
}

/** Plays a script of codes ("7H", "g", "c:03"). */
export function run(s: CribState, script: string): { s: CribState; events: CribEvent[] } {
  let events: CribEvent[] = [];
  for (const word of script.split(' ').filter(Boolean)) {
    const due = game.toMove(s);
    const move: CribMove = word.includes(':') ? game.decode!(word) as CribMove : word === 'g' ? { t: 'go' } : { t: 'play', card: p(word)[0]! };
    const r = game.apply(s, move, due === 'both' ? 0 : due!);
    s = r.state;
    events = r.events;
  }
  return { s, events };
}

/** Lays the first card that fits until the deal is counted. The deal before the last move comes along for playback. */
export function finish(s: CribState): { before: CribState; s: CribState; events: CribEvent[]; seat: Seat } {
  for (;;) {
    const seat = s.turn!;
    const r = game.apply(s, game.legalMoves(s, seat)[0]!, seat);
    if (r.state.phase !== 'play') return { before: s, s: r.state, events: r.events, seat };
    s = r.state;
  }
}

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', over = {}, log = () => undefined }: {
  state: CribState; me?: Seat; id?: string; over?: Partial<Props>; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<CribMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const due = game.toMove(view);
  const interactive = over.interactive ?? (due === me || due === 'both');
  const seat = (n: Seat): object => ({ seat: n, who: `m${n}`, name: NAMES[n], color: '', otter: null, isMe: n === me });
  const session = {
    matchId: id, mode: 'partner', seats: [seat(0), seat(1)], me, view, busy: false, online: true, commitNo: state.pile.length,
  } as unknown as Props['session'] & TableSession<CribState, CribMove, CribEvent>;
  return (
    <View
      session={session} view={view} me={me} legal={interactive ? game.legalMoves(view, me) : []} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m, o) => {
        log(o?.direct ? 'direct' : 'propose', game.encode!(m));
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
