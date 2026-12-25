import type { JSX } from 'react';
import type { TalkingOverlayProps } from './types';
export function TalkingOverlay(p: TalkingOverlayProps): JSX.Element {
  return <div data-stage="TalkingOverlay" data-n={Object.keys(p).length} />;
}
