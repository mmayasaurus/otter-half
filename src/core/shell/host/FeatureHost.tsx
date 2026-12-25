// Hosts a feature at /f/<id>/*: lazy-loads it, shows a skeleton while it arrives, keeps crashes inside a
// friendly recover screen, gates two-player features until the partner has joined, and answers unknown ids.
import { lazy, Suspense, useEffect, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { useLocation } from 'wouter';
import { Button, EmptyState, OtterAvatar, Screen, Skeleton } from '@/core/ui';
import { useMe, usePartner } from '@/core/sdk';
import type { Feature } from '@/core/registry';
import { back, go } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { RECENTS_PREF, useVisibleFeatures } from '../hooks';
import { pushRecent, type Recent } from '../logic/home';
import { reportStaleChunk, useUpdateState, applyUpdate } from '../pwa/sw';
import { ErrorBoundary, isChunkLoadError } from './ErrorBoundary';

const lazyCache = new Map<string, LazyExoticComponent<ComponentType<any>>>();

function lazyFor(feature: Feature, attempt: number): LazyExoticComponent<ComponentType<any>> {
  const key = `${feature.id}#${attempt}`;
  let comp = lazyCache.get(key);
  if (!comp) {
    comp = lazy(feature.load);
    lazyCache.set(key, comp);
  }
  return comp;
}

/** Shown while a feature's code is on its way. */
export function FeatureLoading({ title, back: canLeave = true }: { title?: string; back?: boolean }) {
  return (
    <Screen title={title ?? 'One moment'} back={canLeave}>
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-28 w-full rounded-card" />
        <Skeleton className="h-16 w-full rounded-card" />
        <Skeleton className="h-16 w-full rounded-card" />
        <Skeleton className="h-16 w-2/3 rounded-card" />
      </div>
    </Screen>
  );
}

/** Unknown feature id, or any address the app does not know. */
export function NotFoundScreen({ what = 'page' }: { what?: 'page' | 'feature' }) {
  return (
    <Screen title="Lost at sea" back>
      <EmptyState
        icon="🧭"
        title={what === 'feature' ? 'That one is not on this Raft' : 'Nothing at this address'}
        body={what === 'feature' ? 'It may have been renamed, or the link is from somewhere else. Everything you have is still where you left it.' : 'The link may be old. Everything you have is still where you left it.'}
        action={<Button onClick={() => go('/', { replace: true })}>Back to Home</Button>}
      />
    </Screen>
  );
}

function CrashScreen({ feature, error, onRetry }: { feature: Feature; error: Error; onRetry: () => void }) {
  const me = useMe();
  const update = useUpdateState();
  const chunk = isChunkLoadError(error);
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  useEffect(() => {
    if (chunk && !offline) reportStaleChunk();
  }, [chunk, offline]);

  let title = `${feature.title} tipped over`;
  let body = 'What you saved is safe. Try again, or head back and come in again later.';
  if (chunk && offline) {
    title = `${feature.title} has not been opened on this phone yet`;
    body = 'It needs a connection the first time. Once you have opened it online, it works offline too.';
  } else if (chunk) {
    title = 'A fresh version is ready';
    body = `Otter Half was updated while you were here, and ${feature.title} needs the new version. Refreshing takes a second and keeps everything.`;
  }

  return (
    <Screen title={feature.title} back>
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-2 py-8 text-center" role="alert">
        <OtterAvatar look={me.otter} size={104} mood="sleepy" />
        <h2 className="font-display text-2xl font-semibold text-ink">{title}</h2>
        <p className="max-w-[19rem] text-ink-2">{body}</p>
        <div className="mt-2 flex w-full max-w-[19rem] flex-col gap-2.5">
          {chunk && !offline && update !== 'none' ? (
            <Button block onClick={applyUpdate}>Refresh now</Button>
          ) : (
            <Button block onClick={onRetry}>Try again</Button>
          )}
          <Button block variant="secondary" onClick={() => go('/', { replace: true })}>Back to Home</Button>
        </div>
        {import.meta.env.DEV && (
          <pre className="mt-4 max-h-40 w-full overflow-auto rounded-control bg-surface-2 p-3 text-left text-xs text-ink-2">{String(error.stack ?? error.message)}</pre>
        )}
      </div>
    </Screen>
  );
}

function NeedsPartner({ feature }: { feature: Feature }) {
  const me = useMe();
  return (
    <Screen title={feature.title} subtitle={feature.tagline} back>
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-2 py-8 text-center">
        <div className="flex items-end gap-3">
          <OtterAvatar look={me.otter} size={96} mood="happy" />
          <span aria-hidden="true" className="mb-2 grid h-[5.2rem] w-[5.2rem] place-items-center rounded-full border-2 border-dashed border-line-strong text-3xl text-ink-3">+</span>
        </div>
        <h2 className="font-display text-2xl font-semibold text-ink">{feature.title} takes two</h2>
        <p className="max-w-[19rem] text-ink-2">It opens as soon as your partner is aboard. Send them the invite. It takes about a minute on their side.</p>
        <div className="mt-2 flex w-full max-w-[19rem] flex-col gap-2.5">
          <Button block onClick={() => go('/invite')}>Invite your partner</Button>
          <Button block variant="ghost" onClick={back}>Not now</Button>
        </div>
      </div>
    </Screen>
  );
}

export function FeatureHost({ id }: { id: string }) {
  const { features, loading } = useVisibleFeatures(); // a spicy feature that is switched off reads as unknown
  const feature = features.find((f) => f.id === id);
  const partner = usePartner();
  const [path] = useLocation();
  const [attempt, setAttempt] = useState(0);

  // Remember what was opened, for "Jump back in" on Home (this device only; hidden screens are not listed there).
  const known = feature?.id;
  useEffect(() => {
    if (!known) return;
    setPref<Recent[]>(RECENTS_PREF, pushRecent(getPref<Recent[]>(RECENTS_PREF, []), known, Date.now()));
  }, [known]);

  if (loading) return <FeatureLoading />;
  if (!feature) return <NotFoundScreen what="feature" />;
  if (feature.needsPartner && !partner) return <NeedsPartner feature={feature} />;

  const Feature = lazyFor(feature, attempt);
  return (
    <ErrorBoundary
      key={feature.id}
      resetKey={`${path}#${attempt}`}
      fallback={(error) => <CrashScreen feature={feature} error={error} onRetry={() => setAttempt((n) => n + 1)} />}
    >
      <Suspense fallback={<FeatureLoading title={feature.title} />}>
        <Feature />
      </Suspense>
    </ErrorBoundary>
  );
}
