// /go/:blob: quick start and Moonpath (spec 4.12). It always ends by replacing itself, so Back never deals twice.
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Screen, Skeleton } from '@/core/ui';
import { usePartyEntry } from '@/kits/party-play-kit';
import { QUICK_FACTS } from '../config';
import { useCreate } from '../hooks/useCreate';
import { useFactsSessions } from '../hooks/useFactsSessions';
import { useOpenCatch } from '../hooks/useSolo';
import { startedId } from '../parts/Away';

export function Go(): JSX.Element {
  const nav = useNav();
  const entry = usePartyEntry();
  const create = useCreate();
  const sessions = useFactsSessions();
  const openCatch = useOpenCatch();
  const started = useRef(false);
  const settled = create.deck.status !== 'loading' && sessions.ready;

  useEffect(() => {
    if (started.current || !settled) return;
    started.current = true;
    const leave = (path: string): void => nav.go(path, { replace: true });
    const run = async (): Promise<string> => {
      if (!entry) return '/';
      if (entry.launch) {
        const id = startedId(await create.joinLaunch(entry.launch, entry.launch.rounds ?? entry.rounds));
        return id ? `/s/${id}` : '/';
      }
      if (entry.mode === 'tails') return '/tails/new';
      if (entry.mode === 'solo') {
        const id = openCatch ?? startedId(await create.startSolo());
        return id ? `/solo/${id}` : '/';
      }
      const open = [...sessions.reveal, ...sessions.lineup, ...sessions.write].map((i) => i.session).sort((a, b) => a.createdAt - b.createdAt)[0] ?? sessions.resume[0]?.session;
      const id = open ? open.id : sessions.canBank ? startedId(await create.startRound(QUICK_FACTS)) : null;
      return id ? `/s/${id}` : '/';
    };
    void run().then(leave);
  }, [entry, sessions, create, settled, openCatch, nav]);

  return <Screen title="Something Fishy"><Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="10rem" className="mt-4" /></Screen>;
}
