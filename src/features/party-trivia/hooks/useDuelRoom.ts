// A live Duel from one phone's side: the shared room, my sealed answer, and the steps that happen by themselves.
import { useEffect, useMemo, useRef, useState } from 'react';
import { countdownStart, useSealedRound, useSyncedClock, type Room } from '@/core/live';
import { ConflictError, OfflineError, now, useMe } from '@/core/sdk';
import { toast } from '@/core/ui';
import { useComfort } from '@/kits/party-deck-kit';
import { COUNTDOWN_MS, DUEL_ROUNDS, LEAD_MS, MODULE_ID, WASHED_MS } from '../config';
import { NoQuestions } from '../logic/draw';
import {
  autoNextAt, driverDue, duelReduce, isWashed, makeOffer, needsTideBreaker, partnerOverdue, pointsFor, roomClosed, tierOfRound,
  timeoutAnswer, windowOf, type DuelAction,
} from '../logic/duel';
import { COLL } from '../logic/plan';
import { touchesFence } from '../logic/step';
import type { CategoryId, Difficulty, DuelRoom, LiveAnswer, RoomState, Seat } from '../logic/types';
import { stashed } from './store';
import type { Bank } from './useBank';

export interface DuelPlay {
  seat: Seat;
  /** Server time, refreshed a few times a second while the duel runs. */
  at: number;
  mine: LiveAnswer | null;
  iAnswered: boolean;
  theyAnswered: boolean;
  /** Both answers by seat, once both exist. */
  answers: [LiveAnswer, LiveAnswer] | null;
  points: [number, number];
  washed: boolean;
  paused: boolean;
  closed: boolean;
  revealedAt: number | null;
  picking: CategoryId | null;
  moving: boolean;
  hiddenForMe: boolean;
  pickCategory(cat: CategoryId): void;
  answer(value: { pick: number } | { n: number }): void;
  next(): void;
  close(): Promise<void>;
}

export function useDuelRoom(id: string, room: Room<RoomState | null>, state: DuelRoom, bank: Bank): DuelPlay {
  const me = useMe();
  const { myFences } = useComfort();
  const seat: Seat = state.seats[0] === me.id ? 0 : 1;
  const running = state.phase !== 'done' && state.phase !== 'closed';
  const at = useSyncedClock(4, running);
  const sealed = useSealedRound<LiveAnswer>(COLL.answers, state.phase === 'question' ? room.roundKey : null);
  const [picking, setPicking] = useState<CategoryId | null>(null);
  const [moving, setMoving] = useState(false);
  const working = useRef(false);

  const answers = useMemo<[LiveAnswer, LiveAnswer] | null>(() => {
    if (!sealed.revealed || !sealed.mine || !sealed.theirs) return null;
    return seat === 0 ? [sealed.mine, sealed.theirs] : [sealed.theirs, sealed.mine];
  }, [sealed.revealed, sealed.mine, sealed.theirs, seat]);
  const washed = !!answers && isWashed(state, answers);
  const points = answers && !washed ? pointsFor(state, answers) : [0, 0] as [number, number];

  // When things became true on this phone: the reveal, and both of us being ready.
  const marks = useRef<{ reveal: string; revealAt: number; readyAt: number | null }>({ reveal: '', revealAt: 0, readyAt: null });
  if (answers && marks.current.reveal !== room.roundKey) marks.current = { ...marks.current, reveal: room.roundKey, revealAt: now() };
  const bothReady = state.phase === 'lobby' && room.ready.both;
  if (!bothReady) marks.current.readyAt = null;
  else marks.current.readyAt ??= now();
  const revealedAt = answers ? marks.current.revealAt : null;

  const pure = (action: DuelAction) => (s: RoomState | null): RoomState | null => (s?.kind === 'duel' ? duelReduce(s, action) : s);

  /** One step at a time from this phone. A lost race is fine: the other phone did the same thing. */
  const run = async (tapped: boolean, job: () => Promise<unknown>): Promise<void> => {
    if (working.current) return;
    working.current = true;
    setMoving(true);
    try {
      await job();
    } catch (error) {
      if (error instanceof ConflictError) return;
      if (error instanceof NoQuestions) toast(error.message);
      else if (error instanceof OfflineError) { if (tapped) toast('No connection just now. This picks up when you are back.'); }
      else {
        console.error(`[${MODULE_ID}] a duel step failed`, error);
        if (tapped) toast('That did not go through. Try it once more.');
      }
    } finally {
      working.current = false;
      setMoving(false);
    }
  };

  const offerFor = (roundNo: number): CategoryId[] =>
    makeOffer(state.seed, roundNo, bank.fresh(tierOfRound(roundNo)), bank.enabled, state.chosen);
  const start = (): Promise<unknown> => {
    const t = now();
    return room.nextRound(pure({ t: 'start', at: t, startAt: countdownStart(t, COUNTDOWN_MS), offer: offerFor(1) }));
  };
  const choose = async (cat: CategoryId): Promise<unknown> => {
    const { roundNo } = state;
    const item = await stashed(`${MODULE_ID}.live.${room.roundKey}.${cat}`, () => bank.draw({ tier: tierOfRound(roundNo), cat, seed: id }));
    const t = now();
    return room.update(pure({ t: 'pick', at: t, roundNo, cat, item, openAt: countdownStart(t, LEAD_MS) }));
  };
  const replace = async (): Promise<unknown> => {
    const { roundNo, item: old, cat } = state;
    const tier = tierOfRound(roundNo);
    const item = await stashed(`${MODULE_ID}.live.${room.roundKey}.again`, () => bank.draw({ tier, ...(cat && tier !== 'n' ? { cat } : {}), seed: id }));
    const t = now();
    return room.nextRound(pure({ t: 'replace', at: t, roundNo, itemId: old!.id, item, openAt: countdownStart(t, LEAD_MS) }));
  };
  const commit = async (): Promise<unknown> => {
    if (!answers) return undefined;
    const { roundNo } = state;
    const more = roundNo < DUEL_ROUNDS ? { offer: offerFor(roundNo + 1) }
      : needsTideBreaker(state, answers)
        ? { tb: { item: await stashed(`${MODULE_ID}.live.${room.roundKey}.tb`, () => bank.draw({ tier: 'n', seed: id })), openAt: 0 } } : {};
    const t = now();
    if ('tb' in more && more.tb) more.tb.openAt = countdownStart(t, LEAD_MS);
    return room.nextRound(pure({ t: 'commit', at: t, roundNo, itemId: state.item!.id, answers, ...more }));
  };

  const hiddenForMe = !!state.item && touchesFence(state.item, myFences);
  const paused = partnerOverdue(state, at, sealed.theyAnswered) && sealed.iAnswered;
  const closed = roomClosed(state, at);

  // Everything that happens without a tap, checked as the clock moves on.
  useEffect(() => {
    if (!running || closed || room.loading || sealed.loading) return;
    const t = now();
    if (state.phase === 'question' && !sealed.iAnswered && state.openAt !== undefined && t >= state.openAt) {
      const auto: LiveAnswer | null = hiddenForMe ? { pick: null, ms: 0, pass: true } : timeoutAnswer(state, t);
      if (auto) { void sealed.submit(auto).catch((error: unknown) => console.warn(`[${MODULE_ID}] an answer will be sent again`, error)); return; }
    }
    if (bank.status !== 'ready' || working.current) return;
    const due = (when: number): boolean => t >= driverDue(when, seat);
    if (state.phase === 'lobby' && marks.current.readyAt !== null && due(marks.current.readyAt)) void run(false, start);
    else if (state.phase === 'pick' && state.pickBy !== undefined && due(state.pickBy) && state.offer?.[0]) {
      const first = state.offer[0];
      void run(false, () => choose(first));
    } else if (answers && revealedAt !== null) {
      if (washed) { if (due(revealedAt + WASHED_MS)) void run(false, replace); }
      else if (due(autoNextAt(state, revealedAt))) void run(false, commit);
    }
    // `at` is the pulse; everything else is read fresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, running, closed, bank.status, room.loading, sealed.loading]);

  return {
    seat, at, mine: sealed.mine, iAnswered: sealed.iAnswered, theyAnswered: sealed.theyAnswered, answers, points, washed, paused, closed,
    revealedAt, picking, moving, hiddenForMe,
    pickCategory: (cat) => { setPicking(cat); void run(true, () => choose(cat)).finally(() => setPicking(null)); },
    answer: (value) => {
      const window = windowOf(state.pace, state.roundNo);
      const spent = Math.max(0, now() - (state.openAt ?? now()));
      void sealed.submit({ ...value, ms: Math.round(window ? Math.min(window, spent) : spent) } as LiveAnswer)
        .catch((error: unknown) => { console.error(`[${MODULE_ID}] could not lock in`, error); toast('That did not lock in. Give it another try.'); });
    },
    next: () => void run(true, commit),
    close: async () => { await run(true, () => room.update(pure({ t: 'close', at: now() }))); },
  };
}

export const tierWord = (roundNo: number): Difficulty => (tierOfRound(roundNo) === 'n' ? 2 : tierOfRound(roundNo)) as Difficulty;
