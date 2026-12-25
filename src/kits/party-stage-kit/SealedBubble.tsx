import type { JSX } from 'react';
import type { SealedBubbleProps } from './types';
export function SealedBubble(p: SealedBubbleProps): JSX.Element {
  return <div data-stage="SealedBubble" data-n={Object.keys(p).length} />;
}
