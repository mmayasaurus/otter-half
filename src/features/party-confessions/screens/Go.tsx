// /go/:blob: quick start and Moonpath (spec 4.11). It always ends by replacing itself, so Back never deals twice.
import { useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';
import { Screen, Skeleton } from '@/core/ui';
import { usePartyEntry } from '@/kits/party-play-kit';
import { QUICK_CARDS } from '../config';
import { useConfSessions } from '../hooks/useConfSessions';
import { startedId, useCreate } from '../hooks/useCreate';
import type { DeckKey } from '../logic/types';

export function Go() {
  const nav = useNav();
  const entry = usePartyEntry();
  const create = useCreate();
  const sessions = useConfSessions();
  const started = useRef(false);
  const deck: DeckKey = (entry?.launch?.mode ?? entry?.mode) === 'never' ? 'never' : 'which';
  const deckSettled = create.decks[deck].status !== 'loading';

  useEffect(() => {
    if (started.current || !sessions.ready || !deckSettled) return;
    started.current = true;
    const leave = (id: string | null): void => nav.go(id ? `/s/${id}` : '/', { replace: true });
    if (!entry) { leave(null); return; }
    const run = async (): Promise<void> => {
      if (entry.launch) {
        leave(startedId(await create.joinLaunch(entry.launch, deck, entry.launch.rounds ?? entry.rounds, entry.filter)));
        return;
      }
      const open = [...sessions.toReveal, ...sessions.forMe, ...sessions.resume].filter((s) => s.mode === deck).sort((x, y) => x.createdAt - y.createdAt)[0];
      if (open) { leave(open.id); return; }
      leave(sessions.canBank ? startedId(await create.start(deck, QUICK_CARDS)) : null);
    };
    void run();
  }, [entry, sessions, create, deckSettled, deck, nav]);

  return <Screen title="Otter Confessions"><Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="10rem" className="mt-4" /></Screen>;
}
