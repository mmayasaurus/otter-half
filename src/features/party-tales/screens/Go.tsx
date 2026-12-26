// /go/:blob: the sixty-second door and Moonpath (spec 4.10). It always ends by replacing itself, so Back never starts twice.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton, toast } from '@/core/ui';
import { leaveTo, usePartyEntry } from '@/kits/party-play-kit';
import { usePair } from '../hooks/usePair';
import { useStart } from '../hooks/useStart';
import { useOpenTales, useRuns, useShelf, useSoloRuns } from '../hooks/useShelf';
import { MAX_OPEN, placesTaken, suggestTale } from '../logic/shelf';
import { GO, TALE, TITLE } from '../strings';

export function Go(): JSX.Element {
  const nav = useNav();
  const entry = usePartyEntry();
  const { partner } = usePair();
  const shelf = useShelf();
  const view = useOpenTales(shelf.readable);
  const { loading } = useRuns();
  const solo = useSoloRuns();
  const start = useStart();
  const started = useRef(false);
  const [stuck, setStuck] = useState(false);
  const launch = entry?.launch;
  const settled = view.ready && shelf.status !== 'loading' && !loading && !solo.loading;

  useEffect(() => {
    if (started.current || !settled) return;
    started.current = true;
    const leave = (path: string): void => nav.go(path, { replace: true });
    const openIds = new Set(view.open.map((o) => o.taleId));
    const run = async (): Promise<void> => {
      if (launch) {
        const got = await start.join(launch, shelf.cards, openIds);
        if (got && 'path' in got) leave(got.path);
        else setStuck(true);
        return;
      }
      if (entry?.mode !== 'scene') { leave('/'); return; }
      const waiting = view.open.find((o) => o.status !== 'asleep');
      if (partner && waiting) { leave(`/s/${waiting.session.id}`); return; }
      const card = suggestTale(shelf.cards, openIds, entry.filter);
      if (!card || (partner && placesTaken(view.open) >= MAX_OPEN)) { leave('/'); return; }
      const got = await (partner ? start.together(card) : start.solo(card));
      if (got && 'path' in got) { leave(got.path); return; }
      toast(TALE.startStuck);
      leave('/');
    };
    void run();
  }, [settled, launch, entry, partner, shelf.cards, view.open, start, nav]);

  if (stuck && launch) {
    return (
      <Screen title={TITLE} back={() => leaveTo(launch.returnTo)}>
        <EmptyState icon="🌙" title={GO.nothing} action={<Button onClick={() => leaveTo(launch.returnTo)}>{GO.skip}</Button>} />
      </Screen>
    );
  }
  return (
    <Screen title={TITLE}>
      <p role="status" className="sr-only">{GO.opening}</p>
      <Skeleton variant="card" height="10rem" /><Skeleton variant="text" lines={5} className="mt-5" />
    </Screen>
  );
}
