// /solo/:runId: a tale with Barnacle.
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import type { TaleCard } from '../content';
import { useSoloReader } from '../hooks/useSoloReader';
import { useSoloRuns, useTale } from '../hooks/useShelf';
import type { SoloRecord, Tale } from '../types';
import { BackOnShelf, PageSkeleton, Resting, StuckPage } from '../ui/States';
import { Reader } from './Reader';

function Open(p: { run: SoloRecord; tale: Tale; card: TaleCard }): JSX.Element {
  const nav = useNav();
  return <Reader model={useSoloReader(p)} onExit={() => nav.go('/')} />;
}

function OfTale({ run }: { run: SoloRecord }): JSX.Element {
  const state = useTale(run.taleId);
  if (state.status === 'ready') return <Open run={run} tale={state.tale} card={state.card} />;
  if (state.status === 'stuck') return <StuckPage onRetry={state.retry} />;
  if (state.status === 'loading') return <PageSkeleton {...(state.card ? { title: state.card.title } : {})} />;
  return <Resting stale={state.status === 'stale'} />;
}

export function ReadSolo({ id }: { id: string }): JSX.Element {
  const { all, loading } = useSoloRuns();
  const run = all.find((r) => r.id === id);
  if (run) return <OfTale run={run} />;
  return loading ? <PageSkeleton /> : <BackOnShelf />;
}
