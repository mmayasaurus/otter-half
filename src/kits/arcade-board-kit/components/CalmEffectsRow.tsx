// The kit's one setting: a labelled switch for calm effects on this phone. Features place it in the `settings`
// slot of the arcade shell's pause sheet.

import { Suspense, lazy } from 'react';

// The UI kit is reached lazily so that importing this kit for its pure logic (every feature's rules and unit
// tests do) never drags the whole design system in with it.
const Row = lazy(() => import('./CalmEffectsSwitch'));

export function CalmEffectsRow() {
  return (
    <Suspense fallback={<div className="min-h-14" aria-hidden="true" />}>
      <Row />
    </Suspense>
  );
}
