import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useCampaign } from './hooks';
import { theKit } from './instance';
import { refresh } from './refresh';
import { STRINGS } from './strings';


function UpdateScreen() {
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  return (
    <Screen
      title={STRINGS['gate.title']}
      footer={(
        <div className="flex flex-col gap-2">
          <Button block loading={busy} onClick={() => { setBusy(true); void refresh(); }}>{STRINGS['gate.update.refresh']}</Button>
          <Button block variant="ghost" onClick={() => nav.home()}>{STRINGS['gate.update.home']}</Button>
        </div>
      )}
    >
      <div role="status" className="transition duration-500 ease-squish starting:scale-90 starting:opacity-0">
        <EmptyState icon="🧭" title={STRINGS['gate.update.title']} body={STRINGS['gate.update.body']} />
      </div>
    </Screen>
  );
}

/** Fades in after a moment: a cache that answers at once never flashes it. */
function LoadingScreen() {
  return (
    <Screen title={STRINGS['gate.title']}>
      <div role="status" aria-label={STRINGS['gate.loading']} className="flex flex-col gap-3 transition-opacity delay-150 duration-300 starting:opacity-0">
        <Skeleton variant="card" height={96} />
        <Skeleton variant="card" height={96} />
        <Skeleton variant="card" height={96} />
      </div>
    </Screen>
  );
}

/**
 * Wraps every screen of the Adventure: waits for the first read of the cache, keeps an older build from writing, tells
 * the partner's phone that somebody is here, and tidies up in the background once per session.
 */
export function RpgGate({ children, whenNone }: { children: ReactNode; whenNone?: ReactNode }) {
  const { status } = useCampaign();
  useEffect(() => theKit().enter(), []);
  useEffect(() => {
    const { env } = theKit();
    // warm what every screen needs next; a failure is reported by whoever really needs it
    if (status === 'ready' && !env.content.get()) env.content.load([]).catch(() => undefined);
  }, [status]);
  if (status === 'loading') return <LoadingScreen />;
  if (status === 'needs-update') return <UpdateScreen />;
  return <>{status === 'none' && whenNone !== undefined ? whenNone : children}</>;
}
