// The screens that are not needed for the first look at the Float come in their own files. They are fetched quietly once
// the Float is up, so that a tap finds them there even where there is no signal, and a file that cannot be had says so.
import { useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { isChunkLoadError } from '@/core/registry/patient';
import { useConnection } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { S } from './strings';

type Load<P> = () => Promise<{ default: ComponentType<P> }>;

const here = new Map<unknown, ComponentType<never>>();

function fetchPart<P>(load: Load<P>): Promise<ComponentType<P>> {
  return load().then((m) => {
    here.set(load, m.default as ComponentType<never>);
    return m.default;
  });
}

/** Fetch these when the phone has a quiet moment. Without a signal nothing happens; the next visit tries again. */
export function warmParts(loads: readonly Load<never>[]): () => void {
  const go = (): void => loads.filter((l) => !here.has(l)).forEach((l) => { fetchPart(l).catch(() => undefined); });
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(go, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(go, 1500);
  return () => clearTimeout(id);
}

/** One lazily loaded screen. Drawn at once when its file is already here. */
export function Part<P extends object>({ load, props }: { load: Load<P>; props: P }): ReactNode {
  const nav = useNav();
  const { online } = useConnection();
  const [, arrived] = useState(0);
  const [tries, setTries] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const View = here.get(load) as ComponentType<P> | undefined;
  const missing = !View;
  useEffect(() => {
    if (!missing) return;
    let live = true;
    setError(null);
    fetchPart(load).then(() => { if (live) arrived((n) => n + 1); }, (e: unknown) => { if (live) setError(e); });
    return () => { live = false; };
  }, [load, missing, tries, online]); // a signal that comes back tries again by itself

  if (View) return <View {...props} />;
  // Anything but a file that will not download is a fault, and the app's own screen for those takes over.
  if (error && !isChunkLoadError(error)) throw error;
  return (
    <Screen title={S.title} tone="cove" back>
      {error
        ? (
          <EmptyState icon="📡" title={S.partTitle} body={S.partBody} action={(
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="ghost" onClick={() => setTries(tries + 1)}>{S.partAgain}</Button>
              <Button onClick={() => nav.go('/', { replace: true })}>{S.mapBackToFloat}</Button>
            </div>
          )} />
        )
        : <div aria-hidden="true"><Skeleton height={320} /></div>}
    </Screen>
  );
}
