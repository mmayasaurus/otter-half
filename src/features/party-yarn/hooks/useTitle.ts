// The sealed pair of titles: one play-kit session with one step per told yarn (spec 4.7).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConnection, useMe } from '@/core/sdk';
import { PartyError, createSession, handoffSessionId, useSealedStep, useSession } from '@/kits/party-play-kit';
import type { SealedStep } from '@/kits/party-play-kit';
import { ID } from '../config';
import type { MetaDoc, TitleInfo, Yarn } from '../logic/types';

export interface TitleConfig { v: 1; matchId: string }
export interface TitleAnswer { text: string }

export const titleSessionId = (yarn: Pick<Yarn, 'id' | 'config'>): string => (
  yarn.config.launch ? handoffSessionId(yarn.config.launch) : `yt.${yarn.id}`);
export const titleSession = (matchId: string, quiet: boolean) => ({
  moduleId: ID, mode: 'title', pace: 'async' as const, reveal: 'per-step' as const,
  config: { v: 1, matchId } satisfies TitleConfig, steps: [{ matchId }], quiet,
});

export interface Titles {
  sid: string;
  ready: boolean;
  /** The step is there to be sealed. */
  open: boolean;
  step: SealedStep<TitleAnswer>;
  info: TitleInfo;
}

/** Play Kit puts a session away after 30 untouched days and it cannot be opened again: a second one takes over. */
export function useTitles(yarn: Yarn): Titles {
  const me = useMe();
  const base = titleSessionId(yarn);
  const again = `${base}.r`;
  const first = useSession(base);
  const second = useSession(again);
  const sid = second.session || first.session?.status === 'archived' ? again : base;
  const step = useSealedStep<TitleAnswer>(sid, 0);
  const spent = second.session?.status === 'archived';
  const mine = step.mine?.answer?.text ?? null;
  const theirs = step.partner?.answer?.text ?? null;
  const starter = yarn.config.starter === me.id;
  const mineSealed = step.mine !== undefined || spent;
  const info = useMemo<TitleInfo>(() => ({
    mineSealed, revealed: step.revealed, pa: starter ? mine : theirs, pb: starter ? theirs : mine,
  }), [mineSealed, step.revealed, starter, mine, theirs]);
  return { sid, ready: step.status !== 'loading', open: step.status === 'ready' && !spent, step, info };
}

/** Whoever opens a told yarn without a title session makes it; the fixed id leaves room for one only. */
export function useEnsureTitle(yarn: Yarn | null, titles: Titles, told: boolean, meta: MetaDoc | undefined): { full: boolean } {
  const { online } = useConnection();
  const [full, setFull] = useState(false);
  const busy = useRef(false);
  const quiet = meta?.quiet === true;
  const { sid, step: { status } } = titles;
  const wanted = Boolean(yarn) && told && online && status === 'missing';
  const matchId = yarn?.id;
  useEffect(() => {
    if (!wanted || !matchId || busy.current) return;
    busy.current = true;
    createSession({ ...titleSession(matchId, quiet), id: sid })
      .then(() => setFull(false), (err: unknown) => {
        if (err instanceof PartyError && err.code === 'bank-full') setFull(true);
        else console.warn('[party-yarn] the title step could not be opened', err);
      })
      .finally(() => { busy.current = false; });
  }, [wanted, matchId, sid, quiet]);
  return { full: full && status === 'missing' };
}
