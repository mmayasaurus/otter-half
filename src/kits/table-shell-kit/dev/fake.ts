// A hand-made session for the gallery and the unit tests: every field can be set, every call is recorded.
import { DEFAULT_OTTER_LOOK } from '@/core/ui';
import type { SeatInfo, TableEvent, TableGame, TableSession } from '@/kits/table-core-kit';

export type Fake<S = any, M = any, E = any> = TableSession<S, M, E> & { calls: string[] };

export const seat = (n: 0 | 1, over: Partial<SeatInfo> = {}): SeatInfo => ({
  seat: n, who: n === 0 ? 'm-sam' : 'm-robin', name: n === 0 ? 'Sam' : 'Robin', color: n === 0 ? '#2f8f83' : '#d9704f',
  otter: { ...DEFAULT_OTTER_LOOK, fur: n === 0 ? '#8a5a3c' : '#6b7a8f', accessory: n === 0 ? 'scarf' : 'glasses' }, isMe: n === 0, ...over,
});
export const TIDE_SEAT: Partial<SeatInfo> = { who: 'tide', name: 'The Tide', otter: null };

export function fakeSession<S, M, E extends TableEvent>(game: TableGame<S, M, E, any>, view: S, over: Partial<TableSession<S, M, E>> = {}): Fake<S, M, E> {
  const calls: string[] = [];
  const note = (name: string) => (...args: unknown[]): Promise<never> => {
    calls.push([name, ...args.map((a) => JSON.stringify(a))].join(' '));
    return Promise.resolve(undefined as never);
  };
  const toMove = over.toMove === undefined ? game.toMove(view) : over.toMove;
  const me = over.me ?? 0;
  const myTurn = over.myTurn ?? (toMove === me || toMove === 'both');
  const seats: [SeatInfo, SeatInfo] = over.seats ?? [seat(0), seat(1)];
  return {
    phase: 'active', matchId: 'match-1', game: game.id, mode: 'partner', rules: {}, tags: {}, seats, me, view, toMove, myTurn,
    legal: myTurn ? game.legalMoves(view, me) : [], commitNo: 0, scores: game.scores?.(view), outcome: null, calledOff: false, online: true, busy: false,
    catchUp: null, justPlayed: null, canUndo: 'no', asking: null, canOfferDraw: true, partnerHere: false, ghost: null, notice: null,
    fair: { words: ['kelp', 'lantern', 'cove', 'pebble'], verify: () => Promise.resolve({ ok: true, commitsChecked: 37 }) },
    markSeen: () => void calls.push('markSeen'), sendGhost: (m) => void calls.push(`ghost ${JSON.stringify(m)}`), dismissNotice: () => void calls.push('dismissNotice'),
    play: note('play'), undo: note('undo'), askTakeback: note('askTakeback'), answerTakeback: note('answerTakeback'), offerDraw: note('offerDraw'),
    answerDraw: note('answerDraw'), resign: note('resign'), shelve: note('shelve'), unshelve: note('unshelve'), react: note('react'), rematch: note('rematch'),
    history: () => Promise.resolve([]), stateAt: () => Promise.resolve(view),
    describe: (e) => game.describe?.(e, [seats[0].name, seats[1].name]) ?? e.t, calls, ...over,
  };
}
