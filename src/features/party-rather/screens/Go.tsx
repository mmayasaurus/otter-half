// /go/:blob: quick start and Moonpath (spec 4.11). It always ends by replacing itself, so Back never deals twice.
import { useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';
import { Screen, Skeleton } from '@/core/ui';
import { usePartyEntry } from '@/kits/party-play-kit';
import { QUICK_CARDS } from '../config';
import { useCreate } from '../hooks/useCreate';
import { useRatherSessions } from '../hooks/useRatherSessions';
import { startedId } from '../parts/Away';

export function Go() {
  const nav = useNav();
  const entry = usePartyEntry();
  const create = useCreate();
  const sessions = useRatherSessions();
  const started = useRef(false);
  const deckSettled = create.deck.status !== 'loading';

  useEffect(() => {
    if (started.current || !sessions.ready || !(deckSettled || entry?.launch?.mode === 'split-second')) return;
    started.current = true;
    const leave = (id: string | null): void => nav.go(id ? `/s/${id}` : '/', { replace: true });
    if (!entry) { leave(null); return; }
    const run = async (): Promise<void> => {
      if (entry.launch) {
        leave(startedId(await create.joinLaunch(entry.launch, entry.launch.mode ?? entry.mode, entry.launch.rounds ?? entry.rounds)));
        return;
      }
      const open = [...sessions.toReveal, ...sessions.forMe, ...sessions.resume]
        .filter((s) => s.mode === 'dilemmas').sort((x, y) => x.createdAt - y.createdAt)[0];
      if (open) { leave(open.id); return; }
      leave(sessions.canBank ? startedId(await create.startDilemmas({ count: QUICK_CARDS })) : null);
    };
    void run();
  }, [entry, sessions, create, deckSettled, nav]);

  return <Screen title="Rather Otter"><Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="10rem" className="mt-4" /></Screen>;
}
