// Made real (spec 3.6): the constellation, and a card for each thing you did.
import type { ReactElement } from 'react';
import { prefersReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { blobs } from '@/core/sdk';
import { Card, EmptyState, Screen, Skeleton, formatDate } from '@/core/ui';
import { Constellation } from '../components/Constellation';
import { FloatingPair, SkyBox } from '../components/Sky';
import { CATEGORY } from '../content/categories';
import { CONSTELLATIONS } from '../content/prompts';
import { COPY } from '../copy';
import { useDreams, useWishesApp } from '../hooks';
import type { DoneRow } from '../logic/dreams';
import { constellationName } from '../logic/sky';
import { routes } from '../refs';
import { SideLines } from './DreamDetail';

export function Made(): ReactElement {
  const { me, partner } = useWishesApp();
  const { done, loading } = useDreams();
  const { go } = useNav();
  const name = constellationName(done.length, CONSTELLATIONS);
  const years = new Map<string, DoneRow[]>();
  for (const r of [...done].reverse()) {
    const year = r.data.done.day.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), r]);
  }
  const rows = Math.max(1, Math.ceil(done.length / 5));
  const show = (id: string): void => document.getElementById(`made-${id}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  if (loading && done.length === 0) return <Screen title="Made real"><Skeleton height={200} /></Screen>;
  return (
    <Screen title="Made real" subtitle={done.length > 0 ? COPY.made.header(done.length) : undefined} padded={false}>
      <SkyBox height={done.length ? rows * 96 + 76 : 190}>
        <div className="absolute inset-x-0 top-1"><Constellation rows={done.map((r) => ({ id: r.id, tints: [me, partner].flatMap((m) => (m && r.data.done.marks[m.id] !== undefined ? [m.color] : [])) }))} onStar={show} /></div>
        <div className="usw-water" aria-hidden="true" />
        <FloatingPair mood={done.length ? 'love' : undefined} />
      </SkyBox>
      <div className="flex flex-col gap-6 px-4 pt-5 pb-8">
        {name && <p className="text-center font-display text-2xl font-semibold text-ink">{name}</p>}
        {done.length === 0 && <EmptyState title="A sky with room in it" body={COPY.made.empty} />}
        {[...years].map(([year, list]) => (
          <section key={year} aria-label={year} className="flex flex-col gap-3">
            <h2 className="nums font-display text-xl font-semibold text-ink">{year}</h2>
            {list.map((r) => {
              const photo = Object.values(r.data.done.sides ?? {}).find((s) => s.photo)?.photo;
              return (
                <Card key={r.id} padded={false} id={`made-${r.id}`} className="overflow-hidden">
                  <button type="button" onClick={() => go(routes.dream(r.id))} className="flex w-full items-center gap-3 p-4 text-left active:opacity-70">
                    {photo ? <img src={blobs.url(photo)} alt="" className="size-16 shrink-0 rounded-control object-cover" /> : <span aria-hidden="true" className="text-3xl">{CATEGORY[r.data.cat].emoji}</span>}
                    <span className="min-w-0">
                      <span className="block font-bold break-words text-ink">{r.data.title}</span>
                      <span className="nums block text-sm text-ink-2">{formatDate(r.data.done.day)}</span>
                    </span>
                  </button>
                  {Object.values(r.data.done.sides ?? {}).some((s) => s.line) && <div className="px-4 pb-4"><SideLines row={r} /></div>}
                </Card>
              );
            })}
          </section>
        ))}
      </div>
    </Screen>
  );
}
