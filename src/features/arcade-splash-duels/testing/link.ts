// A scripted versus link: the test is the referee and the partner. It follows the kit's contract: a new seed per round,
// the next countdown at once after both results, `send` only inside a round.
import { useSyncExternalStore } from 'react';
import type { LinkStatus, VersusLink } from '@/kits/arcade-kit';
import { AVERY, BLAKE } from './raft';

type Winner = string;
interface State {
  status: LinkStatus; seed: number; startAt?: number; rounds: { winner?: Winner; void?: boolean }[];
  partnerView?: unknown; partnerResult?: { score: number; survived: boolean }; winner?: Winner;
}
const start = (): State => ({ status: 'waiting', seed: 0, rounds: [] });
let state = start();
let view: unknown;
let seeds = 1000;
const watchers = new Set<() => void>();
const heard = new Set<(event: unknown) => void>();
export const sent: unknown[] = [];
export const mine: { score: number }[] = [];

function set(next: Partial<State>): void {
  state = { ...state, ...next };
  view = undefined;
  for (const cb of [...watchers]) cb();
}
const wins = (id: string): number => state.rounds.filter((r) => r.winner === id).length;
const calls = {
  sharedNow: () => Date.now(),
  setReady: () => undefined,
  send: (event: unknown) => void sent.push(event),
  onEvent: (cb: (event: unknown) => void) => {
    heard.add(cb);
    return () => {
      heard.delete(cb);
    };
  },
  publishView: () => undefined,
  finishRound: (r: { score: number }) => void mine.push(r),
  rematch: () => set({ status: 'waiting', rounds: [], winner: undefined }),
  leave: () => set({ status: 'idle' }),
};

export const referee = {
  reset(): void {
    state = start();
    view = undefined;
    sent.length = 0;
    mine.length = 0;
  },
  countdown(leadMs: number): void {
    set({ status: 'countdown', seed: ++seeds, startAt: Date.now() + leadMs, partnerView: undefined, partnerResult: undefined });
  },
  go: () => set({ status: 'playing' }),
  partnerView: (partnerView: unknown) => set({ partnerView }),
  partnerDone: (score: number) => set({ partnerResult: { score, survived: true } }),
  /** Both results are in: the next countdown, or the end. */
  close(winner: Winner): void {
    state = { ...state, rounds: [...state.rounds, { winner }] };
    const over = Math.max(wins(AVERY.id), wins(BLAKE.id)) === 3 || state.rounds.length === 5;
    if (over) set({ status: 'ended', startAt: undefined, partnerResult: undefined, winner: wins(AVERY.id) > wins(BLAKE.id) ? AVERY.id : BLAKE.id });
    else referee.countdown(5000);
  },
  seed: () => state.seed,
  hear: (event: unknown) => {
    for (const cb of [...heard]) cb(event);
  },
};

export function useVersusLink(): VersusLink<unknown, unknown> {
  return useSyncExternalStore((cb) => {
    watchers.add(cb);
    return () => {
      watchers.delete(cb);
    };
  }, () => {
    view ??= { ...calls, ...state, series: { myWins: wins(AVERY.id), partnerWins: wins(BLAKE.id), need: 3, winner: state.winner } };
    return view as VersusLink<unknown, unknown>;
  });
}
