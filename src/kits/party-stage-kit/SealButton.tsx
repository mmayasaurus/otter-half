import type { JSX } from 'react';
import type { SealButtonProps } from './types';
export function SealButton(p: SealButtonProps): JSX.Element {
  return <div data-stage="SealButton" data-n={Object.keys(p).length} />;
}
