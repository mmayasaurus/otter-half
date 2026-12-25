import type { JSX } from 'react';
import type { MeterProps } from './types';
export function Meter(p: MeterProps): JSX.Element {
  return <div data-stage="Meter" data-n={Object.keys(p).length} />;
}
