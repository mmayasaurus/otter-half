// Watching the last turn of the shared well: by itself the first time this phone meets it, and again on request.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPref, setPref } from '@/core/prefs';
import type { Doc } from '@/core/sdk';
import { beforeLast, type CoopState, type WellDoc } from './coop';
import { replayDriver, type ReplayDriver } from './coopDriver';
import { GAME_ID } from './rules';

export const SEEN_PREF = `${GAME_ID}.seen`;

/** The last turn this phone has watched, so a replay starts by itself only once. */
export const turnId = (doc: Doc<WellDoc>): string => `${doc.id}/${doc.data.turnNo}`;
export const wasSeen = (doc: Doc<WellDoc>): boolean => getPref<string>(SEEN_PREF, '') === turnId(doc);

export interface Replay {
  driver: ReplayDriver | null;
  /** The well as the replay has it right now, for the title and the strip; null when nothing plays. */
  state: CoopState | null;
  watch: () => void;
  stop: () => void;
  /** What to do when a replay has played to its end (not when it is skipped). */
  onEnd: (cb: () => void) => void;
}

/** The replay of the last turn, or nothing when there is none to watch. */
export function useReplay(doc: Doc<WellDoc>, auto: boolean): Replay {
  const before = useMemo(() => beforeLast(doc.data), [doc.data]);
  // Before `make`: the first replay is made while this very hook runs for the first time.
  const [state, setState] = useState<CoopState | null>(before);
  const ended = useRef<() => void>(() => undefined);
  const make = useCallback((): ReplayDriver | null => {
    if (!before || !doc.data.last) return null;
    return replayDriver(before, doc.data.last.actions, {
      onChange: setState,
      onDone: () => {
        setDriver(null);
        ended.current();
      },
    });
  }, [before, doc.data.last]);
  const [driver, setDriver] = useState<ReplayDriver | null>(() => (auto ? make() : null));
  const seen = turnId(doc);
  useEffect(() => setPref(SEEN_PREF, seen), [seen]);
  return {
    driver, state: driver ? state : null,
    watch: () => {
      setState(before);
      setDriver(make());
    },
    stop: () => setDriver(null),
    onEnd: useCallback((cb: () => void) => {
      ended.current = cb;
    }, []),
  };
}
