// The View without the shell, in positions that would take a while to reach by hand. For the demo page and the tests.
import { useState, type ReactElement } from 'react';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import { SUITS, freshDeck, parseCards, type Suit } from '@/kits/table-cards-kit';
import type { ConfirmPolicy, ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, encode, game } from '../rules';
import type { CrazyEvent, CrazyMove, CrazyState } from '../rules';
import { View } from '../View';

export type Props = ViewProps<CrazyState, CrazyMove, CrazyEvent>;
export const NAMES: [string, string] = ['Sam', 'Robin'];

export interface Position extends Partial<Omit<CrazyState, 'pile' | 'stock' | 'hands' | 'rules'>> {
  mine: string;
  /** How many cards Robin holds, or which. */
  theirs?: number | string;
  pile: string;
  stock?: number;
  by?: Seat;
  length?: 'single' | '50' | '100';
}

/** A position from codes. The rest of the deck fills the other hand and the stock. */
export function position({ mine, theirs = 7, pile, stock = 20, by, length = '100', ...rest }: Position): CrazyState {
  const hand = parseCards(mine);
  const laid = parseCards(pile);
  const known = typeof theirs === 'string' ? parseCards(theirs) : null;
  const others = freshDeck().filter((c) => ![...hand, ...laid, ...(known ?? [])].includes(c));
  const other = known ?? others.splice(0, theirs as number);
  const suit: Suit = rest.suit ?? SUITS[Math.floor(laid[laid.length - 1]! / 13)]!;
  return {
    ...game.setup({ ...CLASSIC, length }, { seed: 'bench', n: 0 }, { firstSeat: 0 }), drew: [1, 2], eights: [1, 1],
    ...rest, hands: [hand, other], pile: laid, stock: others.slice(0, stock), suit, named: by !== undefined, namedBy: by ?? null,
  };
}

/** Just enough of the shell to try the View: it keeps the proposal and forgets nothing else. */
export function Bench({ state, me = 0, id = 'bench', policy = 'preview', over = {}, tide, log = () => undefined }: {
  state: CrazyState; me?: Seat; id?: string; policy?: ConfirmPolicy; over?: Partial<Props>; tide?: Seat; log?(what: string, detail?: string): void;
}): ReactElement {
  const [proposed, setProposed] = useState<CrazyMove | null>(null);
  const view = over.view ?? game.viewFor!(state, me);
  const interactive = over.interactive ?? game.toMove(view) === me;
  const seat = (n: Seat): object => ({ seat: n, who: n === tide ? 'tide' : `m${n}`, name: NAMES[n], color: '', otter: null, isMe: n === me });
  const session = { matchId: id, mode: 'partner', seats: [seat(0), seat(1)], me, view, busy: false } as unknown as Props['session'] & TableSession<CrazyState, CrazyMove, CrazyEvent>;
  return (
    <View
      session={session} view={view} me={me} legal={interactive ? game.legalMoves(view, me) : []} interactive={interactive} playing={null} onPlayed={() => log('played')}
      propose={(m, o) => {
        log('propose', `${encode(m)}${o?.direct ? '!' : ''}`);
        if (interactive && !o?.direct) setProposed(m);
      }}
      proposed={proposed}
      cancel={() => {
        log('cancel');
        setProposed(null);
      }}
      ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints why={(line) => log('why', line)} say={(line) => log('say', line)}
      phase={view.phase === 'over' ? 'over' : interactive ? 'play' : 'waiting'} names={NAMES} lastEvents={null}
      policyFor={(m) => (game.reveals!(view, m) ? 'explicit' : policy)} {...over}
    />
  );
}
