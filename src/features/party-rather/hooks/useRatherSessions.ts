// The lobby's lists (spec 4.7): play-kit knows the sessions, my view documents know what I have finished.
import { useMemo } from 'react';
import { useModuleSessions, useSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { bucketOf } from '../logic/flow';
import type { Bucket } from '../logic/flow';
import { usePair } from './usePair';
import { useMyViews } from './useViews';

export type Mode = 'dilemmas' | 'split-second';
export type RatherSessions = Record<Bucket, PartySession[]> & {
  /** False until the first load has settled: do not decide anything on an empty list before that. */
  ready: boolean;
  canBank: boolean;
  resumeOf: (mode: Mode) => PartySession | undefined;
};

export function useRatherSessions(): RatherSessions {
  const lists = useModuleSessions(MODULE_ID);
  const { me, partner } = usePair();
  const { bySession, loading } = useMyViews();
  const settled = useSession('-').status === 'missing'; // no such session: the hook says so once the list has loaded
  return useMemo(() => {
    const all = new Map([lists.forMe, lists.mineWaiting, lists.toReveal, lists.resumable, lists.recent].flat().map((s) => [s.id, s]));
    const out: Record<Bucket, PartySession[]> = { done: [], toReveal: [], forMe: [], resume: [], floating: [] };
    for (const s of [...all.values()].sort((x, y) => x.createdAt - y.createdAt)) {
      out[bucketOf(s, me.id, partner?.id ?? null, bySession.get(s.id))].push(s);
    }
    out.done.reverse();
    return {
      ...out, ready: settled && !loading, canBank: lists.canBank,
      resumeOf: (mode) => out.resume.find((s) => s.mode === mode),
    };
  }, [lists, me.id, partner, bySession, loading, settled]);
}
