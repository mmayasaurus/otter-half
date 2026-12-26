// The Locker: the index and everything below /settings. One switchboard, so the shell needs one screen.
import { Suspense, useEffect } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Screen, Skeleton } from '@/core/ui';
import { LABEL } from '@/core/copy';
import { go } from '@/core/nav';
import { ErrorBoundary } from '../platform/ErrorBoundary';
import { forgetPage, pageAt } from '../sections/builtin';
import { str } from '../strings';
import { FeatureSection } from './FeatureSection';
import { LockerIndex } from './LockerIndex';
import { LockerPage } from './LockerPage';

function Loading(): ReactElement {
  return <Screen title={str('index.title')}><Skeleton variant="card" height={120} /></Screen>;
}

function Redirect(): null {
  useEffect(() => go('/settings', { replace: true }), []);
  return null;
}

/** Addresses of the shell's own Settings, still linked from elsewhere. */
const MOVED = new Map([['profile', 'you'], ['link-device', 'recovery']]);

/** What follows /settings/; every section id is plain ASCII, so nothing needs decoding. */
function pathBelow(full: string): string {
  const path = full.replace(/[?#].*$/, '').replace(/^\/settings\/?/, '').replace(/\/+$/, '');
  return MOVED.get(path) ?? path;
}

function Page({ path }: { path: string }): ReactElement {
  if (path === '') return <LockerIndex />;
  if (path.startsWith('x/')) return <FeatureSection id={path.slice(2)} />;
  const Found = pageAt(path);
  return Found ? <Found /> : <Redirect />;
}

export function SettingsScreen(): ReactElement {
  const { full } = useNav();
  const path = pathBelow(full);
  return (
    <ErrorBoundary
      key={path}
      fallback={(retry) => (
        <LockerPage title={str('index.title')} back={() => go('/settings', { replace: true })}>
          <p role="alert" className="mb-4">{str('section.error')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                forgetPage(path);
                retry();
              }}
            >
              {LABEL.tryAgain}
            </Button>
            <Button variant="ghost" onClick={() => (path === '' ? go('/') : go('/settings', { replace: true }))}>{path === '' ? LABEL.close : str('section.back')}</Button>
          </div>
        </LockerPage>
      )}
    >
      <Suspense fallback={<Loading />}><Page path={path} /></Suspense>
    </ErrorBoundary>
  );
}

export default SettingsScreen;
