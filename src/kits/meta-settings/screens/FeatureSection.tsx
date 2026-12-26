import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { LABEL } from '@/core/copy';
import { go } from '@/core/nav';
import { Button, Skeleton } from '@/core/ui';
import type { SettingsSection } from '../types';
import { ErrorBoundary } from '../platform/ErrorBoundary';
import { forgetScreen, useFeatureSections } from '../sections/features';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

/** Its own component, so that what `render` throws is thrown inside the boundary. */
function Rendered({ section }: { section: SettingsSection }): ReactElement {
  return section.render();
}

/** One feature's settings. A throw inside stays inside: the Locker around it keeps working. */
export function FeatureSection({ id }: { id: string }): ReactElement | null {
  const { sections, loading } = useFeatureSections();
  const section = sections.find((s) => s.id === id);
  const unknown = !section && !loading;
  useEffect(() => {
    if (unknown) go('/settings', { replace: true });
  }, [unknown]);
  if (!section) return unknown ? null : <LockerPage title={str('index.title')}><Skeleton variant="card" height={96} /></LockerPage>;
  return (
    <LockerPage title={section.title}>
      <ErrorBoundary
        fallback={(retry) => (
          <div role="alert">
            <p className="mb-4">{str('section.error')}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  forgetScreen(id);
                  retry();
                }}
              >{LABEL.tryAgain}</Button>
              <Button variant="ghost" onClick={() => go('/settings', { replace: true })}>{str('section.back')}</Button>
            </div>
          </div>
        )}
      >
        <Rendered section={section} />
      </ErrorBoundary>
    </LockerPage>
  );
}
