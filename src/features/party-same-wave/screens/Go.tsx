// /go/:blob: quick start and Moonpath (spec 4.12). It always ends by replacing itself, so Back never deals twice.
import { useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';
import { Screen, Skeleton } from '@/core/ui';
import { usePartyEntry } from '@/kits/party-play-kit';
import { startedId } from '../components/Away';
import { useCreate } from '../hooks/useCreate';
import { useWaveSessions } from '../hooks/useWaveSessions';

export function Go() {
  const nav = useNav();
  const entry = usePartyEntry();
  const create = useCreate();
  const sessions = useWaveSessions();
  const started = useRef(false);
  const echo = (entry?.launch?.mode ?? entry?.mode) === 'echo';
  const settled = (echo ? create.seeds : create.pairs).status !== 'loading';

  useEffect(() => {
    if (started.current || !sessions.ready || !settled) return;
    started.current = true;
    const leave = (id: string | null): void => nav.go(id ? `/s/${id}` : '/', { replace: true });
    if (!entry) { leave(null); return; }
    const run = async (): Promise<void> => {
      if (entry.launch) {
        leave(startedId(await create.joinLaunch(entry.launch, entry.launch.mode ?? entry.mode, entry.launch.rounds ?? entry.rounds)));
        return;
      }
      const open = [...sessions.toReveal, ...sessions.forMe].sort((x, y) => x.createdAt - y.createdAt)[0] ?? sessions.resumeOf('buoy');
      if (open) { leave(open.id); return; }
      leave(sessions.canBank ? startedId(await create.startBuoy(1)) : null);
    };
    void run();
  }, [entry, sessions, create, settled, nav]);

  return <Screen title="Same Wave"><Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="10rem" className="mt-4" /></Screen>;
}
