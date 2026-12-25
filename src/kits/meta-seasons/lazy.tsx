// The two big pieces of the public API, loaded when they are first drawn.
import { lazy, type ReactElement, Suspense } from 'react';

const Screens = lazy(() => import('./screens/AlmanacScreen'));
const Runtime = lazy(() => import('./Runtime'));

export function AlmanacScreen(): ReactElement {
  return <Suspense fallback={null}><Screens /></Suspense>;
}

/** Mounted once, by the shell. Draws nothing. */
export function AlmanacRuntime(): ReactElement | null {
  return <Suspense fallback={null}><Runtime /></Suspense>;
}
