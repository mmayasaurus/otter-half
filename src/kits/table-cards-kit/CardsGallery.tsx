// The gallery is a dev tool: it loads on demand, so no game ever pays for it.
import { Suspense, lazy, type JSX } from 'react';
import { Spinner } from '@/core/ui';

const Gallery = lazy(() => import('./Gallery'));

/** Every component in every state, plus the two-phone sandbox. */
export function CardsGallery(): JSX.Element {
  return (
    <Suspense fallback={<Spinner label="Shuffling" />}>
      <Gallery />
    </Suspense>
  );
}
