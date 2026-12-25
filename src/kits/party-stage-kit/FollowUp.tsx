import type { JSX } from 'react';
import type { FollowUpProps } from './types';
export function FollowUp(p: FollowUpProps): JSX.Element {
  return <div data-stage="FollowUp" data-n={Object.keys(p).length} />;
}
