import { Suspense, lazy } from 'react';
import type { JSX } from 'react';

const Gallery = lazy(() => import('./Gallery').then((m) => ({ default: m.WorldArtGallery })));

/** The QA page: every drawing in every state. Loaded only where it is shown, so players never download it. */
export function WorldArtGallery(): JSX.Element {
  return <Suspense fallback={null}><Gallery /></Suspense>;
}
