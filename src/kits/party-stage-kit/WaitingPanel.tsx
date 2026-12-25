import type { JSX } from 'react';
import type { WaitingPanelProps } from './types';
export function WaitingPanel(p: WaitingPanelProps): JSX.Element {
  return <div data-stage="WaitingPanel" data-n={Object.keys(p).length} />;
}
