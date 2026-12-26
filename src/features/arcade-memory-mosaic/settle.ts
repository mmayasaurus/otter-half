// The paperwork after the last piece (spec 4.7), wherever a finished table is in view: the board, its lobby row, the
// gallery. The phone that placed the last piece does it at once, so the feed names the right partner; the other phone
// steps in only when nothing has happened for ten seconds.
import { useEffect, useRef, useState } from 'react';
import { useCollection, useConnection } from '@/core/sdk';
import { SEEN, finishOwed, finishPuzzle, payOwed } from './data';
import type { Puzzle, Seats } from './data';
import { planFinish } from './logic/board';
import type { Board } from './logic/board';
import { settleDelay } from './logic/finish';
import type { SeenDoc } from './types';

const RETRY_MS = 4000;

export interface SettleInput {
  puzzle: Puzzle | undefined;
  board: Board;
  seats: Seats;
  partnerHere: boolean;
  /** Runs right before the write: hand in the last seconds of the stopwatch. */
  before?: () => void;
}

export function useSettle({ puzzle, board, seats, partnerHere, before }: SettleInput): void {
  const { online } = useConnection();
  const latest = useRef({ board, seats, partnerHere, before });
  useEffect(() => {
    latest.current = { board, seats, partnerHere, before };
  });
  const [tries, setTries] = useState(0);
  const id = puzzle?.id;
  const active = puzzle?.data.status === 'active';
  const doneBy = planFinish(board)?.doneBy;
  const { mySeat } = seats;
  useEffect(() => {
    if (!id || doneBy === undefined || !online || !(active || finishOwed(id))) return undefined;
    let gone = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (): void => {
      const now = latest.current;
      now.before?.();
      finishPuzzle(id, now.board, now).catch(() => {
        if (!gone) timer = setTimeout(() => setTries((k) => k + 1), RETRY_MS);
      });
    };
    timer = setTimeout(settle, active ? settleDelay(doneBy, mySeat) : 0);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [id, active, doneBy, online, mySeat, tries]);
}

/** Pays my Shells for finishes I have seen, now or whenever the server is back. Mounted once, by the app root. */
export function useOwedShells({ mySeat }: Seats): void {
  const { docs } = useCollection<SeenDoc>(SEEN);
  const { online } = useConnection();
  const paying = useRef(new Set<string>());
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!online) return;
    const mine = `.${mySeat}`;
    for (const { id, data } of docs) {
      if (!data?.owed || !id.endsWith(mine) || paying.current.has(id)) continue;
      paying.current.add(id);
      payOwed(id.slice(0, -mine.length), mySeat, data.owed).then(
        () => paying.current.delete(id),
        () => setTimeout(() => {
          paying.current.delete(id);
          setTries((k) => k + 1);
        }, RETRY_MS),
      );
    }
  }, [docs, online, mySeat, tries]);
}
