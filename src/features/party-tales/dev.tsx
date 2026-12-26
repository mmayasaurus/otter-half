// Development only: puts a tale with Barnacle at a given place, for looking at one screen without reading up to it.
// /dev/solo?tale=tale-0001&stops=2&at=stop|reveal|page|ending&pick=a
// /dev/ours?tale=tale-0001&to=/endings  two finished readings of a tale, and then the screen named in `to`.
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { db, newId, now, useMe, usePartner } from '@/core/sdk';
import { barnacle } from '@/kits/party-play-kit';
import { RUNS, SOLO } from './config';
import { fetchTale } from './hooks/useShelf';
import { runOf } from './logic/run';
import { soloWalk } from './logic/solo';
import { nodeOf } from './logic/walk';
import type { ChoiceId, Run, SoloRun, StopAnswer } from './types';

export default function Dev(): JSX.Element | null {
  const nav = useNav();
  const me = useMe();
  const other = usePartner();
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const q = nav.query;
    const ours = async (): Promise<void> => {
      const taleId = q.get('tale') ?? 'tale-0001';
      const tale = await fetchTale(taleId);
      for (const pick of ['a', 'b'] as const) {
        const answers: StopAnswer[] = [];
        let read = soloWalk(tale, { seat: 'a', seed: pick, answers }, barnacle.pick);
        while (read.walk.open) {
          const node = nodeOf(tale, read.walk.path[read.walk.open.page] as string);
          answers.push(node.choices ? { n: node.id, v: pick } : { n: node.id, s: 'told' });
          read = soloWalk(tale, { seat: 'a', seed: pick, answers }, barnacle.pick);
        }
        const run = runOf(tale, read.walk, read.pairs, { a: me.id, b: other?.id ?? me.id }, now());
        if (run) await db.set<Run>(RUNS, `dev-${taleId}-${pick}`, run);
      }
      nav.go(q.get('to') ?? '/endings', { replace: true });
    };
    const at = q.get('at') ?? 'stop';
    const stops = at === 'ending' ? 99 : Number(q.get('stops') ?? 0);
    const pick = (q.get('pick') ?? 'a') as ChoiceId;
    const run = async (): Promise<void> => {
      const taleId = q.get('tale') ?? 'tale-0001';
      const tale = await fetchTale(taleId);
      const seed = q.get('seed') ?? 'dev';
      const answers: StopAnswer[] = [];
      let w = soloWalk(tale, { seat: 'a', seed, answers }, barnacle.pick).walk;
      const step = (): void => {
        const node = nodeOf(tale, w.path[w.open?.page ?? 0] as string);
        answers.push(node.choices ? { n: node.id, v: node.choices.some((c) => c.id === pick) ? pick : 'a' } : { n: node.id, s: 0 });
        w = soloWalk(tale, { seat: 'a', seed, answers }, barnacle.pick).walk;
      };
      while (w.open && answers.length < stops) step();
      const stopPage = w.open?.page ?? w.path.length - 1;
      if (at === 'reveal' && w.open) step();
      const id = newId();
      const shown = at === 'reveal' ? answers.length - 1 : answers.length;
      await db.set<SoloRun>(SOLO, id, {
        taleId, rev: tale.rev, seat: 'a', seed, answers, p: at === 'page' ? Math.max(0, stopPage - 1) : stopPage, shown,
      }, { private: true });
      nav.go(`/solo/${id}`, { replace: true });
    };
    void (nav.match('/dev/ours') ? ours() : run());
  }, [nav, me, other]);
  return null;
}
