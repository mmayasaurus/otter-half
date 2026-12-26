// /s/:id: from a session to its page, or to whatever there is instead (spec 3.13).
import { useEffect } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { toast } from '@/core/ui';
import { useSession } from '@/kits/party-play-kit';
import type { TaleCard } from '../content';
import { useReader, useTogetherReady } from '../hooks/useReader';
import { usePair } from '../hooks/usePair';
import { useOpenTales, useRuns, useShelf, useTale } from '../hooks/useShelf';
import { MAX_OPEN, placesTaken, wasLeft } from '../logic/shelf';
import type { TaleSession, TaleSummary } from '../logic/shelf';
import { PUT_BACK } from '../strings';
import type { Tale, TaleConfig } from '../types';
import { BackOnShelf, PageSkeleton, Resting, StuckPage } from '../ui/States';
import { Reader } from './Reader';

function Open({ session, tale, card }: { session: TaleSession; tale: Tale; card: TaleCard }): JSX.Element {
  const nav = useNav();
  const model = useReader({ session, tale, card });
  const { open } = useOpenTales(useShelf().readable);
  return <Reader model={model} onExit={() => nav.go('/')} full={placesTaken(open) >= MAX_OPEN} />;
}

function WhenHere(p: { session: TaleSession; tale: Tale; card: TaleCard }): JSX.Element {
  const { me } = usePair();
  return useTogetherReady(p.session, me.id) ? <Open {...p} /> : <PageSkeleton title={p.card.title} />;
}

function OfTale({ session }: { session: TaleSession }): JSX.Element {
  const state = useTale(session.config.taleId);
  if (state.status === 'ready') return <WhenHere session={session} tale={state.tale} card={state.card} />;
  if (state.status === 'stuck') return <StuckPage onRetry={state.retry} />;
  if (state.status === 'loading') return <PageSkeleton {...(state.card ? { title: state.card.title } : {})} />;
  return <Resting stale={state.status === 'stale'} />;
}

export function ReadTogether({ id }: { id: string }): JSX.Element {
  const nav = useNav();
  const { status, session, markWatched } = useSession<TaleConfig, number, TaleSummary>(id);
  const { runs, loading } = useRuns();
  const finished = runs.some((r) => r.id === id);
  const left = session !== undefined && wasLeft(session);

  // Play-kit forgets a session after a while; the book of it stays.
  const toBook = status === 'missing' && finished;
  useEffect(() => { if (toBook) nav.go(`/book/${id}`, { replace: true }); }, [toBook, id, nav]);
  useEffect(() => {
    if (!left) return;
    markWatched().catch((err) => console.warn('[party-tales] a tale put back', err));
    toast(PUT_BACK.done, { key: 'party-tales-back' });
    nav.go('/', { replace: true });
  }, [left, markWatched, nav]);

  if (status === 'loading' || (status === 'missing' && loading) || toBook || left) return <PageSkeleton />;
  if (!session || session.status === 'archived') return <BackOnShelf taleId={session?.config.taleId} />;
  return <OfTale session={session} />;
}
