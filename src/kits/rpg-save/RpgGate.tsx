import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useCampaign, useFollowPresence } from './hooks';
import { theKit } from './instance';
import { STRINGS } from './strings';

/** Fetches the newest build, lets it take over, and starts it. */
async function refresh(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.update();
    registration?.waiting?.postMessage({ type: 'skip-waiting' });
  } catch (err) {
    console.warn('[rpg-save] could not ask for the new version, reloading anyway', err);
  }
  window.location.reload();
}

function UpdateScreen() {
  const nav = useNav();
  return (
    <Screen
      title={STRINGS['gate.title']}
      footer={(
        <div className="flex flex-col gap-2">
          <Button block onClick={() => void refresh()}>{STRINGS['gate.update.refresh']}</Button>
          <Button block variant="ghost" onClick={() => nav.home()}>{STRINGS['gate.update.home']}</Button>
        </div>
      )}
    >
      <div role="status">
        <EmptyState icon="🧭" title={STRINGS['gate.update.title']} body={STRINGS['gate.update.body']} />
      </div>
    </Screen>
  );
}

function LoadingScreen() {
  return (
    <Screen title={STRINGS['gate.title']}>
      <div role="status" aria-label={STRINGS['gate.loading']} className="flex flex-col gap-3">
        <Skeleton height={96} />
        <Skeleton height={96} />
        <Skeleton height={96} />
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
  useFollowPresence();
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
