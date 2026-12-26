// /book/:runId: a finished tale, with both halves of every split scene (spec 3.10).
import { useMemo } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { barnacle } from '@/kits/party-play-kit';
import { ReadAloudBook } from '@/kits/party-stage-kit';
import type { BookPage, Who } from '@/kits/party-stage-kit';
import { BARNACLE, usePair } from '../hooks/usePair';
import { useRuns, useSoloRuns, useTale } from '../hooks/useShelf';
import { bookPages } from '../logic/book';
import type { Told } from '../logic/book';
import { soloWalk } from '../logic/solo';
import type { Seat, Tale } from '../types';
import { BackOnShelf, PageSkeleton, Resting, StuckPage } from '../ui/States';

function Pages({ tale, title, told, people }: { tale: Tale; title: string; told: Told; people: Record<Seat, Who> }): JSX.Element {
  const nav = useNav();
  const pages = useMemo((): BookPage[] => bookPages(tale, told, { a: people.a.name, b: people.b.name })
    .map(({ text, by }) => ({ text, ...(by ? { by: people[by] } : {}) })), [tale, told, people]);
  return (
    <>
      <PageSkeleton title={title} />
      <ReadAloudBook title={title} pages={pages} onClose={nav.back} />
    </>
  );
}

export function Book({ id }: { id: string }): JSX.Element {
  const { me, who } = usePair();
  const { runs, loading } = useRuns();
  const solo = useSoloRuns();
  const run = runs.find((r) => r.id === id);
  const alone = run ? undefined : solo.finished.find((r) => r.id === id);
  const state = useTale(run?.taleId ?? alone?.taleId ?? '-');
  const tale = state.status === 'ready' ? state.tale : undefined;

  const told = useMemo((): Told | null => {
    if (!tale) return null;
    if (run) return run;
    if (!alone) return null;
    const { walk } = soloWalk(tale, alone, barnacle.pick);
    return { path: walk.path, stops: walk.stops.map((s) => ({ ...s, n: walk.path[s.page] as string })) };
  }, [tale, run, alone]);
  const people = useMemo((): Record<Seat, Who> => {
    if (run) return { a: who(run.a), b: who(run.b) };
    return alone?.seat === 'b' ? { a: BARNACLE, b: me } : { a: me, b: BARNACLE };
  }, [run, alone?.seat, who, me]);

  if (!run && !alone) return loading || solo.loading ? <PageSkeleton /> : <BackOnShelf />;
  if (state.status === 'stuck') return <StuckPage onRetry={state.retry} />;
  if (state.status === 'resting' || state.status === 'stale') return <Resting stale={state.status === 'stale'} />;
  if (state.status !== 'ready' || !told) return <PageSkeleton />;
  return <Pages tale={state.tale} title={state.card.title} told={told} people={people} />;
}
