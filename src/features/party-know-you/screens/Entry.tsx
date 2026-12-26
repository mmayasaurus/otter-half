// /go/<blob>: a quick start from the Sandbar, or a stage of an evening. Never a stop of its own.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { leaveTo, useModuleSessions, usePartyEntry, useSession } from '@/kits/party-play-kit';
import { FULL_LENGTH, MODULE_ID } from '../types';
import { useStart } from '../useStart';

export function Entry(): JSX.Element {
  const nav = useNav();
  const entry = usePartyEntry();
  const partner = usePartner();
  const { start, join, loading, broken, retry } = useStart();
  const { toReveal, forMe, resumable, canBank } = useModuleSessions(MODULE_ID);
  // The lists above are empty until the rounds have been read. Asking for a round that cannot exist tells when they have.
  const reading = useSession('none').status === 'loading';
  const [dry, setDry] = useState(false);
  const begun = useRef(false);
  const launch = entry?.launch;
  const failed = broken(launch?.mode === 'about-us' || entry?.mode === 'about-us' ? 'about-us' : 'both-ways');
  useEffect(() => {
    if (begun.current || loading || reading || failed) return;
    const to = (path: string) => nav.go(path, { replace: true });
    if (!entry || !partner) { begun.current = true; to('/'); return; }
    begun.current = true;
    if (!launch) {
      const waiting = toReveal[0] ?? forMe[0] ?? resumable[0];
      if (waiting) { to(`/s/${waiting.id}`); return; }
      if (!canBank) { to('/'); return; }
    }
    const job = launch ? join(launch) : start(entry.mode === 'about-us' ? 'about-us' : 'both-ways', entry.rounds ?? FULL_LENGTH, false);
    void job.then((r) => {
      if (r && typeof r === 'object') to(`/s/${r.id}`);
      else if (r === 'dry' && launch) setDry(true);
      else to('/');
    });
  }, [entry, partner, launch, loading, reading, failed, toReveal, forMe, resumable, canBank, start, join, nav]);
  if (failed) {
    return <Screen title="Know Your Otter"><EmptyState icon="🃏" title="The question deck didn't open." body="Try again, or come back in a moment." action={<Button onClick={retry}>Try again</Button>} /></Screen>;
  }
  if (dry && launch) {
    return <Screen title="Know Your Otter"><EmptyState icon="🌊" title="The tide's out on this deck for now." body="There is more to the evening than questions." action={<Button onClick={() => leaveTo(launch.returnTo)}>Back to the evening</Button>} /></Screen>;
  }
  return <Screen title="Know Your Otter"><div className="flex flex-col gap-4" aria-busy="true"><Skeleton height={150} /><Skeleton height={56} /><Skeleton height={56} /></div></Screen>;
}
