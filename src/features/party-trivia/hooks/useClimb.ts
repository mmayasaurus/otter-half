// The Climb's two transports (a match, or a Moonpath room) and the one brain behind the board.
import { useCallback, useEffect, useRef, useState } from 'react';
import { rng } from '@/core/gamekit';
import type { Room } from '@/core/live';
import { IllegalMove } from '@/core/match/game';
import type { UseMatch } from '@/core/match';
import { ConflictError, OfflineError, now, useMe } from '@/core/sdk';
import { useComfort } from '@/kits/party-deck-kit';
import { MODULE_ID } from '../config';
import type { ClimbConfig } from '../game';
import { climbPeek, climbReduce, climbTurn, passTier } from '../logic/climb';
import { NoQuestions } from '../logic/draw';
import { touchesFence } from '../logic/step';
import type { ClimbMove, ClimbRoom, ClimbState, Difficulty, RoomState, Seat, StepItem } from '../logic/types';
import { keep, recall, stashed } from './store';
import type { Bank } from './useBank';

export type Act = (move: ClimbMove) => Promise<{ ok: true } | { ok: false; message: string }>;
export interface ClimbTransport { id: string; state: ClimbState; mySeat: Seat; act: Act }

export function useMatchAct(match: UseMatch<ClimbState, ClimbMove, ClimbConfig>): Act {
  const latest = useRef(match);
  latest.current = match;
  return useCallback(async (move) => {
    // The shell shows the kit's own words for whatever went wrong.
    const ok = await latest.current.play(move);
    return ok ? { ok: true } : { ok: false, message: '' };
  }, []);
}

/** Compare-and-set moves on the room document, with the same reducer the match uses. */
export function useRoomAct(roomId: string, room: Room<RoomState | null>, seat: Seat): Act {
  const latest = useRef(room);
  latest.current = room;
  return useCallback(async (move) => {
    try {
      await latest.current.update((s) => {
        const cur = s as ClimbRoom;
        if (!cur?.climb) throw new IllegalMove('The climb has not started yet.');
        const shuffle = rng(`${roomId}:${cur.climb.t}`);
        return { ...cur, touchedAt: now(), climb: climbReduce(cur.climb, move, seat, (list) => shuffle.shuffle(list)) };
      });
      return { ok: true };
    } catch (error) {
      if (error instanceof IllegalMove) return { ok: false, message: error.message };
      if (error instanceof OfflineError) return { ok: false, message: 'No connection just now. Your pick is kept; try again in a moment.' };
      if (error instanceof ConflictError) return { ok: false, message: 'The board changed while you were moving. Have another look.' };
      throw error;
    }
  }, [roomId, seat]);
}

export interface ClimbPlay {
  pick: number | null;
  choose(pick: number): void;
  busy: boolean;
  message: string;
  lock(): Promise<void>;
  move(move: ClimbMove): Promise<boolean>;
  /** The last answer is still on show; `next` puts it away. */
  outcome: ClimbState['last'] | null;
  next(): void;
  myTurn: boolean;
  /** I may not be shown this question. */
  hiddenForMe: boolean;
}

export function useClimbPlay({ id, state, mySeat, act }: ClimbTransport, bank: Bank): ClimbPlay {
  const me = useMe();
  const { myFences } = useComfort();
  const pickKey = `${MODULE_ID}.pick.${id}.${state.t}`;
  const seenKey = `${MODULE_ID}.seen.${id}.${me.id}`;
  const [picked, setPicked] = useState<{ key: string; pick: number } | null>(null);
  const [seen, setSeen] = useState(() => recall<number>('local', seenKey) ?? 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const working = useRef(false);

  const pick = picked?.key === pickKey ? picked.pick : recall<number>('session', pickKey);
  const usable = pick !== null && !state.hidden.includes(pick) ? pick : null;
  const myTurn = climbTurn(state) === mySeat;
  const hiddenForMe = touchesFence(state.q, myFences);

  const run = async (job: () => Promise<{ ok: true } | { ok: false; message: string }>): Promise<boolean> => {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    setMessage('');
    try {
      const done = await job();
      if (!done.ok) setMessage(done.message);
      return done.ok;
    } catch (error) {
      if (!(error instanceof NoQuestions)) console.error(`[${MODULE_ID}] climb move failed`, error);
      setMessage(error instanceof NoQuestions ? error.message : 'That did not go through. Try it once more.');
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  /** The question a move has to carry: drawn once, kept until a move with it is accepted. */
  const nextItem = (tier: Difficulty): Promise<StepItem> =>
    stashed(`${MODULE_ID}.next.${id}.${state.t}.${tier}`, () => bank.draw({ tier, seed: id }));
  const spent = (tier: Difficulty | undefined): void => { if (tier) keep('session', `${MODULE_ID}.next.${id}.${state.t}.${tier}`, null); };

  const lock = async (): Promise<void> => {
    if (usable === null) return;
    const { over, nextTier } = climbPeek(state, usable);
    const ok = await run(async () => act({ t: 'answer', pick: usable, ...(over ? {} : { next: await nextItem(nextTier!) }) }));
    if (ok) { spent(nextTier); keep('session', pickKey, null); }
  };

  // My turn to act on something I may not be shown: it goes back in the water, at no cost to the team.
  useEffect(() => {
    if (!myTurn || !hiddenForMe || bank.status !== 'ready') return;
    const tier = passTier(state);
    void run(async () => act({ t: 'pass', next: await nextItem(tier) })).then((ok) => { if (ok) spent(tier); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurn, hiddenForMe, state.t, state.phase, bank.status]);

  const answered = state.log.length;
  const outcome = state.last && answered > seen ? state.last : null;
  return {
    pick: usable, busy, message, lock, myTurn, hiddenForMe, outcome,
    choose: (value) => { setPicked({ key: pickKey, pick: value }); keep('session', pickKey, value); },
    move: (move) => run(() => act(move)),
    next: () => { setSeen(answered); keep('local', seenKey, answered); },
  };
}
