// The first look at a revealed round: the reel once per phone, and behind it the summary, rewards and tidying up.
// Each of those is once-only by itself, so a revisit or a reconnect may simply repeat them.
import { useEffect, useRef, useState } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { db, now, useConnection } from '@/core/sdk';
import { COLL } from '../config';
import type { FlotsamEntry, RunDoc, UntangleEntry } from '../logic/types';
import { runIdOf } from '../logic/views';
import { rememberHaul, sawHaul } from './local';
import { extra, saveSummary, type RoundRef } from './rounds';

export type Stage = 'loading' | 'reel' | 'page';

export interface RevealOptions {
  ref: RoundRef;
  mine: FlotsamEntry | UntangleEntry;
  theirs: FlotsamEntry | UntangleEntry;
  markSeen(): void;
  /** Tells the platform; answers with the Pearls it earned. */
  report(): Promise<number>;
}

export function useReveal({ ref, mine, theirs, markSeen, report }: RevealOptions): { stage: Stage; watched(): void; replay?: () => void } {
  const still = useReducedMotion();
  const { online } = useConnection();
  const { roundId, me } = ref;
  const [stage, setStage] = useState<Stage>('loading');
  useEffect(() => {
    let live = true;
    void sawHaul(roundId).then((seen) => live && setStage(seen || still ? 'page' : 'reel'));
    return () => {
      live = false;
    };
  }, [roundId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => markSeen(), [roundId, online]); // eslint-disable-line react-hooks/exhaustive-deps

  // One after the other. Rewards announce themselves, so they wait until the reel has had its moment.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const page = stage === 'page';
  useEffect(() => {
    queue.current = queue.current.then(async () => {
      await extra('the summary', () => saveSummary(ref, mine, theirs));
      if (!page) return;
      const id = runIdOf(roundId, me.id);
      const run = db.get<RunDoc>(COLL.runs, id)?.data;
      if (run && run.seenAt === undefined) await extra('marking it seen', () => db.merge<RunDoc>(COLL.runs, id, { seenAt: now() }));
      if (online) {
        await extra('the report', async () => {
          if ((await report()) > 0) sfx.play('pearl');
        });
      }
    });
  }, [roundId, online, page]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    stage,
    watched() {
      setStage('page');
      void rememberHaul(roundId);
    },
    replay: still ? undefined : () => setStage('reel'),
  };
}
