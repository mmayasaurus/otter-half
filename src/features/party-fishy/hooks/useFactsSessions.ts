// The rounds in the lobby (spec 4.11): play-kit knows the sessions, my view documents know what I have finished.
import { useMemo } from 'react';
import { useModuleSessions, useSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { countFor, factsBucket } from '../logic/flow';
import type { FactsBucket, FactsFlowInput } from '../logic/flow';
import type { FactsSession } from '../logic/types';
import { usePair } from './usePair';
import { useMyViews } from './useViews';

export interface RoundItem {
  session: FactsSession;
  /** Facts waiting for me at the stage the round is in; fakes I have sealed for a round I began. */
  count: number;
}
export type FactsSessions = Record<FactsBucket, RoundItem[]> & {
  /** False until the first load has settled: do not decide anything on an empty list before that. */
  ready: boolean;
  canBank: boolean;
  /** Rounds I started that my partner has not touched, for "2 rounds sealed and floating". */
  banked: RoundItem[];
};

export function useFactsSessions(): FactsSessions {
  const lists = useModuleSessions(MODULE_ID);
  const { me, partner } = usePair();
  const { byThing: views, loading } = useMyViews();
  const settled = useSession('-').status === 'missing'; // no such session: the hook says so once the list has loaded
  return useMemo(() => {
    const all = new Map<string, PartySession>([lists.forMe, lists.mineWaiting, lists.toReveal, lists.resumable, lists.recent].flat().map((s) => [s.id, s]));
    const out: Record<FactsBucket, RoundItem[]> = { done: [], reveal: [], lineup: [], write: [], resume: [], floating: [] };
    for (const s of [...all.values()].filter((x) => x.mode === 'facts').sort((x, y) => x.createdAt - y.createdAt)) {
      const session = s as FactsSession;
      const n = session.config.facts.length;
      const input: Omit<FactsFlowInput, 'keepGoing'> = {
        n, flow: session.config.flow, mine: session.sealed[me.id] ?? [], theirs: partner ? session.sealed[partner.id] ?? [] : [],
        watched: session.watched[me.id] ?? [], finished: views.get(s.id)?.finishedAt !== undefined, ended: session.finishedAt !== undefined,
      };
      const bucket = factsBucket({ ...input, archived: s.status === 'archived' });
      const count = bucket === 'lineup' ? countFor('pick', input) : bucket === 'write' ? countFor('write', input) : input.mine.filter((i) => i < n).length;
      out[bucket].push({ session, count });
    }
    out.done.reverse();
    const banked = out.floating.filter(({ session: s }) => s.createdBy === me.id);
    return { ...out, ready: settled && !loading, canBank: lists.canBank, banked };
  }, [lists, me.id, partner, views, loading, settled]);
}
