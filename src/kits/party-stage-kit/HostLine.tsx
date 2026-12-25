import type { JSX } from 'react';
import type { HostLineProps } from './types';
export function HostLine(p: HostLineProps): JSX.Element {
  return <div data-stage="HostLine" data-n={Object.keys(p).length} />;
}
