// Binds a Stage to a match on a React screen.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { DuelState, SeatNo } from '../rules/duel';
import { Stage, type StageEvents, type StageView } from './stage';

export interface SharedBoardInput {
  state: DuelState;
  moveCount: number;
  mySeat: SeatNo | null;
  replays: boolean;
  seenTurn: number;
  /** The deal card is up: show the first board, play nothing yet. */
  held: boolean;
  events: StageEvents;
}

export function useSharedBoard(input: SharedBoardInput): { stage: Stage; view: StageView } {
  const { state, moveCount, held, replays } = input;
  const latest = useRef(input.events);
  useLayoutEffect(() => { latest.current = input.events; });
  const [stage] = useState(() => new Stage({ state, moveCount }, {
    mySeat: input.mySeat, replays, seenTurn: input.seenTurn,
    events: {
      onGain: (e) => latest.current.onGain?.(e),
      onTurnShown: (e) => latest.current.onTurnShown?.(e),
      onFinish: () => latest.current.onFinish?.(),
      onMismatch: () => latest.current.onMismatch?.(),
    },
  }));
  useEffect(() => stage.sync({ state, moveCount }), [stage, state, moveCount]);
  useEffect(() => {
    if (held) return undefined;
    stage.start();
    return () => stage.stop();
  }, [stage, held]);
  return { stage, view: useSyncExternalStore(stage.subscribe, stage.get, stage.get) };
}
