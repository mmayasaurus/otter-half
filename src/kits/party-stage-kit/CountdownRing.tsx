import type { JSX } from 'react';
import type { CountdownRingProps } from './types';
export function CountdownRing(p: CountdownRingProps): JSX.Element {
  return <div data-stage="CountdownRing" data-n={Object.keys(p).length} />;
}
