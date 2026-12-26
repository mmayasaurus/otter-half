// The lobby's lists (spec 4.9): play-kit knows the sessions, my view documents know what I have been through.
import { useMemo } from 'react';
import { useCollection } from '@/core/sdk';
import { MAX_BANKED, useModuleSessions, useSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { MARKS, MODULE_ID } from '../config';
import { bucketOf } from '../logic/flow';
import type { Bucket } from '../logic/flow';
import { unbox } from '../logic/types';
import type { OpenMarks } from '../logic/types';
import { usePair } from './usePair';
import { useMyViews } from './useViews';

export type Mode = 'buoy' | 'echo';
export type WaveSessions = Record<Bucket, PartySession[]> & {
  /** False until the first load has settled: do not decide anything on an empty list before that. */
  ready: boolean;
  canBank: boolean;
  resumeOf: (mode: Mode) => PartySession | undefined;
};

export function useWaveSessions(): WaveSessions {
  const lists = useModuleSessions(MODULE_ID);
  const { me, partner } = usePair();
  const { bySession, loading } = useMyViews();
  const marks = useCollection<OpenMarks>(MARKS).docs;
  const settled = useSession('-').status === 'missing'; // no such session: the hook says so once the list has loaded
  return useMemo(() => {
    const open = new Map(marks.map((d) => [d.id, unbox(d.data.m)]));
    const all = new Map([lists.forMe, lists.mineWaiting, lists.toReveal, lists.resumable, lists.recent].flat().map((s) => [s.id, s]));
    const out: Record<Bucket, PartySession[]> = { done: [], toReveal: [], forMe: [], resume: [], floating: [] };
    for (const s of [...all.values()].sort((x, y) => x.createdAt - y.createdAt)) {
      out[bucketOf(s, me.id, partner?.id ?? null, bySession.get(s.id), open.get(s.id))].push(s);
    }
    out.done.reverse();
    return {
      ...out, ready: settled && !loading, canBank: lists.canBank && out.floating.length < MAX_BANKED,
      resumeOf: (mode) => out.resume.find((s) => s.mode === mode),
    };
  }, [lists, me.id, partner, bySession, marks, loading, settled]);
}
