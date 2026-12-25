import type { JSX } from 'react';
import type { KeepsakeTileProps } from './types';
export function KeepsakeTile(p: KeepsakeTileProps): JSX.Element {
  return <div data-stage="KeepsakeTile" data-n={Object.keys(p).length} />;
}
