import type { JSX } from 'react';
import type { SessionShellProps } from './types';
export function SessionShell(p: SessionShellProps): JSX.Element {
  return <div data-stage="SessionShell" data-n={Object.keys(p).length} />;
}
